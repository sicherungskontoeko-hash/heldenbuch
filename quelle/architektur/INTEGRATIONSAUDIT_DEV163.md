# dev.163 – E1–E5 Integrationsaudit, keine Produktfreigabe

Basis: dev.162 `4af98ffe5617bc5e6c732bcc76894de21bcbbfca`. Branch `gpt/dev58-fix`. Produktdateien unverändert. Keine Datenformat-, Regel-, Inhalts- oder UI-Änderungen.

## Reproduzierbarer Bestand

`node quelle/architektur/audit-writers.cjs --check` (Node 22.16.0, TypeScript 5.8.3 im Suchpfad; kein neues Produktdependency). Der Scanner analysiert 64 JS-Quelldateien im Verzeichnis `quelle`, inkl. Dateien ausserhalb des Standalone-Builds. 519 Treffer: 84 Kampf-, 182 Helden-, 49 Tisch-, 52 Buch-Aufrufe, 87 Speicher-Kandidaten, 10 direkte Transport-Aufrufe, 55 Zustandszuweisungen. Das sind syntaktische Fundstellen, keine unabhängigen Transaktionen und keine Fehleranzahl. Nicht erfasst sind insbesondere dynamische Aliase, indirekte Callback-Aufrufe, andere persistente APIs und Skripte ausserhalb dieser 64 Dateien; kein Vollständigkeitsnachweis aller Writer. In der ursprünglichen Matrix sind 62 von 66 unterschiedlichen Datei-/Zeilen-/Aufrufkombinationen direkte Aufrufe; die übrigen vier sind Funktionsdefinitionen (saveCombat, hpSaveCombat, hpPrepareEffects, effSave). 22 zusätzliche unterschiedliche Kampf-Fundstellen fallen auf Hilfswege für Journal, Lebenszyklus, Abschluss und Reihenfolge. Die CSV liefert Spalte und umgebenden benannten Scope (anonyme Handler können als top-level erscheinen).

## Integrationsgrenzen (manuell am Quellcode überprüft)

| Altpfad | Zielvertrag / nächster Nachweis |
|---|---|
| `app.js` hpSaveCombat 2136, hpWriteOp 2132, hpPrepareEffects 2316, saveCombat 2335 | Semantischer A+-Auftrag statt Snapshot-Diff. Ein Commit; kein HP-Journal oder alter combatRef-Write im A+-Build. Positive UI-Quittung erst nach dauerhaftem Commit. |
| `app.js` hpAcceptCombat 2290–2307, subCombat 2310 ff. | Eingehende bestätigte A+-Projektion, keine erneute Veröffentlichung aus alter mergeCombat-Logik. |
| `app.js` hpLifePersist 2169, hpEndStore 2183, hpRetryEnd 2190 | Abschluss, Wiederholbarkeit und Writer-Fencing im selben Autoritätsvertrag; kein Rückfall auf alten Lebenszyklus. |
| `app.js` persist 193, commitChar 2564, atomicstore.js atomicCommit 65 | Private Ressourcen-/HP-Änderung und ausgehender Auftrag atomar koppeln. Reine private Bearbeitung, Import, Hausregeln und Charakterwechsel separat klassifizieren; nicht pauschal als gemeinsame Kampfaktion senden. Alte Charakterablage und neues Heldendokument nicht gleichzeitig autoritativ beschreiben. |
| `app.js` writeMe 1816, saveMeta 1993, setMyInit 2368 | Teilnehmerprojektion, Initiative und Tischmetadaten trennen; SL-Autorität und private Daten schützen. Kein optimistischer Retained-Snapshot als Quittung. |
| `chronik.js` chrTx/chrSaveDb/chrAdd, ansMark | Geteilte bestätigte Kampfchronik und lokale freie Notizen differenzieren. Gesehene Ansagen nicht vor bestätigter Chronikbuchung markieren. Beschädigte Alt-Outbox-Einträge erhalten, aber nicht unkontrolliert ausführen. |
| `adventure.js` advSave/advSetSt, `kbuch.js` kbSaveDb/kbSave | Szenen-, Abenteuer- und Buchänderungen getrennt von Kampfprojektion erfassen. Originaldaten erhalten und Adapter-Leseparität prüfen. |

## Reihenfolge der nächsten produktbezogenen Abnahme

1. Für jede relevante Fundstelle Klassifikation in lokales Lesen/Schreiben, semantische gemeinsame Aktion, bestätigte Projektion oder administrative Aktion abschliessen. Regeln/Ressourcen aus der tatsächlichen Aufrufstelle binden; keine automatische Patch-Übersetzung.
2. Separaten Produktbuild mit genau einem Writer vorbereiten. A+-CommonJS-Module sind nicht im bestehenden `build.sh` enthalten. Explizite Modulauflösung für Browser prüfen, alte Netzwerk-/Commitpfade für den isolierten Build sperren. Kein Produktions-Cutover.
3. Tatsächliche UI-Aktionen für Kampfstart/Ende, Gegner-TP, Initiative, Ressourcen und Chronik an den Commit koppeln und gegen die bestehenden sechs Baseline-Gegenbeispiele prüfen. Fehler müssen im echten App-Pfad verschwinden, nicht bloss im Kernmodell.
4. Native IndexedDB mit mehreren Tabs, unabhängigen Broker und Gerätewechsel in freigegebener Umgebung testen. Erst danach Migration/Rollback und Rückbau. Datenformat-/sichtbare Ablaufänderungen nur mit erforderlicher PO-Freigabe gemäss Arbeitsregeln.

## Ausgeführt

- A+ 21 JS-Testskripte plus Baseline: 22/22 Exit 0. Baseline reproduziert 6/6 Altfehler am unveränderten Produktquellcode, nicht deren Behebung.
- Standalone-Build `bash quelle/build.sh`: SYNTAX_OK, 12'644'138 Bytes. A+ nicht im Build, daher kein Integrationsnachweis.
- Sieben bestehende gezielte JS-Regressionen (ID-Pfade, Struktur, Chronik, Kampfabschluss, Spielerdokument, Speicher-Recovery und Warteschlange): 7/7 Exit 0.
- Inventar generiert und deterministisch verglichen: Exit 0; Matrixabgleich oben.
- Native IDB: Exit 77, `ERR_BLOCKED_BY_ADMINISTRATOR` vor erstem Testschritt. Kein SKIP als bestanden gezählt. Unabhängiger Standardbroker hier nicht ausgeführt (aedes / websocket-stream / mosquitto nicht lokal vorhanden).
- Kein kompletter Produkttest; E1–E5 Produktgates bleiben offen. Kein neuer funktionaler Fix in diesem Commit.
