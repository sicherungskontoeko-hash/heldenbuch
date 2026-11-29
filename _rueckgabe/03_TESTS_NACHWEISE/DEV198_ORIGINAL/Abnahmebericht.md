# Fablecrown dev.198 – Abnahmebericht
Basis `f5e03ec1a0de46b21231859ec0181b0820843c6d` · HEAD `42d7d53a6d6e4a04197c64adbeab9db91c046e9a` · Branch `gpt/dev198-fix`.
Genau drei Fehlerkorrektur-Commits. Keine Features, kein Refactoring, keine Änderungen an bestehenden Testerwartungen, kein Merge/Push/Deployment. Geänderte Produktquellen: ausschliesslich app.js und rules.js; +71/−15 Zeilen insgesamt. Drei zusätzliche Regressionstests.

## 1. D150-01 – Commit 46eafc5
- Ursache: Gleichrevidierte fremde Snapshots wurden ausserhalb von combatPend überschrieben. Direkt geänderte Gegner-TP gingen bei der Projektion des strukturellen Journals verloren.
- Funktionen: app.js hpAcceptCombat, hpStop und hpPrepareEffects. Gemeinsame vorherige Basis bei gleicher Revision und anderem Schreiber verwenden; nach dem Merge neu speichern. Bestehende ID-Merge-Logik erhält beide Effektanlagen und nachgewiesene Entfernungen. Belegter Zugfortschritt hat Vorrang. Direkte TP-Änderungen werden als vorhandene Journal-Operationen erfasst.
- Produktdiff +25/−7; neue Testdatei +25.
- Unveränderter d150-01-repro: PASS (vorher e1/e2 einzeln; nachher beide auf beiden Geräten). dev198-sync: 5/5 PASS (inkl. 5/7 TP, Zugwechsel und Rettungswurf, eigene Bestätigung, Drittempfänger, entfernte Effekte, kein Revisionsaufschaukeln).
- Native multi: OFFEN, drei Versuche vor Prüfbeginn wegen fehlendem aedes abgebrochen. 18/18 in drei aufeinanderfolgenden realen Läufen nicht nachgewiesen. Die isolierten Snapshot-Tests ersetzen diese nicht. Beliebige lange Offline-Konflikte ohne bekannte gemeinsame Basis sind damit nicht pauschal gelöst.

## 2. R108-05 – Commit 6fc302f
- Ursache: Eine beobachtet abwesende Altidentität konnte nach Wiederverwendung wieder durch ihr altes TP-Journal projiziert werden; effectTargets bezeichnet historisch auch Reservewechsel.
- Funktionen: rules.js hpTxProject, hpWire, validateCombatDoc, mergeCombat. Bei beobachteter Abwesenheit ohne strukturelle Ereignisse eine lokale Altidentitätsmarkierung behalten; wiederverwendeter Alt-ID eine neue, kollisionsgeprüfte ID zuordnen. Marker wird nicht übertragen und aus fremden Dokumenten entfernt. Unveränderte Reserve-/Verbündeten-Identität behält TP; echte Retirement-Ereignisse sperren die alte ID weiterhin. Kein Löschen oder Umschreiben von Journal-Einträgen.
- Produktdiff +22/−4; neue Testdatei +23.
- Unveränderte r108-snapshot-Suite: PASS (vorher 5, jetzt 10 TP). r108-mixed-retirement: 4/4 PASS. dev198-target-generation: 8/8 PASS. Keine globale neue Generation im Transportformat; die Altmarkierung betrifft beobachtete lokale Abwesenheit, die bestehende Netzwerk-Sperre bleibt aktiv.

## 3. GK07-T03 / GK01 / GK07-T06 – Commit 42d7d53
- Ursache: Der Validator akzeptierte −5, 0 und null bereits; hpAcceptCombat verwarf den gesamten Alt-Snapshot wegen einer kleineren Runde. Validierte Namensänderung ohne strukturelles Ereignis wurde bei Replay überschrieben; nach bestätigtem Abschluss wurde ein gelöschter Retained-Stand ignoriert.
- Funktion: app.js hpAcceptCombat. Eng begrenzte Altprotokoll-Ausnahme bei gleicher Revision, gleichem Schreiber und nicht älterem Zeitstempel, ohne Lifecycle/Journal. Nur die SL darf einen validierten, ausschliesslich textlichen Namenseditor eines neueren Snapshots bei identischer Journalhistorie in das vorhandene Strukturjournal übernehmen. Löschung erst nach bestätigtem inaktivem Stand, nicht als Befehl zum Beenden eines laufenden Kampfes.
- Produktdiff +24/−4; neue Testdatei +26.
- Unverändertes gk-netz Teil 1 mit Offline-Chromium/Mock-Speicher: 26/27 → 27/27 PASS (−5 / 0 / null; GK01 sichtbarer Text ohne DOM-Injektion). dev198-legacy: 10/10 PASS, einschliesslich journalisierter Namensänderung auf zweitem simuliertem Gerät und Löschung nach Abschluss; unjournalisierte TP-Mischänderungen bleiben ausgeschlossen. Native GK01/GK07-T06 Brokerprüfung OFFEN.

## Abschlussprüfung
- 52/52 ausgewählte Regressionstestsuiten auf finalem HEAD (bisherige 49 inkl. nun grünem R108, plus 3 neue). Davon 9 Python/Chromium-Offline-Suiten; übrige Node-Suiten inkl. vorhandener lokaler WebSocket-Testfixture. Keine vollständige native Abnahme.
- 3/3 Builds (Artefakt/Standalone, PWA, www). SHA256 von PWA und abgeleiteter Standalone geprüft; Bildquell-Prüfsummen unverändert.
- python3 PRUEFEN.py ausgeführt (Exit 1 aufgrund offener Abnahmen): 5/5 Modell-Suiten PASS, 9 native Aufrufe OFFEN. Browsernavigation ERR_BLOCKED_BY_ADMINISTRATOR; aedes nicht installiert, npm-Offline-Installation scheiterte wegen fehlendem Cache. Keine Mock-Adapter im offiziellen Prüflauf. Separater Offline-GK-Test wie oben ausgewiesen. Die 3 multi-Aufrufe werden im neuen Runner getrennt protokolliert und nur bei 18/18 mit Exit 0 als PASS bewertet.
- Git fsck --full --strict, bundle verify und unabhängige Wiederherstellung aus dev.70 + dev.70→197 + dev.197→198: PASS. Basis-HEAD unverändert. Kein Release.

## Offene Abnahme
multi 3×18/18, gk-netz realer Brokerteil, native IndexedDB/Chronik, net, WebGL, Handy und echter Gerätewechsel: OFFEN. Keine Freigabe als vollständig abgenommen. Dieses ZIP enthält die kompakte Claude-Prüfumgebung und den inkrementellen Git-Bundle; unveränderte grosse Bildquellen liegen weiterhin im Basisrepository, die fertig gebaute App enthält sie vollständig.
