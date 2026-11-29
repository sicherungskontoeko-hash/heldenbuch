# Fablecrown dev.184 – Originalbogen, manuelle Initiative und private Ressourcen

HEAD: 1437966c604b71cd999cccee448b064593fe00a0, Branch gpt/dev58-fix. Basis: dev.183 df3bbbaddb507dd9dc6ff539491558017558085e.

## Ergebnis
Original-UI-Testbuild aus dem normalen App-Build mit separat aktivierbarem Beispielhelden. Originale manuelle Zauberplatz-, Klassenressourcen- und Poolregeln werden auf einer privaten Kopie ausgeführt; E2 und Hero.observe speichern Helden und Ressourcenledger gemeinsam mit Versionsprüfung. Initiative/Abwesenheit und Zugwechsel über den vorhandenen Kampfadapter. Keine echte zweite Teilnehmeridentität: die lokale SL spielt im Test mit. Der alte automatische Zugreset/Commit wurde im Testbuild gesperrt, nachdem er beim ersten UI-Test einen verbotenen alten Writer aufgerufen hatte. Vollständiger privater Zugreset und Aktionsökonomie bleiben offen; keine unvollständige Regelimplementierung als Ersatz. Pool-/Initiativlog im alten Verlauf bleibt gesperrt. Paktplatz und Stepper sind eingebunden, jedoch noch nicht eigenständig in der Original-UI geprüft. Keine Änderungen am normalen App-Build, keine neuen Spielregeln oder Datenformate. Keine Veröffentlichung.

## Nachweise auf dev.184 (einzeln ausgeführte Testgruppen)

- 19/19 Originalbogen-/Teilnehmerprüfungen mit flüchtigem Testbackend in Chromium.
- 16/16 bestehende Original-Kampf-UI-Prüfungen mit flüchtigem Testbackend in Chromium.
- 28/28 A+-Kandidatensuiten und 1/1 historische Baseline-Reproduktion; letztere kein Fehlerbehebungsnachweis.
- 37/38 ausgewählte Produktregressionen; R108-05 in r108-snapshot weiterhin rot (erwartet 10 TP, erhalten 5 TP).
- Standalone- und PWA-Build erfolgreich.
- 5 native Tests blockiert vor Prüfbeginn (Exit 77, ERR_BLOCKED_BY_ADMINISTRATOR), kein nativer IDB-, Reload- oder Mehrtab-CAS-Nachweis.
- Git fsck, Bundle verify und Wiederherstellung aus dev.70 mit kumulativem Bundle erfolgreich; identischer HEAD.

Die Gruppen wurden getrennt ausgeführt, nicht als durchgehender Kontrollrunner-Lauf. Rohprotokolle liegen bei. Die beiden normalen Produktbuilds sind weiterhin Altarchitektur.

## Nächster kritischer Pfad
Privater Zugreset (startOfTurn enthält regelrelevante Nebenwirkungen) und tatsächliche Fähigkeiten/Zauberaktionen als private Transaktion mit Outbox; erst danach authentifizierter Mehrspielertransport, Konfliktauflösung, Migration/Rollback und native Endabnahme. Keine Freigabe. Keine Claude-Tokens verbraucht.
