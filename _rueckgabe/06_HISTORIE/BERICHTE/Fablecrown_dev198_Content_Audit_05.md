# Fablecrown – Content-Audit 05: Originalauflösung und Fähigkeiten

Basis dev.198, HEAD 42d7d53a. Nur Vorschläge, kein Codeeinbau.

## Bildprüfung
43 Bildmotive (42 zusätzlich gegenüber der dokumentierten Originalsichtung in Paket 01) wurden in Kontaktgruppen aus den tatsächlich eingebetteten Bilddateien betrachtet, mit 1:1-Pixelgrösse je Motiv: 6 neuere Klassen, 18 zugehörige Unterklassen, 19 Volksbilder. Bilddaten mittels SHA256 dem Inventar zugeordnet. Keine zwingenden Ersatzkandidaten; auch Halbelfen und Halborks sind kompositorisch unterscheidbar. Bildmotive sind keine mechanischen Versprechen (besonders Fadenträger und Seuchenmagie). Keine vollständige pixelgenaue Anatomieprüfung der restlichen Bibliothek. Kein neues Bild in diesem Paket.

## Textlektorat
8 neue konkrete Alt-/Neutextpaare, kumulativ 73. 6 Fähigkeiten und 2 Bestiarium-Kurztexte. Originaltext jeweils genau einmal in der angegebenen Quelldatei gefunden; keine doppelte Zielstelle gegenüber den früheren Paketen. Keine Änderung von Zahlen, IDs, Regelfeldern oder Programmcode. Regeltexte sind teilweise parserrelevant: Claude muss sie vor Einbau gegen die automatische Verarbeitung prüfen. Keine externe SRD-Vollprüfung.

## Gesonderte Regelfragen – nicht automatisch ändern
- C05-R1: Runenmeister/Wandelmeister (Stufe 18): Text sagt INT-Mod-mal pro kurzer Rast; Ressourcenfunktion rkgleit verwendet Math.max(1,c.mod.int). Mindestzahl 1 fehlt im Text. Claude/PO sollen entscheiden, ob Text oder Berechnung autoritativ ist.
- C05-R2: Blutweber/Herr des roten Fadens: «hast weniger als 2 Blutladungen, erhältst du 2 zurück». Bei 1 verbleibenden Ladung ist nicht eindeutig, ob auf 2 aufgefüllt oder 2 hinzugefügt werden soll. Vor jeder Korrektur bestehende automatische Verarbeitung und Designabsicht prüfen.
- C05-R3: Seidling/Seidenstaub: «Keine Wirkung durch geschlossene Augen oder vollständige Deckung.» Unklar, ob geschlossene Augen der anwendenden oder der betroffenen Kreatur gemeint sind. Mechanikentscheidung separat, kein Ersatztext.

## Noch offen
Weitere Bestiarium- und Gegenstandseinträge, restliche Originalauflösungsprüfung, native UI-Ausschnitte und vollständige unabhängige Regelprüfung. Bestehende Freigaberegeln und 5 Stilbeispiele vor breitem Einbau bleiben bestehen. Keine App-Funktionstests oder Änderungen an App-Dateien in diesem Paket.
