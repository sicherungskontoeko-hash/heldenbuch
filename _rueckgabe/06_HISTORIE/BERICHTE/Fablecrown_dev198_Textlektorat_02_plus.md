# Fablecrown dev.198 – Textlektorat 02

Basis: HEAD 42d7d53a, bereitgestelltes dev.198-Paket. Vorschläge, nicht integriert.

Redaktion und Regelbefunde getrennt. Keine Änderung von IDs, Spielwerten oder Programmcode. Auch textbasierte Regelauswertung beachten.

## C02-01 · HELP.build[1][1]

**Redaktion** · `quelle/help.js`

**Alt:** Unterklassen werden ab Stufe 3 wählbar. Mit ✦ markierte Inhalte sind Eigenkreationen von Fablecrown, alles andere stammt aus dem SRD 5.2.

**Neu:** Unterklassen werden ab Stufe 3 wählbar. Das Zeichen ✦ kennzeichnet eigene Inhalte von Fablecrown. Bei offiziellen Inhalten ausserhalb des SRD 5.2.1 und bei älteren Regeln ist die jeweilige Quelle angegeben.

**Grund:** Die bisherige Pauschalaussage widerspricht den im Katalog vorhandenen SRD-5.1-Spezies und dem PHB-gekennzeichneten Talent Zäh.

## C02-02 · HELP.regeln[1][0]

**Redaktion** · `quelle/help.js`

**Alt:** Standard ist D&D 2024 nach SRD 5.2. Jede abweichende Einstellung ist eine Hausregel und wird so markiert.

**Neu:** Die Grundregeln folgen D&D 2024 (SRD 5.2.1). Abweichende Regeloptionen sind als Hausregeln gekennzeichnet.

**Grund:** Präzisiert die tatsächlich im App-Lizenzhinweis genannte SRD-Version; behauptet nicht, dass sämtliche Inhalte SRD sind.

## C02-03 · HELP.sub[1][1]

**Redaktion** · `quelle/help.js`

**Alt:** Die erste Unterklasse jeder SRD-Klasse stammt aus dem SRD 5.2. Alle mit ✦ markierten sind Eigenkreationen von Fablecrown – mit eigenen Ideen, Namen und Regeln. Frag deine Spielleitung, ob sie am Tisch erlaubt sind.

**Neu:** Die SRD-Unterklassen folgen dem SRD 5.2.1. Das Zeichen ✦ kennzeichnet eigene Unterklassen von Fablecrown. Kläre mit deiner Spielleitung, welche davon ihr am Tisch verwendet.

**Grund:** Quellenkennzeichnung statt unnötiger Aussage über die Reihenfolge in der Liste.

## C02-04 · HELP.effekt[1][0]

**Redaktion** · `quelle/help.js`

**Alt:** Effekte sind laufende Zauber und Zustände mit Dauer, z. B. Segnen für 10 Runden. Die App zählt die Runden bei jedem „Nächster Zug“ herunter.

**Neu:** Effekte sind laufende Zauber und Zustände mit begrenzter Dauer, z. B. Segnen für 10 Runden. Beim Zugwechsel prüft die App, ob für den jeweiligen Effekt eine Runde abgelaufen ist.

**Grund:** effTick() zählt am zugeordneten Zugbeginn oder Zugende herunter, nicht bei jedem beliebigen Zugwechsel.

## C02-05 · HELP.effekt[1][2]

**Redaktion** · `quelle/help.js`

**Alt:** Erinnerungen an Rettungswürfe („am Ende des Zuges wiederholen“) erscheinen genau dann, wenn die betroffene Kreatur dran ist.

**Neu:** Erinnerungen an wiederholte Rettungswürfe erscheinen je nach Effekt zu Beginn oder am Ende des Zuges der betroffenen Kreatur.

**Grund:** effTick() unterscheidet ausdrücklich zwischen start und end.

## C02-06 · HELP.zug[1][5]

**Redaktion** · `quelle/help.js`

**Alt:** „Neuer Zug“ setzt alles zurück. Im Kampf am Tisch passiert das automatisch, wenn du an der Reihe bist.

**Neu:** «Neuer Zug» setzt die Zugressourcen zurück. Im Kampf am Tisch geschieht der Zugreset automatisch, wenn du an der Reihe bist.

