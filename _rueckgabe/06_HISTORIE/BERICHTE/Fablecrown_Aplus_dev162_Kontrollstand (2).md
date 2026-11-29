# Fablecrown A+ — Kontrollstand dev.162

HEAD: `4af98ffe5617bc5e6c732bcc76894de21bcbbfca`, Branch `gpt/dev58-fix`. Referenz: dev.150 `d0efc250bba71984bbaa50dd3e57b2ed9341b30e`. Git-Diff ausserhalb `quelle/architektur` leer, Git fsck und Bundle verify erfolgreich. Keine Veröffentlichung, kein produktiver Umbau. Dieses Paket ist ein Kandidatenstand, **keine Produktfreigabe**.

## Ausgeführte Tests

| Bereich | Ergebnis | Aussagegrenze |
|---|---|---|
| 21 JavaScript-Testskripte plus Baseline-Check | 22/22 Exit 0 | Isolierter A+-Kandidat und Original-Fehlerreproduktion |
| E2 SQLite | 17/17 | Tatsächliche DB-Transaktionen, nicht native IndexedDB |
| E3/E4 Netzwerk | 11/11 | Unabhängige SQLite-Speicher, vier TCP-Verbindungen, Test-Pins |
| E3 MQTT-Protokoll | 3/3 | Echter lokaler WebSocket-Transport mit begrenztem Testbroker |
| E5 Migration | 7/7 | Tatsächliche dev.150-Importvalidierung und SQLite, nicht Produkt-Cutover |
| Native IndexedDB | Blockiert (77) | ERR_BLOCKED_BY_ADMINISTRATOR vor erstem Prüfschritt |
| D150-01–06 Baseline | 6/6 reproduziert | Belegt weiterhin vorhandene Produktfehler, nicht deren Behebung |

Alle JavaScript-Aufrufe wurden nach der letzten Korrektur erneut ausgeführt. `TESTAUFRUFE.csv` und `logs/` enthalten die Rohresultate. Ausführung in `quelle/architektur`: `for f in *test.cjs baseline-check.cjs; do node "$f"; done` (Node 22.16, Python websockets für MQTT-Fixture). Native Abnahme separat: `python aplus-idb-native.test.py` (Playwright, Chromium, erlaubte lokale HTTP-Navigation erforderlich).

## E3

Implementiert im Kandidaten: signierte, verschlüsselte, segmentierte Aufträge und Snapshots; dauerhafte Spieler-Outbox; bestätigte Zustände; Retry, Duplikate, verlorene Quittungen, Umordnung; Quarantäne beschädigter allgemeiner Outbox-Einträge. Fehler bei Veröffentlichung nach Commit wird nicht als abgelehnte Spielaktion behandelt. Netzwerkregression mit drei Spielern und einer SL; MQTT-QoS-1-Test mit verlorenem PUBACK und retained Snapshots. Keine unabhängige Mosquitto/aedes-Abnahme, kein produktiver MQTT-Ersatz, kein produktives Schlüssel-/Rollen-Onboarding. Private Outbox-Fehlerisolierung und Reihenfolge abhängiger privater/gemeinsamer Aufträge noch offen. 

## E4

Manuelle bestätigte Übergabe: dauerhafte Sperre des alten Writers vor Veröffentlichung des signierten Übergabezertifikats; neue SL prüft Zertifikat, übernimmt mit neuer Epoch und publiziert; verpasste unmittelbare Übergabe kann nachträglich nachgewiesen werden. Alte Aufträge werden nicht ungeprüft erzwungen. Explizite Ressourcenrückgabe bleibt erhalten. Kein automatisches Failover. Mehrere verpasste aufeinanderfolgende Transfers, Verlust der SL-Daten, Wiederherstellung alter schreibfähiger Backups und persistente Schlüssel-/Pin-Provisionierung nicht abgenommen. Keine Garantie globaler Sperre bei nicht koordiniertem alten Writer.

## E5

Migrationskandidat: alte geschlossene Exporte mit echter Importvalidierung prüfen, Originaldaten exakt und hashgesichert speichern, normalisierte Helden und private Zusatzdaten getrennt übernehmen, atomare Anlage des neuen Raums nur durch SL. Kein Überschreiben bestehender Datensätze; beschädigte oder unbestätigte Altstände ablehnen. Crash mitten in der Migration sowie idempotente Wiederholung getestet. Daten sind `staged`, nicht aktiv. Alte Chroniken/Abenteuer/Zusatzdaten werden bewahrt, sind aber noch nicht vollständig über neue produktive Adapter erschlossen. Kein automatischer Rollback per Flag, keine Löschung der produktiven Altlogik.

## Freigabegates (verbindlich)

- E0: Referenzfehler reproduziert, abgeschlossen.
- E1: Kandidatenregression bestanden; vollständige Produktparität aller Schreibpfade und UI-/Charakteradapter nicht abgeschlossen.
- E2: SQLite-Nachweis bestanden; native IndexedDB und Produktintegration nicht abgeschlossen.
- E3: isolierter Netzwerk-/MQTT-Kandidat getestet; Integration, unabhängiger Broker, Authentifizierungs-/Key-Provisionierung, privater Outbox-Recovery und Geräteabnahme offen.
- E4: Kandidat für koordinierte unmittelbare Übergabe getestet; Mehrfachübergabe und sichere Wiederherstellung/Backup-Fencing offen.
- E5: Migrationsvorbereitung getestet; echter Cutover, Kompatibilitätssperre in Produkt, vollständige Datenadapter, Datenrollback, Rückbau und Gesamtabnahme offen. Rückbau erst nach bestandenen vorangehenden Produktgates.

## Nächster notwendiger Integrationsnachweis

Nicht weitere abstrakte Kernmodelle als Produktfortschritt zählen. Zuerst vollständige Abbildung der tatsächlichen Anwendungsschreibpfade (siehe Aktionsmatrix), A+ in einem isolierten Produktbuild integrieren und ohne Alt-Writer ausführen; Native-IDB-Tests in einer Umgebung mit erlaubter lokaler Navigation durchführen. Danach vollständiger Standardbroker-Test und Gerätewechsel, Migrations-/Rollback-Drill, alte Pfade entfernen und vollständige Regression auf einem HEAD. Aktive Kämpfe nicht ungeprüft migrieren. Bekannte sechs dev.150-Befunde bleiben bis zur Produktintegration offen.
