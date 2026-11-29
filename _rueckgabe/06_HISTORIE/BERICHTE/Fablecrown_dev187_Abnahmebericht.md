# Fablecrown dev.187 – Produktfokus

HEAD `d50bebd6ae06ad546b555785740c6d7473a2a7d6`, Branch `gpt/dev58-fix`, Basis dev.186 `73acc81f5fb6e470123cfee08cd6b1e6ba64ea56`. A+ auf dev.185 unverändert archiviert. Kein Release/Deployment, kein Formatwechsel, keine Spielwerteänderung.

## D150-01 – Teilkorrektur: verwaiste Rettungswurf-Erinnerungen

Der bestehende Dreiwege-Merge führte Effekte und Erinnerungen unabhängig zusammen. Wenn Gerät A einen bekannten Effekt löscht oder auf ein anderes Ziel legt und Gerät B gleichzeitig eine Erinnerung für das alte Ziel erzeugt, blieb die ungültige Erinnerung stehen. Die Korrektur in `quelle/rules.js` prüft nach der Projektion die Zuordnung zu den aus den drei Eingangszuständen bekannten Effekten. Nicht zuordenbare historische Erinnerungen werden nicht geraten oder pauschal gelöscht. Andere gültige Erinnerungen bleiben erhalten. Keine neuen Speicherfelder oder Transportregeln. `tests/effect-merge-reminder.test.js` reproduziert beide Merge-Richtungen und den originalen Snapshot-Pfad mit VM-Netzwerkfixture.

## Tatsächlich ausgeführt

- Neue Regression: vor Korrektur 2/7, nach Korrektur 7/7.
- Ausgewählte Produktregressionen 39/40 Suiten; `r108-snapshot` weiterhin rot, unveränderte historische Testerwartung.
- Standalone-, PWA- und www-Build erfolgreich. Generierte getrackte Dateien nicht eingecheckt.
- Chromium offline auf frischem normalem Build: Effekt-Dialog 7/7; Regeldaten/Flavour-Konsistenz dev58 19/19. Keine echte Mehrgeräte-, WebGL- oder native Persistenzabnahme; diese wurden in diesem Schritt nicht erneut versucht.
- Git fsck --full --strict, Bundle verify, Wiederherstellung von dev.70 plus kumulativem Bundle inklusive Archiv-Branch erfolgreich.
- D150-01 Gegenbeweis erneut ausgeführt: nach Ablauf des Pending-Fensters sehen Geräte weiterhin unterschiedliche generische Effekte. Keine vollständige Korrektur der Synchronisation.

## Weitere Schritte

Der alte Datenvertrag protokolliert nur spezielle Befall-Effekte im TP-Journal. Allgemeine gleichzeitige Effekt-Änderungen nach Ende des Pending-Fensters können ohne gemeinsame Historie nicht sicher aus Snapshots rekonstruiert werden. Keine naive Vereinigung, da bewusst beendete Effekte zurückkehren könnten. Eine minimal kompatible Erweiterung des bestehenden Journals oder eine autoritative Auftragsannahme muss vor Umsetzung hinsichtlich Format, Migration und Kompatibilität entschieden werden; kein erneuter A+-Umbau. Bis dahin bei konkurrierenden Effektänderungen SL-Abgleich vorsehen. Historischer Gegner-ID-Altfall und native Mehrgeräte-Abnahme offen; keine Produktfreigabe.

Keine Claude-Tokens verwendet. Die ZIP-Einzeldatei ist nur ein Testbuild: zuerst mit Testcharakteren nutzen, bestehende Charaktere exportieren.
