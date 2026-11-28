# dev.164 – E1/E2 erster isolierter UI-Schreibpfad: Gegner-TP

Basis dev.163 `16ce70e`. D150-01–06 bleiben im unveränderten Standardprodukt reproduzierbar. Dieser Schritt ist kein Fix dieser Befunde und keine Produktfreigabe.

Der tatsächliche Einzel-TP-Handler `extra.js: npcHp` schreibt bisher über `hpSaveCombat` und `saveCombat`, mit optimistischen Folgeaktionen. Der isolierte Build entnimmt die Original-Eingabeprüfung und `npcBits` aus den echten Quellen und ersetzt ausschliesslich den Mutationsteil beim Build durch einen semantischen `npc_hp`-Auftrag. Eingabe: angezeigter Raum/Kampf, Epoch, Basis-Sequenz, Ziel-ID, Schadens-/Heilungsart und Betrag; kein Snapshot-Diff. Nur bestätigte E2-Transaktion wird projiziert. Keine alte App-Bootlogik, kein altes TP-Journal, keine alten Transport- oder Speicherpfade im Testbuild. Eigene native Testdatenbank `fablecrown-aplus-npc-test-only-v1`, kein Import echter Daten, keine Netzwerkverbindung. Der normale Build und alle bestehenden Produktdateien bleiben unverändert.

## Ausführung

- `node quelle/architektur/build-aplus-npc.cjs /tmp/aplus-npc-test.html`
- `node quelle/architektur/aplus-ui-npc.test.cjs`: 9/9 (generiertes Browserskript in Node VM, kontrolliertes DOM, echte SQLite-Transaktionen). Schaden, Heilung, Eingabe-/Kontextschutz, Commitfehler, Doppelklick während Commit, TP-Grenzen, Datenbank-Neustart, verzögerte Quittung. Kein nativer Browsernachweis.
- `cd quelle/architektur; for f in *test.cjs baseline-check.cjs; do node "$f"; done`: 23/23 Skripte Exit 0 inkl. neuer Suite. Baseline meldet 6/6 weiterhin vorhandene Altfehler.
- `python quelle/architektur/aplus-ui-npc-native.test.py`: Exit 77, ERR_BLOCKED_BY_ADMINISTRATOR vor erster DOM-/IDB-Prüfung.

## Grenzen / nächste Schritte

Nur direkte einzelne TP-Änderungen eines gewöhnlichen Testgegners durch die SL, ohne aktive Initiative, Effekte, Begleiter oder echte Helden. Kein Nachweis für Produktparität, Gruppenaktionen, Chronik/Todeseffekte, Befall, Rollenprovisionierung, Mehrgeräte-Sync, Migration oder Produkt-Cutover. Der Adapter ist bewusst auf einen isolierten Testkampf beschränkt; die vorläufige Prüfung ausserhalb der Commit-Transaktion ist kein allgemeiner Produkt-Sicherheitsvertrag. Nächster Schritt: atomare Kopplung des echten Kampflebenszyklus/Chronik, aktive Initiative und semantische Folgeaktionen integrieren, dann native Abnahme. Keine zwei Writer auf demselben produktiven Raum zulassen. Keine neuen Funktionen oder produktive Datenformatänderungen.
