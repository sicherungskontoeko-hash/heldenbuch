# Fablecrown – Content-Audit 04: Abenteuer

Basis: dev.198, HEAD 42d7d53a (CLAUDE_FINAL.zip). Nur separate Textvorschläge, kein Einbau.

## Abdeckung
Die eingebauten Abenteuer «Der Letzte Krug» und «Die Machtader» wurden als JSON-Daten aus adv-krug.js und adv-machtader.js gelesen. Gezielter inhaltlicher Abgleich von Handlung, Zählern, Bedingungen und Kampfanweisungen. Die folgenden Referenzprüfungen wurden tatsächlich ausgeführt:

- quelle/adv-krug.js: 8 Kapitel, 37 Szenen, 253 Blöcke; 12 Kampfverweise, 21 Merkpunktverweise, 75 Gegenstandsverweise, 11 eigene Monsterverweise geprüft.
- quelle/adv-machtader.js: 7 Kapitel, 20 Szenen, 130 Blöcke; 8 Kampfverweise, 13 Merkpunktverweise, 13 Gegenstandsverweise, 20 eigene Monsterverweise geprüft.

Alle oben gezählten Referenzen wurden in den jeweiligen Abenteuer- bzw. gemeinsamen Katalogdefinitionen gefunden. Alle 75 Krug-Gegenstandsregeln in Szenen entsprechen exakt den Katalogtexten. Dies beweist keine vollständige Regelkonformität oder Spielbarkeit.

## Redaktion
11 neue Änderungsvorschläge; 65 kumulativ (54 aus 01–03 plus 11 aus 04). Alle 11 Originalwerte per eindeutigem JSON-Pfad und SHA256 verifiziert. Der Verdacht-Hinweis erscheint absichtlich zweimal: Beide Pfade sind einzeln angegeben.

## Gesonderte Befunde für Claude/PO (keine Änderung beauftragt)
- A04-R1 – Krug, Finale fs2: Begegnung krug-e-schlaegerei enthält Prunella fest als Gegnerin, obwohl sie laut Kampftext fehlen soll, wenn sie geholfen hat. adventure.js advFight nutzt die Begegnung; bedingte Zusammensetzung im UI gezielt prüfen. Kein automatischer Umbau verlangt: zunächst prüfen, ob SL Prunella vor dem Start zuverlässig abwählen kann.
- A04-R2 – Krug, Akt 4 Einleitung: Alarm kann vor gelungenem Eiertausch auftreten. Kurzfassung garantiert trotzdem das Ei; die Schrittanweisung verlangt nach Misserfolg erneuten Versuch. Für die SL einen klaren Übergang bei Alarm vor Erwerb definieren; keine neue Mechanik ohne Freigabe.
- A04-R3 – Machtader, Finale: mach-e-k3c ist als separate Phase-2-Begegnung vorhanden, wird aber von keinem Kampfblock direkt referenziert. Name nennt ausdrücklich Einsetzen in den laufenden Kampf. In der App prüfen, ob die SL dies ohne Suche oder Verlust des Kampfzustands ausführen kann. Das ist ein UX-Prüfpunkt, kein nachgewiesener Defekt.

## Grenzen
Keine vollständige Einzelprüfung aller Regeltexte, keine neue Bildgenerierung, kein App-Build, keine UI- oder Spieltests. Die eingebauten Abenteuerdateien sind laut Dateikopf generiert: Claude soll den Generator bzw. die autoritative Quelle prüfen und die Änderungen nicht blind in generierten Dateien vornehmen. Keine Änderungen an Zahlen, IDs, Spiellogik oder Programmcode.