**Grund:** «Alles» könnte auch TP, Zauberplätze und Klassenressourcen meinen; keine pauschale Rücksetzung suggerieren.

## C02-07 · HELP.werte[1][2]

**Redaktion** · `quelle/help.js`

**Alt:** Rettungswurf (RW): Du wehrst etwas ab, etwa Gift (KON), einen Feuerball (GES) oder eine Bezauberung (WEI). Hervorgehobene Rettungswürfe sind geübt, dort zählt dein Übungsbonus mit.

**Neu:** Rettungswurf (RW): Du wehrst eine Gefahr ab, etwa Gift (KON), einen Feuerball (GES) oder eine Bezauberung (WEI). Bei hervorgehobenen Rettungswürfen bist du geübt und addierst deinen Übungsbonus.

**Grund:** Verständlicher Satzbau ohne Änderung des Inhalts.

## C02-08 · HELP.attr[1][2]

**Redaktion** · `quelle/help.js`

**Alt:** Der Modifikator (in Klammern) ist das, was bei Würfen zählt: (Wert − 10) ÷ 2, abgerundet.

**Neu:** Der Modifikator (in Klammern) wird bei Würfen verwendet: (Attributswert − 10) ÷ 2, abgerundet.

**Grund:** Attributswert und Modifikator werden sprachlich unterschieden.

## C02-09 · HELP.tisch[1][0]

**Redaktion** · `quelle/help.js`

**Alt:** Am Tisch spielt ihr gemeinsam: Würfe, Initiative, Effekte und Handouts sind für alle sichtbar, die im selben Raum sind.

**Neu:** Am Tisch spielt ihr im selben Raum. Initiative, gemeinsame Effekte und freigegebene Handouts werden geteilt. Bei Würfen bestimmt die gewählte Sichtbarkeit, wer sie sehen kann.

**Grund:** Die bisherige Aussage, alle Würfe seien für alle sichtbar, widerspricht HELP.tisch Absatz 4 (verdeckt / nur SL).

## C02-10 · HELP.auto[1][2]

**Redaktion** · `quelle/help.js`

**Alt:** Die App rät nie: Wo sie etwas nicht wissen kann, fragt sie nach oder zeigt den SG an.

**Neu:** Wenn der App Informationen für eine Regelentscheidung fehlen, überlasst ihr diese Entscheidung der Spielleitung. Achtet auf die Hinweise und angezeigten Schwierigkeitsgrade.

**Grund:** Entfernt die absolute, nicht nachgewiesene Zusicherung «Die App rät nie».

## C02-11 · MAGIC_ITEMS[wand-war-2].text

**Redaktion** · `quelle/extra.js`

**Alt:** +2 auf Zauberangriffe; ignoriert halbe Deckung.

**Neu:** +2 auf Zauberangriffe; deine Zauberangriffe ignorieren halbe Deckung.

**Grund:** Wie die +1-Variante formulieren; klarstellen, dass der Zauberangriff und nicht jede Wirkung Deckung ignoriert.

## C02-12 · MAGIC_ITEMS[wand-war-3].text

**Redaktion** · `quelle/extra.js`

**Alt:** +3 auf Zauberangriffe; ignoriert halbe Deckung.

**Neu:** +3 auf Zauberangriffe; deine Zauberangriffe ignorieren halbe Deckung.

**Grund:** Wie die +1-Variante formulieren.

## C02-13 · MAGIC_ITEMS[potion-poison].text

**Regelkurztext – Parserprüfung erforderlich** · `quelle/items2.js`

**Alt:** Sieht aus wie ein Heiltrank. Getrunken: 4W6 Gift und KON SG 13, sonst 1 Stunde vergiftet.

**Neu:** Sieht aus wie ein Heiltrank. Beim Trinken erleidest du 4W6 Giftschaden. Misslingt ein KON-Rettungswurf gegen SG 13, bist du 1 Stunde vergiftet.

**Grund:** Das Wort «sonst» durch die eindeutige Bedingung ersetzen. Dies bleibt eine Kurzfassung; die vollständige Regel enthält weitere Rettungswürfe.

## C02-14 · FEATS[g-life].text

**Redaktion** · `quelle/data.js`

