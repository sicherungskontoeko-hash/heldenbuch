# Fablecrown dev.181 – Zwischenabnahme (keine Releasefreigabe)

Branch `gpt/dev58-fix`, HEAD `281b48d2456941a296ede341e239d140da064b1a`; Basis dev.179 `75e6d1de3d5399910a3b27d7b31a29f8e4f2a6bf`.

## Änderungen
- dev.180 (`bebf2fc`): Effekt- und Erinnerungslimit vor Speicherung, Projektion und Transport absichern. Das bestehende Eingabe-/Empfangslimit 300 wird nicht geändert. Vor Korrektur 2/7, nach Korrektur 7/7; acht benachbarte Suites Exit 0. Bei Überlauf wird kein ungültiger neuer Kampfstand angenommen; journalisierte Konflikte werden beim Snapshot-Abgleich gesichert. Nicht journalisierte generische Effektkonflikte bleiben offen; keine Garantie der Konvergenz oder dauerhaften Sicherung dieser Aufträge.
- dev.181 (`281b48d`): Kontrollrunner erzeugt PWA vor Service-Worker-Test. Kein weiterer Produktcode geändert. PWA-Build und SW-Test (9/9) nachgeholt; Runner-Syntax geprüft. Kein erneuter kompletter Lauf auf dev.181.

## Testergebnisse (dev.180)
- 28/28 Kandidatenskripte, 1/1 eingefrorene Baseline-Reproduktion, Standalone-Build PASS.
- Zentraler Produktlauf 35/37 PASS, 2 FAIL: R108-05 weiterhin rot; SW-Test zunächst fehlendes generiertes Artefakt, nach PWA-Build separat 9/9 PASS. Damit 36/37 bei Berücksichtigung des separat nachgeholten SW-Tests, nicht als einheitlicher Gesamtlauf auszugeben.
- 3 native Browserprüfungen BLOCKED (ERR_BLOCKED_BY_ADMINISTRATOR). Keine unabhängige Produkt-/Geräteabnahme.
- Git fsck --full --strict, beide Bundle-Verifikationen und Wiederherstellung aus dev.70 auf identischem HEAD PASS.

## Offen
D150-01 generische gleichzeitige Effekte (fehlende dauerhafte Ereignisse; keine Änderung der alten Protokollsemantik ohne Kompatibilitätskonzept), D150-02 autoritative Konfliktauflösung, R108-05 mehrdeutige historische Ziel-ID ohne Retirement. Vollständige A+-Produktintegration E1–E5, native IndexedDB, Geräte-/Broker-/Migration-/Rollback-Abnahme. Performance, UX, Artefaktwürfel, Grafik und Lore sowie RC1 bleiben offen. Keine Spielwerte oder Datenformate geändert; kein Merge, Push, Deployment oder Release. Claude nicht einsetzen, bevor die Produktintegration tragfähig ist.

## Wiederherstellung
Vorhandenes dev.70-Bundle als Basis importieren, kumulatives Bundle fetch-en. Alternativ Delta ab exakt dev.179. Der zentrale Kontrolllauf: `cd quelle && node architektur/run-control.cjs /pfad/zu/logs`.
