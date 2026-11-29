# Fablecrown dev.182 — technischer Gesamtaudit und Korrektur des Vorgehens

Stand: 28.11.2026. Branch `gpt/dev58-fix`, HEAD `1404fe09889826927e55f2a784de8ea12363db5c`. Referenz dev.150: `d0efc250bba71984bbaa50dd3e57b2ed9341b30e`; Ausgangspunkt dieses Arbeitsauftrags dev.181: `281b48d2456941a296ede341e239d140da064b1a`. **Keine Produkt- oder Releasefreigabe.**

## 1. Urteil über die bisherige Strategie

Die zentrale Architekturentscheidung (ein autoritativer SL-Writer, lokale Charakterhoheit, bestätigte Ereignisse, persistente Outbox und koordinierte Übergabe) adressiert die realen Fehler des alten dezentralen Modells. Die bisherigen Korrekturen sind deshalb nicht generell falsch. Ihre Reihenfolge und Abnahmekriterien waren jedoch unzureichend produktorientiert. Seit dev.150 gibt es 33 Commits, davon 69 geänderte/neu hinzugekommene Dateien unter `quelle/architektur` (einschliesslich Tests und Dokumentation), 7 unter `quelle/tests` und nur 4 andere Produktquelldateien: `app.js`, `chronik.js`, `rules.js`, `search.js`. Seit dev.162: 29 Architekturdateien, 7 Produkt-Testdateien, dieselben 4 Produktquelldateien. Das ist ein Diff-Befund, keine prozentuale Fortschrittsmessung.

- `quelle/build.sh` (FILES) und `quelle/build_app.py` (scripts) laden keine A+-Module. `quelle/architektur/build-aplus-lifecycle.cjs` erstellt eine separate HTML-Testoberfläche mit festem Testgegner, simuliertem Spieler und eigenen Handlern; es übernimmt Beschriftungen und IDs, nicht die produktiven Handler. Damit wurde noch keine produktive Benutzeraktion vollständig umgestellt.
- `quelle/app.js`: `hpSaveCombat`, `hpPrepareEffects`, `saveCombat`, `hpAcceptCombat`, `writeMe`, `saveMeta`, `setMyInit`, `commitChar`, `persist` sind weiterhin die alten aktiven Pfade; `atomicstore.js:atomicCommit` und `chronik.js:chrTx` bleiben separate Speicherpfade.
- `quelle/architektur/aplus-e2.cjs` atomisiert Kandidatenzustand, Chronik, Quittung und Publikationsmarker; das ist eine tragfähige Basis, aber nicht der Nachweis einer gemeinsamen Transaktion der realen App. `aplus-idb.cjs` verwendet eine getrennte DB; keine native Abnahme. `aplus-session.cjs` und `aplus-mqtt.cjs` besitzen Kandidatenlogik, aber keine vollständige produktive Authentifizierung und Anbindung. `aplus-migration.cjs` liefert `staged` und besitzt bewusst kein `activate()`; damit fehlt der Cutover, nicht bloss ein Test.
- Die 519 Fundstellen aus dev.163 sind ein syntaktisches Inventar, keine 519 Bugs und keine bestätigte Laufzeitabdeckung. Die alte Aktionsmatrix muss an den tatsächlich unterstützten Produktaktionen überprüft werden. Kein blindes Ersetzen durch Snapshot-Diffs.
- Unbegrenzte Akkumulation bestätigter Quittungen und Zustandskopien sowie explizite Record-/Wire-Kapazitäten (`aplus-e2.cjs`: 16 MiB JSON-Zeichenlimit für Records, 20 MiB UTF-8 für Snapshot) verlangen eine Laufzeit-/Grössenprüfung und ein sicheres Langzeitkonzept. Nicht als bereits gefundener Laufzeitfehler deklarieren.

## 2. Konkrete Änderung dev.182 – R108-05