**Alt:** +1 auf KON, WEI oder CHA. Wenn du mit einem Zauber oder einer Fähigkeit heilst, heilt das Ziel zusätzlich TP in Höhe deines Übungsbonus.

**Neu:** +1 auf KON, WEI oder CHA. Wenn du mit einem Zauber oder einer Fähigkeit heilst, erhält das Ziel zusätzliche TP in Höhe deines Übungsbonus zurück.

**Grund:** Unnatürliche Formulierung «heilt das Ziel zusätzlich TP» korrigieren; keine neue Bedingung.

## C02-15 · FEATS[g-warden].text

**Redaktion** · `quelle/data.js`

**Alt:** +1 auf KON oder WEI. Dein TP-Maximum steigt um 1 pro Stufe. Du hast Vorteil auf Rettungswürfe gegen verängstigt.

**Neu:** +1 auf KON oder WEI. Dein TP-Maximum steigt um 1 pro Stufe. Du hast Vorteil auf Rettungswürfe gegen den Zustand Verängstigt.

**Grund:** Zustand als Regelbegriff klar benennen.

## C02-16 · FEATS[o-herbs].text

**Redaktion** · `quelle/data.js`

**Alt:** Übung in einer zusätzlichen Fertigkeit (z. B. Heilkunde oder Naturkunde). Gibt eine Kreatur während einer kurzen Rast mit deiner Pflege einen Trefferwürfel aus, heilt sie zusätzlich 1W6. Nutzungen = ÜB pro langer Rast.

**Neu:** Übung in einer zusätzlichen Fertigkeit (z. B. Heilkunde oder Naturkunde). Gibt eine Kreatur während einer kurzen Rast mit deiner Pflege einen Trefferwürfel aus, erhält sie zusätzlich 1W6 TP zurück. Nutzungen = ÜB pro langer Rast.

**Grund:** Eindeutige Heilungsformulierung; Ressourcenwert unverändert.

## C02-17 · BESTIARY[gnoll][8]

**Regelkurztext – Parserprüfung erforderlich** · `quelle/extra.js`

**Alt:** Toben: Bringt er eine Kreatur auf 0 TP, bewegt er sich halb und greift als Bonusaktion an.

**Neu:** Toben: Bringt er eine Kreatur auf 0 TP, bewegt er sich bis zur Hälfte seiner Bewegungsrate und greift als Bonusaktion an.

**Grund:** «bewegt er sich halb» ist missverständlich; Änderung nur der Formulierung. Timing und vollständige SRD-Regel nicht abgenommen.

## C02-18 · BESTIARY[knight][8]

**Regelkurztext – Parserprüfung erforderlich** · `quelle/extra.js`

**Alt:** Mehrfachangriff: zwei Angriffe. Mutig: Vorteil gegen verängstigt.

**Neu:** Mehrfachangriff: zwei Angriffe. Mutig: Vorteil auf Rettungswürfe gegen den Zustand Verängstigt.

**Grund:** Bisheriger Kurztext nennt nicht, auf welche Würfe der Vorteil wirkt.

## C02-19 · FEATS[grappler].text

**Regelbefund – fachliche Freigabe und Funktionstest** · `quelle/data.js`

**Alt:** +1 STÄ oder GES. Vorteil auf Angriffe gegen von dir gepackte Kreaturen; bei einem Treffer mit einem waffenlosen Schlag kannst du zugleich packen; gepackte Kreaturen ziehst du ohne zusätzliche Bewegungskosten mit.

**Neu:** +1 STÄ oder GES. Vorteil auf Angriffe gegen von dir gepackte Kreaturen. Triffst du mit einem waffenlosen Schlag als Teil deiner Angriffsaktion in deinem Zug, kannst du einmal pro Zug Schaden verursachen und zugleich packen. Bei gepackten Kreaturen deiner Grösse oder kleiner entfallen die zusätzlichen Bewegungskosten.

**Grund:** Im Ausgangstext fehlen die Einschränkung auf die Angriffsaktion und den eigenen Zug, das Nutzungslimit sowie die Grössenbedingung. Voraussetzungen des Talents separat prüfen.

**Regelreferenz:** https://www.dndbeyond.com/sources/dnd/br-2024/feats#Grappler

## C02-20 · MAGIC_ITEMS[dagger-venom].text

