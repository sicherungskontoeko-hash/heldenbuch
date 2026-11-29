# Build- und Entwicklungsanleitung

## Voraussetzungen (getestet in isolierter Linux-Umgebung)
- Node.js ≥ 20 (verwendet: 22.x), Python ≥ 3.10, Bash, Git.
- Für Browsertests: `npm i playwright` und `npx playwright install chromium` (Firefox/WebKit optional, CI `browser.yml`).
- Für Icons: Python Pillow (`quelle/marke/icons.py`).
- Plattform-Builds nur in CI (GitHub Actions): Electron (`electron-builder`, Windows/macOS/Linux), Android (Capacitor, JDK 17, Gradle). Lokal möglich, aber nicht nötig.

## 1–4 Einrichten und starten
```bash
git clone FABLECROWN_DEV_HANDOVER/git/fablecrown.bundle fablecrown && cd fablecrown
git checkout audit-68          # Arbeitsstand; main = veröffentlicht
cd quelle && bash build.sh     # → quelle/index.html, Syntaxprüfung inklusive (SYNTAX_OK)
xdg-open index.html            # oder im Browser öffnen; besser über HTTP:
python3 -m http.server 8000    # → http://127.0.0.1:8000/index.html
```
Hinweis GK-N04: Chromium verliert in Testumgebungen über `file://` gelegentlich localStorage beim Neuladen; Browsertests deshalb über lokalen HTTP-Server.

## 5 Quellcode bearbeiten
Nur Dateien in `quelle/` (nicht `index.html`, nicht `app/www`, nicht Wurzel-`www/`). Danach `bash build.sh`.

## 6 Tests
```bash
cd quelle
export NODE_PATH="$(npm root -g)"          # bzw. Ort von playwright
bash tests/run-all.sh                     # alle Suiten seriell, 45–90 min; Ergebnis am Ende «Gesamtergebnis: …»
node tests/<name>.test.js                 # einzelne Suite (meist mit index.html)
```
Tests **seriell** ausführen (gemeinsame Ports/Ressourcen). Neue Suite in `run-all.sh` mit `run "Beschreibung (datei.test.js)" node tests/datei.test.js` eintragen.

## 7–8 Vollständiger Build / auslieferbare Version
```bash
cd quelle && bash build.sh && python3 build_app.py     # → quelle/app/www
```
Auslieferung erfolgt **nur über CI**: Push/Merge auf `main` → `build.yml` baut Web-App (GitHub Pages), Windows/Linux/macOS (Electron), Android-APK und erstellt ein GitHub-Release «Fablecrown X.Y.<Run-Nummer>». **Nur mit Freigabe des Auftraggebers.**

## 9 Versionsnummer
Major.Minor in `package.json`/`quelle/package.json` (`1.9`), Patch = CI-Run-Nummer (z. B. 1.9.68). `version.json` wird in `build_app.py`/CI erzeugt.

## 10 Neue Entwicklerversion verpacken
```bash
git bundle create fablecrown.bundle --all
git archive HEAD -o fablecrown_src.zip
```
plus Änderungsprotokoll (siehe 14).

## 11 Neues unabhängiges Prüfpaket
Quellcode ohne private Daten (`git archive`), `PRUEFAUFTRAG.md` mit Stand, Änderungen, Prüfschwerpunkten, bekannten offenen Punkten und gewünschtem Befundformat (Vorlage: Prüfpaket 1.9.68).