Reproduktion: Ein beobachteter historischer Gegner `n1` ist aus der Liste verschwunden, besitzt aber nur einen alten effectTargets-Eintrag. Ein anderer Gegner `n2` wurde nachweisbar via retiredTargets entfernt. Die alte globale Ausnahme in `hpAcceptCombat` übersprang den Schutz gegen die Wiederverwendung von `n1`, sobald irgendeine Retirement-Buchung existierte. Beim neuen Snapshot wurde `n1` akzeptiert. Neuer Test vor Änderung: 3/4; danach 4/4. Änderung: `hpReusesTarget` lässt für eingehende Projektionen nur die konkret nachweislich endgültig entfernten IDs in die Journalbereinigung passieren. Andere zweifelhafte historische Wiederverwendungen werden weiterhin abgewiesen. Der lokale Speicherschutz bleibt unverändert streng. Reserve, neue IDs und unabhängige Neuanlage bei expliziter Retirement sind in der neuen Suite geprüft. Der neue Test wurde in den Kontrollrunner aufgenommen.

Nachbarsuiten bestanden: `r118-identity`, `aud141-structure`, `aud141-structure-network`, `max-effects`, `max-snapshot`, `r136-id-paths`, `r118-atomic`. `r108-snapshot` bleibt rot (genau ein alter Fall). Keine Änderung der bisherigen Testerwartung.

**Einordnung alter R108-05:** Die rote Erwartung (10 TP, tatsächlich 5) konstruiert direkt `hpTxProject` mit einem historischen `effectTargets`-Eintrag ohne `retiredTargets`, und verlangt die Wiederverwendung einer ID. `effectTargets` kann auch legitime Reserve-/Verbündetenwechsel bezeichnen. Seit dev.117 (`5c97972`) unterscheidet das Protokoll diese Vorgänge; seit dev.123 (`4c680ff`) werden neue IDs ohne historische Wiederverwendung erzeugt. Ohne die fehlende historische Information lässt sich dieser Altfall nicht zuverlässig rekonstruieren. Das ist keine Rechtfertigung, die Testbedingung zu lockern. Eindeutig dokumentierte Neu-Fälle bestehen; bei Altbeständen bleibt die Unsicherheit. Empfehlung: keine Migration aktiver Alt-Kämpfe und niemals Wiederverwendung einer historischen ID.

## 3. Aktuell neu ausgeführte Prüfungen

Zentraler Kontrolllauf auf HEAD dev.182 (nicht auf früherem Stand):

| Kategorie | Ergebnis | Aussagegrenze |
|---|---|---|
| A+-Kandidat | 28/28 PASS | keine Produktintegration |
| eingefrorene Baseline | 1/1 PASS, 6/6 Gegenbeispiele | Fehler dev.150 reproduziert, nicht behoben |
| Standalone/PWA | 2/2 PASS | Build, nicht Freigabe |
| ausgewählte Produktregressionen | 37/38 PASS, 1 FAIL | R108-05 Altfall; nicht alle 185 vorhandenen Produkt-Testdateien |
| native A+-Browserprüfungen | 0 PASS, 3 BLOCKED | ERR_BLOCKED_BY_ADMINISTRATOR vor Prüfbeginn |
| Git | fsck, Bundle verify, kumulative Wiederherstellung PASS | identischer HEAD, keine Aussage über die Spielfunktion |

Zusätzlich tatsächlicher Chromium-Lauf im Offline-Fixture auf frisch gebauter PWA: dev51 10/10; dev52 14/14; dev53 10/10; dev54 19/19; dev55 17/17; dev58 19/19. Insgesamt 89/89 Prüfungen in diesen sechs Suiten, mit simulierten Speicher-/Netzwerkbedingungen, keine echte Geräte-/IDB-Abnahme. Die historische Redaktion dev56 und dev57 ist versionsgebunden. Auf dem aktuellen Build zunächst 9/11 und 9/14 (falsche Vergleichsbasis); danach vorschriftsgemäss die jeweiligen historischen Commits separat gebaut und 11/11 und 14/14 bestanden. Rohprotokolle beider Versuche sind beigefügt. Der aktuelle dev58-Inhalts-/Regeldatenabgleich ist 19/19 grün; keine Aussage über einen neuen vollständigen SRD-Audit oder jedes einzelne Lore-Detail.

