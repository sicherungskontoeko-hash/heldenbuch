# Fablecrown dev.186 – Produktfokus

HEAD `73acc81f5fb6e470123cfee08cd6b1e6ba64ea56`, Branch `gpt/dev58-fix`. Basis dev.185 `12ddc3e6dbabf69944d0f1ec4f4f354fe6bacc24`. A+ unverändert, Archivbranch auf dev.185. Keine Veröffentlichung, kein Merge, keine neuen Datenformate oder Spielwerte.

## P0-186 – falsche Erfolgsrückmeldung im Effekt-Tracker

`effSave` meldete Erfolg auch bei synchron abgewiesener lokaler Übernahme. `remResolve` ignorierte den Rückgabewert, löschte den bereits gewürfelten NSC-Rettungswurf aus dem lokalen Cache und konnte bei Grauen Folgeschaden würfeln, obwohl die Erinnerung nicht verarbeitet war. Effektdialoge wurden zudem vor der Übernahme geschlossen. Korrektur nur in `quelle/effects.js`: lokale Übernahme prüfen, Dialog erst danach schliessen und Folgeschaden/Quittierung bei Ablehnung unterlassen. Lokale Übernahme ist keine Remote-Bestätigung. Kein Ersatz des Synchronisationsprotokolls.

## Prüfungen

- Neue Modellprüfung mit Originalfunktionen: dev.185 5/11, dev.186 11/11. Keine alten Erwartungen verändert.
- Chromium mit originalen Dialogen und Offline-Fixture: 7/7 inklusive fehlgeschlagener Änderung, Beibehaltung der Eingaben und erfolgreicher Wiederholung, keine Page-Errors.
- Ausgewählte Produktregressionen: 38/39 (einschliesslich neuer Suite). `r108-snapshot` weiterhin rot: alte historische Ziel-ID erhält 5 statt erwarteter 10 TP. Alle sechs gezielten Nachbarsuiten grün.
- Acht bestehende Offline-Browsersuiten: 151/151. Native dev51: blockiert vor Testbeginn (ERR_BLOCKED_BY_ADMINISTRATOR). Keine echte Mehrgeräte-, WebGL- oder Persistenzabnahme.
- Standalone-, PWA- und www-Build erfolgreich; generierte getrackte Artefakte nicht eingecheckt. Separater HTML-Testbuild aus Quelle mit Versionskennung dev.186.
- Git fsck --full --strict, Bundle verify und Wiederherstellung der Branches von dev.70 plus kumulativem Bundle bestanden.

## Offene Freigabepunkte

- D150-01: gleichzeitige generische Effektänderungen nach Ende des Pending-Fensters bleiben divergierend (erneut reproduziert: zwei Geräte sehen jeweils nur einen Effekt). Einfaches Zusammenführen ohne Ereignisnachweis würde beendete Effekte zurückbringen. Vollständige Lösung erfordert eine gesonderte Entscheidung zur Protokollkompatibilität. Keine naive Snapshot-Vereinigung.
- R108-05: uneindeutige historische Wiederverwendung von IDs; kein geratenes Wiederherstellen.
- D150-02: Kapazitätsschutz vorhanden, konkurrierende Anlagen nicht vollständig aufgelöst.
- Native Datensicherheit, echter Mehrspielerbetrieb, Gerätewechsel und abschliessende Regel-/UX-Abnahme offen. A+ bleibt eingefroren. Keine Produktfreigabe; keine Claude-Tokens benötigt. Keine Behauptung, dass sämtliche Pendenzen abgeschlossen seien.
