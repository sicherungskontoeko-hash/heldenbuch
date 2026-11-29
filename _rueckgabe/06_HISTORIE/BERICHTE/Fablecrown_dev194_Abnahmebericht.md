# Fablecrown dev.194 – Such- und Listenbereinigung

HEAD `6886f742317ca9b30ffe6c9152d5b7a6ff5967fe`, Branch `gpt/dev58-fix`, Basis dev.193 `ded1dc03125f8243c6f95c5acab908b71611e885`.

## Änderungen
- `search.js`: Vorhandenen, zuvor ungenutzten SRCH_HOME-Cache sinnvoll verwenden. Statische Suchlisten bei unveränderter Quelle wiederverwenden, statt pro Suchbegriff zu kopieren und die Standardansicht erneut zu filtern. Bei Neuaufbau des Index auch den Filtercache verwerfen. Hausregeln weiterhin bei jeder Suche live abbilden; keine Hausregeln in statische Listen schreiben. Bestehendes Ranking, Quellen- und Abenteuerfilter unverändert.
- `app.js`: Höhen und sichtbaren Scrollanker in einem Durchlauf ermitteln, statt die Liste ein zweites Mal zu durchlaufen. Alten ResizeObserver auch beim vorzeitigen Wechsel zur Ansicht ohne Held beenden. Scrollanker und Höhenlogik unverändert.
- `tests/search-layout-cleanup.test.py`: Neun Prüfungen mit originaler App im Offline-Chromium, in Gesamtlauf registriert. Dev.193: 5/9 (vier neue Optimierungs-/Strukturkriterien nicht erfüllt); dev.194: 9/9. Kein Beweis, dass dev.193 vier Spielfehler hatte.
- Statische Vorprüfung: keine eindeutig unreferenzierten globalen Funktionsdeklarationen anhand der verwendeten Namenssuche; keine identischen Top-Level-CSS-Regelblöcke und keine identischen CSS-Deklarationen innerhalb der geprüften Regeln. Keine vorsorgliche Entfernung dynamisch genutzter Klassen oder Assets. Diese Prüfung ist keine vollständige Erreichbarkeitsanalyse.

## Prüfung
- 39/40 ausgewählte Node-Produktregressionen; bekannter R108-05 in r108-snapshot.test.js weiterhin rot (erwartet 10, tatsächlich 5 TP bei historischer ID).
- 7/7 zusätzliche Python-Prüfsuiten (sechs Browser-Suiten mit Speicherstub, ein Build-Test). Neue Suche/Scrollsuite 9/9, darunter identische Ergebnisreihenfolge für 14 Suchkonfigurationen, Live-Hausregeln, Cache-Invalidierung, Positionsmessung und Scrollposition im Original-Zauberbuch.
- Standalone/PWA, Quellen-index und www-Build erfolgreich. Git fsck --full --strict und beide Bundle-Verify erfolgreich. Wiederherstellung des neuen Commits aus der vorhandenen dev.193-Sicherung erfolgreich.

Keine neuen Spielfunktionen, Spielwerte, Datenformate oder geänderten Grafiken. Kein Merge, Push oder Deployment. Generierte getrackte HTML-/PWA-Abbilder bleiben wie in dev.193 unverändert; beigefügte App frisch aus dev.194 gebaut. Kein gemessener Zeitgewinn auf echter Hardware; nachgewiesen sind weniger Listenallokationen und Layoutabfragen. Native Speicherung, echter Mehrgerätebetrieb, WebGL und die allgemeine Effekt-Synchronisation nicht abgenommen. A+ bleibt archiviert.
