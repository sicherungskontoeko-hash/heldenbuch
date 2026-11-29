# Fablecrown dev.197 – Abschluss des gebündelten Cleanup-Auftrags

HEAD `f5e03ec1a0de46b21231859ec0181b0820843c6d`, Basis dev.195 `ccecbaf2835883656a0b2aae6e1d78a99ce62254`, Branch `gpt/dev58-fix`. A+ bleibt separat archiviert (`archive/aplus-dev185`). Keine Veröffentlichung, keine neuen Spielfunktionen, keine Änderung von Datenformaten, Spielwerten oder freigegebenen Bildern/Texten.

## Sechs Arbeitspakete
1. **Code:** Timer-Einträge werden nach Ausführung und Flush freigegeben; erneut geplante Arbeit bleibt erhalten. Keine Änderung des Speicherprotokolls.
2. **Effizienz:** Auswahl gegenseitig ausschliessender Schadensoptionen verwendet nur eine statt zwei Charakterableitungen; Ergebnis unverändert. Kein gemessener allgemeiner Geschwindigkeitsgewinn auf realer Hardware.
3. **CSS/UX:** Alte Warnhinweise und Timer wirken nicht mehr auf einen anderen Helden oder einen neueren Erfolgshinweis. Statischer CSS-Check: 2335 Regelblöcke, 0 Parserfehler, 0 exakt wiederholte Deklarationen innerhalb eines Blocks. Keine unbewiesenen CSS-Löschungen. Offline-Chromium: 24/24 geprüfte Kombinationen (6 Ansichten x 4 Breiten) ohne horizontalen Überlauf oder JavaScript-Fehler. Renderzeiten in layout.json, keine Hardware-Benchmarks.
4. **Assets:** 389 eingebettete Bildreferenzen, 389 unterschiedliche Inhalte; keine byte-identischen Duplikate. Keine Bilder oder Schriften gelöscht. Claude-Paket enthält PWA nur einmal, grosse Bildquellen nicht doppelt; Wiederherstellung exakt aus PWA geprüft.
5. **Texte/Regeln:** 19/19 bestehende dev58-Regeldaten-/Lore-Prüfungen grün; keine U+FFFD-Ersetzungszeichen in JS. Keine redaktionellen Änderungen ohne Freigabe; keine vollständige manuelle Einzeltextprüfung.
6. **Gesamtprüfung:** 48/49 ausgewählte Suiten (39/40 Node, 9/9 Python); 7/7 neuer Cleanup-Test, vorher 1/7. Drei Build-Varianten erfolgreich. Git fsck, Bundle-Verify, Wiederherstellung von dev.70 bis HEAD und Archiv-Branch erfolgreich. Kein vollständiger historischer Gesamttest (Node-Playwright-Abhängigkeit fehlt; native HTTP-Navigation erneut mit ERR_BLOCKED_BY_ADMINISTRATOR blockiert).

## Offene Abnahme
- R108-05 in r108-snapshot.test.js: alter Journal-Eintrag bei wiederverwendeter Gegner-ID, erwartet 10 TP, tatsächlich 5. Nicht umdefiniert.
- Gleichzeitige generische Effekte können bei verspäteten Snapshots verloren gehen; kein Fix in diesem Auftrag. Protokolländerung nicht freigegeben.
- Native IndexedDB, echte Mehrgeräte-/MQTT-App-Tests, echtes WebGL, realer Spielabend und vollständige visuelle/manuelle Abnahme fehlen. Kein RC-Freigabestatus.
- Claude soll nur die kritischen offenen Prüfungen durchführen (siehe separates Paket), keine neue Architektur und keine ungeprüften Änderungen. Codefreeze empfohlen, bis Abnahme und konkrete kritische Fehler vorliegen.

Die sechs Themen wurden im Rahmen dieses Auftrags bearbeitet bzw. geprüft; das bedeutet nicht, dass alle möglichen Altlasten nachgewiesen entfernt oder alle Funktionen freigegeben sind. Der Umfang bleibt absichtlich begrenzt.