Aktueller Lauf der eingefrorenen Gegenbeispiel-Probes als Diagnose, NICHT als neue Abnahmesuite:
- D150-01: beide Geräte verlieren jeweils den anderen generischen Effekt (`[['e2'],['e1']]`), reproduziert auf dev.182. Dies ist der zentrale ungelöste Fehler.
- D150-02: 300/300/300/300, gültiger Snapshot, neuer Teilnehmer lädt 300 Gegner; Schutz wirksam, konfliktfreie Auflösung beider konkurrierender Aufträge nicht erreicht.
- D150-06: beide Aufladungen bleiben erhalten (Fire und Ice).
- D150-03/04/05: alte Chronik-Probes sind wegen veränderter Funktionsgrenzen/Handler nicht mehr direkt gegen neuen Code ausführbar (Syntax/Callback-Fehler); nicht als PASS oder neuer Produktfehler zählen. Neuere `aud141-chronik` und `aud141-close` Modellregressionen bestehen. Native und vollständig atomare End-to-End-Abnahme fehlt.

Der vollständige bestehende `quelle/tests/run-all.sh` wurde nicht ausgeführt; erforderliche Node-Abhängigkeiten (lokales node_modules mit Playwright/aedes/websocket-stream und Python-venv) sind hier nicht vorhanden. Python-Playwright und System-Chromium ermöglichen die oben genannten Offline-Prüfungen. Kein unabhängiges Standardbroker-/echtes Geräte-/WebGL-Audit. `git diff --check HEAD^ HEAD` sauber; über die alte Gesamtänderung meldet Git CRLF-Zeilen der bestehenden Aktionsmatrix als Whitespace; nicht umformatiert.

## 4. Abnahme nach Produktbereich

| Bereich | Beleg / verbleibender Mangel | Status |
|---|---|---|
| E0 Baseline | reproduziert | abgeschlossen |
| E1 echte Spielaktionen | alter Writer in beiden Builds, keine vollständige Produktparität, D150-01 reproduziert | kritisch offen |
| E2 Persistenz | SQLite-Kandidat getestet, IDB-Code vorhanden, native Tests blockiert, reale Held-/Tisch-/Chronik-Transaktion fehlt | kritisch offen |
| E3 Netzwerk | Kandidat für Quittungen/Retry und MQTT-Fixture, kein produktives Rollen-/Key-Onboarding und unabhängiger Broker | kritisch offen |
| E4 Übergabe | Koordinierte Übergabe im Kandidaten, kein produktives Fencing oder Wiederherstellungsnachweis | kritisch offen |
| E5 Migration | staged, Originaldaten im Kandidaten geschützt, Aktivierung/Rollback/Rückbau offen | kritisch offen |
| D150-02 Gegnerlimit | Schutz getestet, autoritative Konfliktauflösung offen | teilweise |
| D150-03/04/05 | Produktmodellregressionen grün, echte UI-/Persistenz-Abnahme offen | teilweise |
| D150-06 | Reproduktion vorher/nachher und Produktregression grün | gezielt korrigiert |
| R108-05 | Neu-Fälle und gemischter Fall abgesichert; alter mehrdeutiger Fall offen | teilweise |
| Performance | begrenzte Offline-Navigations-/Berechnungsprüfung; kein Gerätebudget/IDB-Langzeitnachweis | offen |
| UX / Artefaktwürfel | echte Endabnahme fehlt; Rendererwechsel weiterhin unverändert | offen |
| Grafik/Lore | keine neuen Assets oder Flavour-Dateien seit dev.150; Inhalts-Digest dev58 grün; keine vollständige visuelle/redaktionelle Endabnahme | offen |
| Vault | FC_VAULT_URL leer; keine neue Cloud-Infrastruktur | Vorgabe eingehalten |
| Claude / echter Spielabend / RC1 | nicht erfolgt | offen |

## 5. Korrigierter kritischer Pfad (Empfehlung; noch nicht implementiert)

**Stop weiterer isolierter Modell-Erweiterungen ohne nachgewiesenen Produktbedarf.** Kein zweiter aktiver Writer für dieselben Daten. Keine Produktionsmigration oder Änderung vorhandener Spielstände vor Freigabe. Keine weiteren Lore-/Grafikarbeiten vor technischer Freigabe gemäss Arbeitsregeln.

