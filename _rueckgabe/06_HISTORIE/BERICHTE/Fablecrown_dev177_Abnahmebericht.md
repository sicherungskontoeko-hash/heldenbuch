# Fablecrown dev.177 – Kontrollstand (keine Freigabe)

HEAD `b2e07fa3eb080ceef0494b727ad98bb03e7ade8e`, Branch `gpt/dev58-fix`, Basis dev.173 `25615ef03da032c50ba32d4ca8beb07e30489d24`.

## Produktkorrekturen
| Befund | Commit | Reproduktion und Korrektur | Prüfung |
|---|---|---|---|
| D150-06 | `9d5e956` | Parallel bearbeitete Monster-Aufladungseinträge wurden als ganzes Feld überschrieben. Zusammenführung je Fähigkeit, atomarer Eintrag je Fähigkeit. | 7/7 |
| D150-03 | `aaf8af7` | Syntaktisch gültiger, aber reservierter geerbter Objektbuchschlüssel blockierte die Chronik-Warteschlange. Validierung vor Verarbeitung, Rohdaten bleiben erhalten. | 13/13 zum Commit |
| D150-04 | `cea4324` | Ansage wurde auch bei misslungener Speicherung quittiert. Quittierung erst nach Readback des bestätigten Chronikdatensatzes; stabile Eintrags-ID pro Tisch/Spieler/Ansage. | 17/17 zum Commit |
| D150-05 | `b2e07fa` | Ein fehlgeschlagener Abschlussklick erzeugte einen Eintrag «Kampf vorbei». Erzeugung nun erst bei empfangenem, akzeptiertem Abschluss mit passender Kampf-ID. | 14/14 |

Testentscheidungen: Bei Ansagen dient das vorhandene ID-Feld als stabiler Schlüssel; der Zeitpunkt der ursprünglichen Ansage wird für deren Chronikeintrag verwendet. Keine neuen Speicherfelder oder Spielwerte. Die Zeitzuordnung und das verzögerte Quittieren sind sichtbare Korrekturen; nicht im nativen Browser abgenommen. Der Abschlussnotiz-Pfad braucht den vorherigen Kampfzustand; bei Neustart ohne diesen Zustand oder Fehler beim Chronikspeichern kann die Notiz fehlen. Kein atomarer Produktcommit von Kampf und Chronik. Die Tests verwenden VM/Transaktionsmodell bzw. kontrollierte Geräte; keine Produkt-End-to-End-Browserabnahme. Multi-Tab-/Gerätewechsel mit verschiedenen Chronikbüchern und wiederholter Meta-Publikation nicht vollständig nachgewiesen.

## Zentraler Kontrolllauf auf HEAD dev.177
- 28/28 Kandidatenskripte bestanden; 1/1 historische Reproduktion bestanden (6 Referenzfehler auf eingefrorenem dev.150, kein Nachweis aktueller Fehler).
- 33/34 ausgewählte Produktregressionen bestanden. `r108-snapshot` fehlgeschlagen: historischer Rohprojektionsfall benutzt nur `effectTargets`, keinen eindeutigen `retiredTargets`-Marker. Der vorhandene Gegenfall zur gültigen Reserveänderung besteht. Keine pauschale Entfernung oder Testlockerung vorgenommen.
- Standalone-Build und PWA-Build erfolgreich. Kein Deployment.
- Drei native Browserprüfungen blockiert (`ERR_BLOCKED_BY_ADMINISTRATOR`, Exit 77). Kein PASS; keine native Abnahme.
- Git fsck --full --strict, Bundle verify und Wiederherstellung ab dev.70 erfolgreich. Kein Push oder Merge.

## Unveränderte Freigabesperren
D150-01 (gleichzeitige Effekte) und D150-02 (konkurrierende Gegneranlage über Kapazität) sind weiterhin nicht produktseitig behoben. A+-Produktintegration E1–E5 (insb. private Charakter-/Ressourcenpfade, vollständige gemeinsame Effekt- und Schreibpfade, native IDB, unabhängiger Broker, Rollen/Schlüssel, Mehrgerätewechsel, Migration/Cutover/Rollback und Rückbau) bleibt offen. Keine Produktfreigabe. Phase-2-Lore, UX-/Grafik-/Performance-Abnahme und Artefaktwürfel-Konsistenz sind noch nicht abgeschlossen. Reale Spieltests bleiben erforderlich.

## Wiederherstellung
Das kumulative Bundle setzt dev.70 voraus, das kleine Bundle dev.173. In einer lokalen Kopie: `git bundle verify <bundle>`; `git fetch <bundle> refs/heads/gpt/dev58-fix:refs/heads/recovered-dev177`; `git fsck --full --strict`; `git rev-parse recovered-dev177` muss dem oben genannten HEAD entsprechen. Kein Merge auf main.

## Kontrollbefehl
Im wiederhergestellten Repository: `cd quelle && node architektur/run-control.cjs <LOGPFAD>` (Node 22.16; Python mit websockets und Playwright, Chromium für native Tests). Vollständige Produktregression zusätzlich `npm ci` und `npm test` in geeigneter lokaler Umgebung. Das vollständige historische Testprogramm und ein Standardbroker-Test sind nicht mit dem ausgewählten Kontrolllauf gleichzusetzen. Claude-Einmalabnahme erst nach vollständiger Produktintegration; noch keine abschliessende Übergabe.
