# Testergebnisse (Ausgangsbasis)

Umgebung: Linux (Cloud-Container), Node 22, Python 3, Playwright Chromium, seriell via `quelle/tests/run-all.sh`.

| Lauf | Stand | Ergebnis | Datei |
|---|---|---|---|
| Gesamtlauf | Branch `vault-v2` (= Inhalt `main` 1.9.68 ohne Workflow-Fix) | **110/110 Suiten bestanden** | `testergebnisse/gesamtlauf_vault-v2_alle_bestanden.log` |
| Teillauf | `audit-68` nach Technischem Audit, vor Master-Änderungen | 75 Suiten ausgeführt, 74 bestanden, 1 fehlgeschlagen (`gk-zug.test.js` GK06-T12, Zeitproblem; Test danach angepasst, nicht erneut ausgeführt); Rest nicht ausgeführt (Abbruch aus Kontingentgründen) | `testergebnisse/teillauf_audit-68_abgebrochen.log` |
| Einzeln | `audit-68` | `audit68.test.js` 8/8, `vault.test.js` 42/42 (vor Master-Änderungen) | – |
| Syntax/Build | `audit-68` @ 9b4fdb6 | `node --check` aller `quelle/*.js` ohne Fehler; `build.sh` SYNTAX_OK; `build_app.py` gebaut | – |
| CI Browser | `gk-korrekturen` | Firefox ✔, WebKit macOS ✔, WebKit Linux ✘ (gk-zug Zeitproblem) | GitHub Actions |

**Nicht ausgeführt nach den Master-Änderungen:** alle Suiten. Erwartung: einzelne Tests zu Klassenoptionen, Zugleiste, Treffern, Heilung, Effekten können angepasst werden müssen.