1. **Vertikaler echter Produktpfad (E1/E2):** Einen separaten, nicht veröffentlichten Build des vollständigen Original-UI erstellen, nicht eine nachgebaute Testseite. Für einen explizit abgegrenzten Testtisch die echten Handler von Kampfstart, Gegneranlage, TP, Initiative, Zugwechsel, generischen Effekten und Kampfabschluss auf typisierte A+-Aufträge abbilden. Den alten Writer/Transport für diesen Testtisch technisch sperren. Unimplementierte Schreibaktionen dort eindeutig blockieren (nur im internen Testbuild, keine sichtbare Produktbeschränkung ohne Freigabe). Read-Adapter aus bestätigtem Zustand. Eine Aktion muss vom tatsächlichen Button bis zum dauerhaften Commit, zur Chronik und zur aktualisierten Darstellung belegt sein; negativer Pfad ohne Ressourcenverbrauch/falsche Erfolgsmeldung. D150-01 und D150-02 mit konkurrierenden Geräten als Haupt-Exitkriterien, nicht weitere Test-Fixtures als Fortschritt deklarieren.
2. **Produktparität:** Private Helden-/Ressourcenaktionen, Treffer, Rettungswürfe, Befall, Konzentration, Inventar, Tisch-/Abenteuer-/Buchdaten an echte Bedienpfade anbinden. Jede ursprüngliche freigegebene Aktion muss in der Inventarmatrix einem getesteten semantischen Weg zugeordnet sein. Generische Effekt-/Ereignisreihenfolge muss die Zugautorität beachten. Keine stillschweigende Änderung von Regeln, IDs oder sichtbaren Abläufen. Gegenprobe: kein Aufruf der alten Writer im A+-Testtisch; vollständiger Regressionstest der nicht umgestellten Funktionen.
3. **E3/E4:** Produktive authentifizierte Sitzung, sichere Schlüssel-/Rollenverteilung, 1 SL + 3 Spieler, unabhängiger Standardbroker; Outbox bei Neustart, Verlust/Retry/Umordnung, private und gemeinsame abhängige Aktionen; manuelle SL-Übergabe ohne Rollback und ohne zwei Writer. Keine automatische Übernahme ohne nachgewiesenes Fencing.
4. **E5:** Geschlossene Altbestände, vollständiger Export, Staging, Originalhash, Daten- und UI-Parität, expliziter Cutover mit Kompatibilitätssperre, wiederholbarer Restore-/Rollback-Drill. Kein Rückbau bis die vorherigen Gates erfüllt sind. Der bestehende lokale Stand bleibt unverändert, solange dies nicht abgenommen ist.
5. **Abnahme:** Einen vollständigen Kontrolllauf auf EINEM HEAD (nicht mehrere historische Resultate vermischen) plus die gezielten nativen Browser- und Geräteszenarien. Danach verbleibende Performance-/UX-/Würfel-/Grafik- und Lore-Prüfung in zulässiger Phase, realer Spielabend, RC1. Bei nicht bestandenem Test korrigieren und erneut prüfen; nicht veröffentlichen.

**Claude-Budget:** Nicht für weitere Modellanalyse oder historische ZIP-Durchsicht verbrauchen. Erst nach durchgehend funktionierendem realem Produktpfad einen kompakten Quellstand mit ausführbaren Tests und konkreten Exitkriterien abgeben. Claude primär für native IDB, echten Broker, Mehrgeräte-End-to-End, Browser-Migration/Restore und kritische Abweichungen einsetzen. Falls das Budget für eine vollständige unabhängige Abnahme nicht reicht, verbleibende native Prüfungen lokal auf Nutzergerät ausführen. Ohne Nachweis keine Freigabe.

## 6. Reproduzierbarkeit / Grenzen

`cd quelle && node architektur/run-control.cjs /pfad/logs` (Node 22.16.0). Die aktuelle ZIP enthält Testprotokolle, Gesamtaudit und zwei Git-Bundles. Das kumulative Bundle setzt das gesicherte dev.70-HEAD `0dc4d8f5010fa273b371169e5a04be9aaa5a0fc3` voraus, der kleine Delta das exakte dev.181. Beide geprüft; kumulative Wiederherstellung mit separatem Bare-Repo ausgeführt. Keine Änderung an Spielwerten, Assets, Lore, Speicherformaten, keine Push-/Merge-/Deployment-Aktion. Der einzige neue Produktcode in diesem Auftrag ist die gezielte R108-05-Schutzkorrektur. Vollständige Produktintegration und Endabnahme sind nicht erfolgt; Audit ist systemischer, quellen- und testgestützter Überblick, keine lückenlose Zeile-für-Zeile- oder SRD-Prüfung jedes Inhalts.
