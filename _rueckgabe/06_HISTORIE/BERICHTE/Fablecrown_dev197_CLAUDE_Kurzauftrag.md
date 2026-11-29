# Fablecrown dev.197 – Claude: EIN letzter Kurztest
HEAD: `f5e03ec1a0de46b21231859ec0181b0820843c6d`.
Ziel: stabile, schnelle D&D-2024-Spielhilfe am echten Tisch. Normale App, A+ archiviert. **Nur prüfen, nichts ändern.** Kein Refactoring, keine Features, keine Veröffentlichung.

## Direkt ausführen (ZIP entpacken)
- Node >=22.13, Python 3. Falls Playwright/Broker fehlen: `cd quelle && npm ci --ignore-scripts && npx playwright install chromium && cd ..`.
- `python3 PRUEFEN.py` (erzeugt die hashgeprüfte Standalone-Datei und führt die Tests priorisiert aus). Keine weiteren Testpakete suchen. Kein Neubuild nötig.
- Nur die kurze Ausgabe lesen; bei Fehlern gezielt die zugehörige Logdatei unter `ERGEBNISSE/`. HTML/Base64/Bilder niemals vollständig in den Modellkontext laden. Keine Mock-Adapter als Ersatz für native Prüfungen.

## Prioritäten
1. Native IndexedDB: konkurrierende Schreibvorgänge, Reload, Migration, Chronik.
2. Original-App: SL + zwei Spieler am lokalen MQTT-Broker, Wiederverbindung, Datenvalidierung; zusätzlich gleichzeitiges Hinzufügen/Entfernen generischer Effekte und verspätete Snapshots, wenn Budget reicht.
3. Echte WebGL-Würfel und gedrosselte mobile Performance. Kein Hardware-Benchmark.
4. Zwei bekannte Fehler: R108-05 (alte Gegner-ID: 10 TP erwartet, 5 tatsächlich); D150-01 (generische Effekte gehen bei konkurrierenden Snapshots verloren). Die mitgelieferten Repros sind Modelltests, keine native Endabnahme. Nicht durch geänderte Testerwartungen oder blindes Zusammenführen „lösen“.

## Vorbefunde (nicht wiederholen)
48/49 ausgewählte Regressionen, 24/24 Layout-Stichproben, 19/19 Regel-/Lore-Konsistenz, 3/3 Builds. Native HTTP-Navigation zuvor administrativ blockiert. Kein Release-Kandidat freigegeben. Vollständiger manueller Bild-/Textcheck und realer Spielabend fehlen.

## Antwort maximal 200 Wörter
HEAD; je Suite PASS/FAIL/BLOCKIERT (nicht ausgeführt = OFFEN); je kritischem Fehler: Repro, Soll/Ist, Datei/Funktion soweit belegt, kleinste sinnvolle Korrektur. Urteil: Spieltest vertretbar / nicht vertretbar / nicht beurteilbar. Keine grünen Einzeltests auflisten. Keine Tests erfinden. Bei Tokenknappheit zuerst 1 und 2, Rest offen lassen. Keine Codeänderungen.
