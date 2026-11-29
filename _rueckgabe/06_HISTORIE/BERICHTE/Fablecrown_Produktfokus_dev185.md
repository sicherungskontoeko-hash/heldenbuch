# Fablecrown – Neuausrichtung auf die Spieltisch-App

Stand: 28.11.2026. Produktbasis: dev.185, `12ddc3e6dbabf69944d0f1ec4f4f354fe6bacc24`, Branch `gpt/dev58-fix`. A+ ist auf `archive/aplus-dev185` eingefroren (identischer Commit). Keine Veröffentlichung, kein neuer Spielcode, keine Änderung bestehender Spielstände, keine Entfernung von Funktionen. Beide normalen Builds verwenden weiterhin den bisherigen Produktpfad. Die A+-Prototypen bleiben im Repository, sind jedoch nicht Teil des normalen Builds.

## Entscheidungen nach Prüfung der bisherigen Produktänderungen

| Befund / Commit | Entscheidung | Grenze |
|---|---|---|
| D150-06 / 9d5e956 Monsteraufladungen | Beibehalten; konkurrierende Einträge verschiedener Fähigkeiten bleiben erhalten | Gezielte Regression, kein vollständiger Mehrgerätetest |
| D150-03 / aaf8af7 Chronik | Beibehalten; ungültige reservierte Schlüssel isoliert | Modelltest |
| D150-04 / cea4324 Ansagen | Beibehalten; Quittierung erst nach nachgewiesener Chronikspeicherung | Native Abnahme offen |
| D150-05 / b2e07fa Kampfabschluss | Beibehalten; Eintrag bei beobachtetem bestätigten Abschluss | Keine durchgehend atomare Speicherung nachgewiesen |
| D150-02 / fe4bcd4 Gegnerlimit | Beibehalten; verhindert unzulässigen Überlauf | Konfliktauflösung offen |
| D150-02 / 75e6d1d Suche | Beibehalten; Berechtigung, Kapazität und lokale Übernahme geprüft | Kein Nachweis einer Remote-Quittung |
| D150-01 / bebf2fc Effektlimit | Beibehalten; verhindert ungültige Effekt-/Erinnerungslisten | Gleichzeitige generische Effekte weiterhin fehlerhaft |
| R108-05 / 1404fe0 Historische IDs | Beibehalten; nur konkret nachweisbare Retirement-Projektion zulassen | Mehrdeutiger Altfall rot |

Dies ist eine vorläufige Entscheidung auf Grundlage der Quellcode-Diffs und der erneuten Tests, kein Beweis für Fehlerfreiheit. Kein pauschaler Rollback auf dev.150: dadurch würden geprüfte Schutzkorrekturen verlorengehen. Seit dev.150 sind ausserhalb des Architekturbereichs nur vier Produkt-JS-Dateien und sieben Testdateien geändert. Die Buildskripte, Bild- und Inhaltsdaten sind unverändert.

## Neu ausgeführte Prüfung des normalen Produkts auf dev.185

- Standalone-Syntax und PWA-Build: beide erfolgreich.
- Ausgewählte Produktregressionen: 37/38 bestanden. `r108-snapshot` unverändert rot (Altfall). Keine Änderung der Testerwartung.
- Chromium offline: dev49 40/40, dev50 22/22, dev51 10/10, dev52 14/14, dev53 10/10, dev54 19/19, dev55 17/17, dev58 19/19 = 151/151. Bilddekodierung, ausgewählte Layouts, Regeldaten, Charaktere, Import/Export-Vorschau und Speicherfehler-Simulation. Keine vollständige visuelle oder SRD-Abnahme.
- Neuer Performance-/Layout-Smoke-Test: sechs Ansichten, 320/390/768/1280 CSS-Pixel, je drei Render-Aufrufe. Kein horizontaler Seitenüberlauf in den 24 geprüften Kombinationen und keine Page-Errors. Mediane Renderzeit 2,3–41,7 ms; Einrichtung/Boot inklusive Übertragung der HTML-Datei über Playwright 3255 ms. Das sind lokale Einzelmessungen ohne echte Mobilhardware, kein Vergleich zur Ausgangsversion und kein Performance-Optimierungsnachweis. Standalone-PWA-Einzeldatei 13,09 MB (dezimal, siehe Build-Log).
- Native Speicherung: erneuter Lauf `dev51.test.py` ohne Offline-Flag endet vor dem ersten Prüfschritt mit ERR_BLOCKED_BY_ADMINISTRATOR. Echte Mehrgeräte- und WebGL-Abnahme weiterhin offen.
- Aktueller Gegenbeweis `architektur/baseline/combat.cjs`: D150-01 reproduziert weiterhin zwei divergierende Effektlisten; D150-02 zeigt vier gültige 300er-Zustände und einen validen Wire-Snapshot; D150-06 erhält beide Aufladungseinträge. Die Gegenbeispiele sind Diagnose, keine pauschale Abnahme.
- Git fsck --full --strict und bundle verify erfolgreich; Archiv und Produktbasis identisch, Arbeitsbaum sauber.

