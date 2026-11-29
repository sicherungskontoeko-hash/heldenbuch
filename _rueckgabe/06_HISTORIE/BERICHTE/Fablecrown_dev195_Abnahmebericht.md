# Fablecrown dev.195 – Charakterbogen- und Suchfilter-Cleanup

HEAD `ccecbaf2835883656a0b2aae6e1d78a99ce62254`, Branch `gpt/dev58-fix`, Basis dev.194 `6886f742317ca9b30ffe6c9152d5b7a6ff5967fe`.

## Änderungen
- `ux.js`: Die bisherige Spaltenzuordnung und Reihenfolge bleiben unverändert. Unveränderte Blöcke werden nicht mehr erneut aus dem DOM entfernt und eingehängt. Tatsächliche Positionsänderungen erfolgen durch insertBefore. Das erhält im getesteten unveränderten Layout den Eingabefokus und die Textauswahl. Mobile Rückkehr zur ursprünglichen Spaltenanordnung unverändert.
- `extra.js` / `app.js`: Suchbegriffe für Klassen, Spezies, Hintergrund, Inventar, Zauber und Helden über einen gemeinsamen Matcher vorbereiten, nicht für jeden Treffer erneut normalisieren. Keine Änderung an Suchkriterien, Auswahl, Gruppierung oder Daten. Keine globale Speicherung von Suchbegriffen. Beim erstmaligen Katalogaufbau kann zusätzlich die bestehende Leerprüfung normalisieren.
- `tests/sheet-cleanup.test.py`: Neue Original-App-Prüfung im Offline-Chromium (Speicherstub), vor Änderung 6/9, nach Änderung 9/9. Drei zuvor verfehlte Kriterien: unnötige DOM-Mutationen, Fokusverlust bei unverändertem Layout, redundante Normalisierung der Klassensuche. Alle übrigen Verhaltensprüfungen unverändert bestanden. Eingebunden in run-all.sh.

## Testnachweis
- 39/40 ausgewählte Node-Produktregressionen, 8/8 zusätzliche Python-Suiten (7 Chromium/1 Buildprüfung): 47/48 Suiten insgesamt. Der bekannte R108-05 (historische Gegner-ID, erwartet 10 statt tatsächlich 5 TP) bleibt unverändert rot.
- Standalone/PWA, Quellen-index und www-Build erfolgreich. Git fsck --full --strict, Bundle-Verify und Wiederherstellung des HEAD aus der dev.70-Sicherung und kumulativem Bundle erfolgreich.
- Keine neue Architektur, keine geänderten Spielwerte, Assets oder Datenformate. Keine Veröffentlichung. Generierte getrackte HTML/PWA-Abbilder nicht als Quellcodeänderung übernommen; beigefügte App frisch gebaut. Kein behaupteter messbarer Geschwindigkeitsgewinn auf realer Hardware. Native Speicherung, echter Mehrgerätebetrieb, WebGL und allgemeine Effekt-Synchronisation weiterhin nicht abgenommen.
