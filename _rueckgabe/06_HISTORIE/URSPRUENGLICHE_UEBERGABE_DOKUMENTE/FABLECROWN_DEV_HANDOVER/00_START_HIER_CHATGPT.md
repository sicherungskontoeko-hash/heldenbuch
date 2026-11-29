# Fablecrown – Entwicklerübergabe (Claude → ChatGPT)

Stand: 26.11.2026. Zuletzt veröffentlicht: **Fablecrown 1.9.68** (Branch `main` @ `32c2e30`).
Dieses Paket enthält den **neueren Arbeitsstand** im Branch `audit-68` @ `9b4fdb6`: noch nicht veröffentlicht, teilweise ungetestet. Siehe 02 und 09.

## Inhalt
| Ordner/Datei | Inhalt |
|---|---|
| `projekt/` | Vollständiges Repository (Branch `audit-68`, alle Assets, Schriften, Icons, Tests, CI, Electron, Android) |
| `git/fablecrown.bundle` | Vollständige Git-Historie aller Branches; `git clone fablecrown.bundle fablecrown` |
| `app_build/` | Aus diesem Stand gebaut: Einzeldatei-HTML und PWA-Ordner `www/` (WIP, nicht veröffentlicht) |
| `audits/` | Die drei Prüfberichte 1.9.68 (technisch, Text, Master), unverändert |
| `testergebnisse/` | Gesamtlauf (alle Suiten bestanden, Stand vor den Audit-Änderungen) und abgebrochener Teillauf |
| `01`–`14`, `CHANGELOG.md`, `VERSION.json`, `MANIFEST.sha256` | Übergabedokumente |

## In 5 Minuten lauffähig
```bash
git clone git/fablecrown.bundle fablecrown && cd fablecrown && git checkout audit-68   # oder: cd projekt
cd quelle && bash build.sh            # erzeugt quelle/index.html (Einzeldatei, im Browser öffnen)
python3 build_app.py                  # erzeugt quelle/app/www (PWA/Android/Electron-Inhalt)
```
Tests: siehe `05_BUILD_UND_ENTWICKLUNGSANLEITUNG.md`.

## Goldene Regeln (verbindlich, vom Auftraggeber)
1. Gespielt wird am Tisch: Stabilität, Datensicherheit, Leistung und Bedienbarkeit vor neuen Funktionen. Kein Feature Creep.
2. Nichts veröffentlichen, nicht auf `main` mergen, kein Deployment ohne ausdrückliche Freigabe des Auftraggebers. Ein Push auf `main` löst über CI automatisch ein öffentliches Release aus.
3. Keine Cloud-Infrastruktur, keine Konten, keine Kosten ohne gesonderte Freigabe (Vault V3 ist **blockiert**).
4. Technische Kennungen nie umbenennen (Speicherschlüssel `heldenbuch*`/`hb_*`, appId `ch.heldenbuch.app`, MQTT-Präfix, Salz, SW-Cache `heldenbuch-`, MCP-Name). Sonst gehen Spielstände und Räume verloren.
5. Schweizer Rechtschreibung (ss, nie ß), kein «&» in Fliesstext/Marke, Anrede «du».
6. Private D&D-Beyond-PDFs oder andere private Daten nie ins Repository.
7. Jede Änderung mit Test; Tests in `quelle/tests/run-all.sh` eintragen. Fehler offen benennen, nichts als geprüft ausgeben, was nicht geprüft ist.
