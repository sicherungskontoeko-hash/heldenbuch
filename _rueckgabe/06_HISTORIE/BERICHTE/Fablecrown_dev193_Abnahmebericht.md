# Fablecrown dev.193 – Codebereinigung

HEAD `ded1dc03125f8243c6f95c5acab908b71611e885`, Branch `gpt/dev58-fix`. Basis dev.191 `fc4c1fe0c8b6b4d90171e8d96213126faf328857`.

- dev.192: 75 A+-Versuchsdateien (510’309 Bytes, 3158 Git-Diff-Zeilen) aus dem aktiven Produktzweig entfernt. Das vollständige unveränderte Verzeichnis bleibt auf `archive/aplus-dev185`, Commit `12ddc3e6dbabf69944d0f1ec4f4f354fe6bacc24`. Vor Entfernung keine Referenz auf `architektur/` oder `aplus-` ausserhalb des Verzeichnisses in den untersuchten getrackten Textquellen (generierte HTML-Dateien ausgenommen). Produktbuild erfolgreich. Keine Entfernung aktiver Spielfunktionen; keine nennenswerte Verkleinerung der App durch die Archivierung, da A+ bereits nicht eingebunden war.
- dev.193: 17 unbenutzte lokale Variablen in 10 JS-Dateien entfernt (TypeScript-Analyse noUnusedLocals, zusammengefügte JS-Quellen ohne Bibliothekstypen; 17 vor, 0 gemeldete danach). Darunter nicht genutzte Array-Suchen, Summen, HP-Prozentrechnung und Filter. Keine Behauptung, dass sämtliche toten Pfade im gesamten Projekt identifiziert sind. Keine byte-identischen eingebetteten Bild-URLs in den geprüften JS-Quellen; Bilder, Fonts, Abenteuer und Spielwerte nicht verändert.

## Tests auf den dev.193-Quellen

- 3/3 Builds (index, Standalone/PWA, www).
- 39/40 ausgewählte Node-Produktregressionssuiten. Einziger Fehler: bekannter R108-05 in r108-snapshot.test.js (historische Ziel-ID: erwartet 10, tatsächlich 5 TP).
- 6/6 zusätzliche Python-Suiten (davon fünf Chromium-Suiten und ein Build-Test), 55 Einzelprüfungen. Einschliesslich dev58: 19/19, mechanische Daten unverändert gegenüber freigegebener Baseline mit dokumentierter Typkorrektur.
- Git fsck, Bundle-Verifikation und Wiederherstellung ab dev.70 inklusive Archiv-Branch erfolgreich.

Keine Veröffentlichung, kein Merge, keine neuen Inhalte, kein geändertes Datenformat. Generierte getrackte HTML-/PWA-Abbilder bleiben im Git unverändert; die beigefügte App wurde frisch aus dev.193 gebaut. Vollständige Gesamtabnahme, echte Mehrgeräte-Synchronisation und native Speicherprüfung wurden hier nicht ausgeführt. Der bekannte Konflikt bei generischen Effekten bleibt offen. Keine messbare Beschleunigung behauptet.

## Wiederherstellung

Das kumulative Bundle benötigt das vollständige dev.70-Bundle; das kleine Delta benötigt dev.191. Beide enthalten die Referenz auf das eingefrorene Archiv. Das normale Testbuild-ZIP enthält keine Entwicklungsartefakte. Testdaten verwenden; bestehende Spielstände vorher exportieren.