**Regelbefund – fachliche Freigabe und Funktionstest** · `quelle/items2.js`

**Alt:** +1 auf Angriff und Schaden. Bonusaktion: Klinge vergiften (1 Minute). Beim nächsten Treffer KON SG 15, sonst 2W10 Gift und 1 Minute vergiftet. 1× pro Tag.

**Neu:** +1 auf Angriff und Schaden. Bonusaktion: Klinge bis zu 1 Minute vergiften. Beim nächsten Treffer mit der Klinge muss das Ziel einen KON-Rettungswurf gegen SG 15 bestehen. Bei Misserfolg: 2W10 Giftschaden und 1 Minute vergiftet. Danach ist das Vergiften erst beim nächsten Morgengrauen wieder verfügbar.

**Grund:** Eindeutiger Misserfolg und präziser Reset statt «1× pro Tag».

**Regelreferenz:** https://www.dndbeyond.com/sources/dnd/br-2024/magic-items-a-z#DaggerofVenom

## C02-21 · MAGIC_ITEMS[javelin-lightning].text

**Regelbefund – fachliche Freigabe und Funktionstest** · `quelle/items2.js`

**Alt:** Treffer wahlweise als Blitzschaden. 1× pro Tag geworfen als Blitzstrahl: 1,5 × 36 m, GES SG 13, 4W6 Blitz.

**Neu:** Treffer wahlweise als Blitzschaden statt Stichschaden. Beim Wurf auf ein Ziel in bis zu 36 m kannst du statt des Angriffswurfs einen 1,5 m breiten Blitz zwischen dir und dem Ziel erzeugen. Kreaturen in der Linie ausser dir: GES-Rettungswurf gegen SG 13; 4W6 Blitzschaden bei Misserfolg, sonst die Hälfte. Der Speer kehrt sofort in deine Hand zurück. Erneut verfügbar ab dem nächsten Morgengrauen.

**Grund:** Die bisherige Kurzfassung unterschlägt halben Schaden bei Erfolg und die Rückkehr des Speers.

**Regelreferenz:** https://www.dndbeyond.com/sources/dnd/br-2024/magic-items-a-z#JavelinofLightning

## C02-22 · MAGIC_ITEMS[luck-blade].text

**Regelbefund – fachliche Freigabe und Funktionstest** · `quelle/items2.js`

**Alt:** +1 auf Angriff, Schaden und Rettungswürfe. 1× pro Tag einen W20-Wurf wiederholen. Manche Klingen gewähren Wünsche (1W4−1).

**Neu:** +1 auf Angriff und Schaden; +1 auf Rettungswürfe, solange du die Waffe bei dir trägst. Ein misslungener W20-Test darf ohne Aktion wiederholt werden, sofern du nicht kampfunfähig bist und die Klinge bei dir hast. Das zweite Ergebnis gilt; erneut ab dem nächsten Morgengrauen. Die Klinge besitzt 1W3 Wunschladungen, höchstens eine pro Morgengrauen einsetzbar, während du sie hältst. Sind alle verbraucht, verliert sie diese Eigenschaft.

**Grund:** Die App nennt noch 1W4−1 Wunschladungen; 2024 sind es 1W3. Auch die Wiederholung ist an einen misslungenen Test und weitere Bedingungen gebunden.

**Regelreferenz:** https://www.dndbeyond.com/sources/dnd/br-2024/magic-items-a-z#LuckBlade

## C02-23 · MAGIC_ITEMS[oathbow].text

**Regelbefund – fachliche Freigabe und Funktionstest** · `quelle/items2.js`

**Alt:** Erkläre einen Feind zum geschworenen Feind: Vorteil gegen ihn, er hat keine Deckung, zusätzlich 3W6 Stich.

**Neu:** Beim Fernkampfangriff bestimmst du mit dem Befehlswort das Ziel als deinen geschworenen Feind, bis es stirbt oder sieben Tage später der Morgen anbricht. Nur ein geschworener Feind zugleich; nach dessen Tod darfst du ab dem nächsten Morgengrauen einen neuen bestimmen. Gegen ihn: Vorteil, keine Nachteile durch lange Reichweite, halbe und Dreivierteldeckung zählen nicht; Treffer verursachen zusätzlich 3W6 Stichschaden. Solange er lebt, hast du Nachteil auf Angriffe mit anderen Waffen.