## Ab jetzt: verbindlicher kleiner Zielumfang

1. **P0: Normalen Spielbetrieb absichern.** Gleichzeitige generische Effekte im realen Spieltisch reproduzieren und kleinste sichere Lösung prüfen; keine naive Vereinigung von Snapshots (würde gelöschte Effekte wiederbeleben). Keine zusätzliche Architektur vor konkretem Bedarf. Bestehende SL-Rollen, lokale Charakterhoheit und Datenformate beibehalten. Keine sichtbare Einschränkung bestehender Funktionen oder Protokolländerung ohne ausdrückliche Entscheidung. Historischer R108-05 darf bei uneindeutiger Historie nicht durch geratenes Wiederherstellen gelöst werden. Kein Import aktiver Alt-Kämpfe in einen neuen Architekturpfad.
2. **P0: Reale Arbeitsabläufe.** Charakter erstellen, laden, Angriff/Schaden, Zauberplatz, Konzentration, Zugwechsel, kurze/lange Rast, Inventar/Transfer, Export/Import, Neustart. Mehrspieler: ein SL, drei Spieler, normaler Verbindungsabbruch und Wiederanlauf; ein Gerät je Charakter zur selben Zeit, abwechselnder Gerätewechsel bleibt gewünschter Anwendungsfall. Native Tests mit echtem Browser/Broker und lokalen Testdaten. Kein automatisches Failover, komplexe A+-Migration oder Mehrfach-SL-Wechsel als Voraussetzung für diese Version; bestehende Funktionen nicht löschen.
3. **P1: UX/Performance.** Auf Basis reproduzierter Probleme optimieren. Schwerpunkt auf Mobilgerät und Tablet, schnelle Suche, Bogen, Kampf, einheitliche Artefaktwürfel bei verfügbarer Grafikleistung. SVG-Notfallfallback behalten. Keine Änderung am Würfelrenderer in diesem Paket.
4. **P1: Inhalt und Grafik.** Keine neuen Inhalte oder Balanceänderungen. Bestehende Assets und Beschreibungen prüfen; Lore-Einbau erst nach der vorgesehenen technischen Freigabe.
5. **Einmalige Claude-Prüfung:** Nur normaler Produktbuild, kompakter Quellstand, Testskripte und exakte bekannte Fehler. A+-Kandidatentests und historische Git-Historie nicht als Prüfpflicht. Erst nach P0-Korrekturen; priorisieren: native Persistenz, echte Mehrgeräte-Sitzung, D150-01, Wiederherstellung, kritische Spielregeln. Blockierte Tests separat ausweisen. Danach echter Spielabend und RC1 nur mit Freigabe.

## Dateien

`Fablecrown_dev185_Archiv.bundle` ist inkrementell und setzt die bestehende dev.70-Sicherung voraus. Enthält die beiden Branch-Referenzen auf denselben HEAD. Die normale HTML-Einzeldatei im separaten ZIP ist ein interner Testbuild, kein Release; enthält die bestehende App ohne A+-Testpfad. Vor Test mit realen Spielständen separat exportieren, keine laufende Sitzung umstellen. Testberichte im Kontrollpaket enthalten die Rohprotokolle. Keine Claude-Tokens verbraucht.
