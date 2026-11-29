# Art Direction und Textaudit – Fablecrown dev.198

## Basis und Prüfgrenze
Original: Fablecrown_dev198_CLAUDE_FINAL.zip, HEAD 42d7d53a6d6e4a04197c64adbeab9db91c046e9a. SHA256 des vorhandenen PWA-Builds stimmt mit Manifest überein. Inhaltliche Prüfung, keine Programmänderung.

## Bilder
- 390 eingebettete Bildvorkommen extrahiert und dekodiert: 389 WebP + 1 PNG (Favicon). Alle haben unterschiedliche SHA256. Alle auf nummerierten Kontaktbögen visuell betrachtet. Dies ist keine vollständige anatomische Originalauflösungsabnahme sämtlicher Bilder.
- Alle 132 erwarteten Bildschlüssel der 22 Klassen, 82 Unterklassen, 23 Völker und 5 Hintergründe sind vorhanden (exakter ID-Abgleich nach Laden der Inhaltsdefinitionen). Kein Schlüssel fehlt.
- Eigene Völker: Brachar (vier Arme je Figur), Oculi (drei Augen), Gratlinge (Knochenleisten), Feyri (Hornansätze/keine Flügel) und Trilaner (schlanke Silhouette, Greifschwanz, Fingerzahl nicht sicher zählbar) anhand der Originalauflösung der eingebetteten Dateien genauer kontrolliert. Keine bestätigten Motive unnötig austauschen.
- #300 `ankheg`: einzig klar priorisierter Austauschbefund der Sichtung. Original 135 × 96 Pixel, 4'616 Bytes, Rahmen, abgeschnittener Körper. Neu generiertes Ersatzmotiv 256 × 256 Pixel, WebP, 13'250 Bytes; Mehrbedarf 8'634 Bytes Bilddaten (vor Base64). Eindeutige Zuordnung und Prüfsummen in BILDERSATZ.json. Die separate Abenteuervariante `u-mach-ankheg` bleibt erhalten.
- Bestiarium: zwei Auflösungsgruppen (viele alte 96px hohe Illustrationen sowie neuere 256px-Quadrate). Nicht jedes kleinere Bild ist ein Qualitätsmangel in seiner Kartenansicht. Keine pauschale Neugenerierung. Drachen-Altersvarianten unterscheiden sich in der kleinen Vorschau wenig: optionaler Art-Direction-Hinweis, kein nachgewiesener Fehler. Ähnlichkeit der Morgath-Phasen ist durch das Abenteuer erklärt. Der weichgezeichnete Bannerbereich ist kein eindeutiger Fehler, solange die Darstellung mit Text nicht geprüft ist.
- Die 9 grossen Stimmungsszenen umfassen zusammen rund 1.58 MB (dekodierte Dateien), die 132 Charakter-/Hintergrundmotive plus 3 Zusatzbilder rund 3.34 MB. Optimierung nicht auf Verdacht: keine Qualitätsreduktion und kein Austausch gut funktionierender Bilder. Keine identischen Bilder zum Löschen gefunden. Separate PWA-Icons ausserhalb des HTML nicht in der Zählung.

## Texte
- 368 Zauberdefinitionen, 368 zugehörige Flavourtexte, keine fehlenden oder verwaisten IDs. Aktive Klassen-/Unterklassen-/Volks-/Hintergrundtexte aus Inhaltsdefinitionen gelesen: 22/82/23/5, vollständig vorhanden. Die Flavourdateien und die ausgewerteten Unterklassen-/Hausregelquellen enthalten kein ß. Die aktive Beschreibung ist massgeblich; ältere Fallback-Texte nicht blind ändern.
- 16 gezielte Vorschläge (14 Zauber, 2 Unterklassen) mit exaktem Alttext, Neutext und Begründung. Keine Regeländerung; Vergleich anhand der vorhandenen Fablecrown-Regelkurztexte, keine unabhängige Vollprüfung des SRD. Die ersten fünf Vorschläge dienen als Stilbeispiele; Integration erst nach Freigabe.
- Der Nutzerwunsch nach atmosphärischem, nicht überladenem Stil und klarer Trennung zwischen Lore und Mechanik bleibt gewahrt. Keine neuen Weltfakten, keine Umbenennungen. Auch die guten bestehenden Texte bleiben erhalten.

## UX / Design
Die vorhandene Bildsprache ist weitgehend kohärent: Charakterkarten mit detailreichen Figuren, Bestiarium in Pergamentoptik, eigenständige Stimmungshintergründe. Priorität ist die Lesbarkeit auf kleinem Display; kein zusätzlicher Zierrat. Die visuelle Kontrolle sämtlicher gerenderter Dialoge, mobilen Bildausschnitte und Textüberlagerungen ist noch offen. Für Claude keine technische UX-Arbeit ohne konkret belegten Befund.

## Restarbeit und Abgrenzung
Die vollständige manuelle Einzelabnahme sämtlicher Bilder in Originalauflösung, das systematische Regel- und Textlektorat der Gegenstände, Talente, Bestiarium-Regeltexte, Hilfe, Abenteuer und aller UI-Texte sind nicht abgeschlossen. Das vorliegende Paket ist der erste konkrete Content-Abschlussblock, kein pauschales PASS. Kein Programmcode, keine Werte, keine Spielstände und kein App-Build verändert; keine Tests der tatsächlichen Integration ausgeführt. Der unabhängige R108-05-Befund bleibt Claudes Programmieraufgabe.