**Grund:** «Keine Deckung» würde auch vollständige Deckung ausschliessen; wichtige Einschränkungen fehlen.

**Regelreferenz:** https://www.dndbeyond.com/sources/dnd/br-2024/magic-items-a-z#Oathbow

## Ergänzung – Volks- und Unterklassen-Flavour

Vier zusätzliche redaktionelle Vorschläge auf Basis der internen Regeldaten (keine externe Regelprüfung).

### C02-24 · HX_SPECIES.hxsilk.flavor

`quelle/hbclasses.js`

**Alt:** ✦ Seidlinge sind ein mottenartiges Volk aus moosigen Wäldern und alten Seidenstädten. Ihre Flügel ermöglichen ihnen das Gleiten; mit zunehmender Erfahrung können sie für kurze Zeit fliegen. Fühler, Webkunst und Gastfreundschaft prägen ihre Erscheinung und viele ihrer Gemeinschaften.

**Neu:** ✦ Seidlinge sind ein mottenartiges Volk aus moosigen Wäldern und alten Seidenstädten. Fühler und Flügel prägen ihre Erscheinung. Die Flügel helfen ihnen, einen Sturz in einen Gleitflug zu verwandeln; mit zunehmender Erfahrung lernen sie auch kurze Strecken zu fliegen. Webkunst und Gastfreundschaft prägen viele ihrer Gemeinschaften.

**Grund:** Trennt körperliche Merkmale und kulturelle Traditionen; Gleiten bleibt an einen Fall gebunden. Siehe Gleitflügel und Flügelschlag.

### C02-25 · HX_SPECIES.hxoculi.flavor

`quelle/hbclasses.js`

**Alt:** ✦ Oculi besitzen einen etwas grösseren Kopf mit drei Augen. Das dritte Auge nimmt feine magische Veränderungen wahr. Die Kunst der Beobachtung prägt ihre Handwerks- und Erzähltraditionen.

**Neu:** ✦ Oculi besitzen einen etwas grösseren Kopf mit drei Augen. Mit konzentriertem Blick können sie wirkende Magie erkennen; die Kraft ihres dritten Auges offenbart ihnen vorübergehend auch Unsichtbares. Die Kunst der Beobachtung prägt ihre Handwerks- und Erzähltraditionen.

**Grund:** Kein permanentes magisches Gespür suggerieren. Arkaner Schimmer ist eine Aktion, Drittes Auge zeitlich und in der Nutzung begrenzt.

### C02-26 · SUB_DESC[mon/openhand]

`quelle/subs2.js`

**Alt:** Du meisterst den waffenlosen Kampf bis zur Vollendung. Deine Schläge werfen Gegner um, stossen sie fort oder unterbinden ihre Gelegenheitsangriffe – und dein Körper heilt sich selbst.

**Neu:** Du verfeinerst die Kunst des waffenlosen Kampfes. Ein gezielter Schlaghagel kann Gegner aus dem Gleichgewicht bringen, sie zurückstossen oder ihre Gelegenheitsangriffe unterbinden. Später lernst du, durch innere Konzentration deine eigenen Wunden zu lindern.

**Grund:** Technik der offenen Hand setzt Schlaghagel voraus; Umwerfen und Stossen hängen vom Rettungswurf ab. Selbstheilung ist eine aktive, begrenzte Fähigkeit.

### C02-27 · SUB_DESC[sor/draconic]

`quelle/subs2.js`

**Alt:** Die Macht der Drachen hat deine Magie geprägt. Deine Haut wird zäh wie Schuppen, deine Zauber tragen die Kraft deines Ahnen, und später wachsen dir Drachenflügel.

**Neu:** Die Macht der Drachen hat deine Magie geprägt. Deine Haut wird zäh wie Schuppen, und deine Zauber tragen die Kraft deines Ahnen. Mit wachsender Erfahrung kannst du Drachenflügel entfalten und dich für eine begrenzte Zeit in die Lüfte erheben.

**Grund:** Drachenflügel sind eine zeitlich begrenzte Fähigkeit; keine dauerhaft sichtbaren oder verwendbaren Flügel behaupten.
