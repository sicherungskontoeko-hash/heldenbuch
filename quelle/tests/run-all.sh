#!/usr/bin/env bash
# Vollständige serielle Regression; npm ci installiert die Node-/Python-Testabhängigkeiten und Chromium.
set -o pipefail
cd "$(dirname "$0")/.." || exit 1
export HB_VERSION="${HB_VERSION:-1.9.68-dev.58}"
unset FC_OFFLINE FC_TEST_HTML FC_SCREENSHOTS FC_BASELINE_OUTPUT
PYTEST="$PWD/node_modules/.fc-python/bin/python"
[ -x "$PYTEST" ] || { echo "Python-Testumgebung fehlt: npm ci in quelle/ ausführen."; exit 1; }
node -e 'require("playwright");require("aedes");require("websocket-stream");require("node:sqlite")' || exit 1
# Builds ohne Symlinks. Root-Build ebenfalls aktualisieren, damit Desktop-Tests nicht die alte www-Fassung testen.
bash build.sh || exit 1
python3 build_app.py || exit 1
bash build_www.sh || exit 1
TMP_RUN=$(mktemp -d) || exit 1
trap 'rm -rf "$TMP_RUN"' EXIT
export FC_MATRIX_OUT="$TMP_RUN/dev51-matrix.json" FC_DEV54_MATRIX="$TMP_RUN/dev54-matrix.json"
mkdir -p tests/run-logs
OUT=tests/RESULTS.md
REV=$(sha256sum index.html | cut -c1-16)
{
  echo "# Testprotokoll"
  echo ""
  echo "- Zeitpunkt: $(date -Iseconds)"
  echo "- Revision (SHA-256 von index.html, gekürzt): $REV"
  echo "- Node: $(node --version) · Playwright: $(node -p "require('playwright/package.json').version" 2>/dev/null)"
  echo "- Browser: $(node -e "require('playwright').chromium.launch().then(async b=>{console.log('Chromium '+b.version());await b.close()})" 2>/dev/null)"
  echo "- System: $(uname -sr)"
  echo ""
  echo "| Suite | Exit-Code | Ergebnis |"
  echo "|---|---|---|"
} > $OUT
fail=0
seqno=0
run() {
  local name=$1; shift
  local rc log last
  seqno=$((seqno+1)); log="tests/run-logs/$(printf '%03d' "$seqno").log"
  echo "== $name"
  if command -v timeout >/dev/null; then
    timeout --kill-after=10s "${FC_SUITE_TIMEOUT:-20m}" "$@" 2>&1 | tee "$log"
  else
    "$@" 2>&1 | tee "$log"
  fi
  rc=${PIPESTATUS[0]}
  last=$(grep -E 'bestanden|Prüfungen|checked|ran [0-9]|✔|✘' "$log" | tail -2 | tr '\n' ' ' | tr '|' '/')
  [ "$rc" = 0 ] || fail=1
  echo "| $name | $rc | ${last:-siehe Konsole} ($log) |" >> "$OUT"
  echo "== $name (Exit $rc)"
}
# Nur redaktionelle, versionsgebundene Sollwert-Suiten: ihre ursprünglichen Commits frisch bauen.
run_history() {
  local version=$1 ref=$2 dir="$TMP_RUN/dev$1"
  mkdir -p "$dir"
  if git -C .. archive "$ref" quelle www/icons | tar -x -C "$dir" &&
     mkdir -p "$dir/quelle/app" &&
     cp -r "$dir/quelle/fonts" "$dir/quelle/app/fonts" &&
     cp -r "$dir/www/icons" "$dir/quelle/app/assets" &&
     (cd "$dir/quelle" && HB_VERSION="1.9.68-dev.$version" python3 build_app.py); then
    run "ChatGPT dev.$version: historische Redaktion (nicht live geprüft)" "$PYTEST" "tests/dev$version.test.py" "$dir/quelle/app/Heldenbuch.html"
  else
    run "ChatGPT dev.$version: historischer Build fehlgeschlagen" false
  fi
}

run "ChatGPT Übernahme: Master-Audit Regressionen (takeover.test.js)" node tests/takeover.test.js
run "ChatGPT dev.2: Zielbindung und Content-Regeln (dev2.test.js)" node tests/dev2.test.js
run "ChatGPT dev.3: Gegenstände, Grafik und Layout (dev3.test.js)" node tests/dev3.test.js
run "ChatGPT dev.4: Zaubergate, Gegenstände, epische Gaben und Layout (dev4.test.js)" node tests/dev4.test.js
run "ChatGPT dev.5: Einstimmung, Volksfähigkeiten und Resistenzen (dev5.test.js)" node tests/dev5.test.js
run "ChatGPT dev.6: Magieangriffe, Runenprägung und Würfelparser (dev6.test.js)" node tests/dev6.test.js
run "ChatGPT dev.7: eigene Inhalte und Inventar (dev7.test.js)" node tests/dev7.test.js
run "ChatGPT dev.8: Zustandsquellen, Effekte und Kampf (dev8.test.js)" node tests/dev8.test.js
run "ChatGPT dev.10: gebundene Wurfmanipulation (dev10.test.js)" node tests/dev10.test.js
run "ChatGPT dev.13: Schadens- und Heiltransaktionen (dev13.test.js)" node tests/dev13.test.js
run "QA-01: dezentrale TP-Transaktionen und Migration (MQTT-Simulation)" node tests/qa01.test.js
run "R108-06: atomares Merge-Modell" node tests/r118-atomic.test.js
run "R124-01/02: Speichermodell und Eingabefokus" node tests/r124-storage-ui.test.js
run "R124-03: Speicher-Recovery" node tests/r124-storage-recovery.test.js
run "R132-01: Speicherwarteschlange nach fehlgeschlagener neuer Änderung" node tests/r132-storage-queue.test.js
run "R124-04: gespeicherte Charakterkennung" node tests/r124-character-id.test.js
run "R124-05: Rundenmonotonie trotz höherer Revision" node tests/r124-round.test.js
run "R132-02: Zugfortschritt innerhalb derselben Runde" node tests/r132-turn.test.js
run "R136-01: Zugfortschritt bei ausgelagerten Journalen" node tests/r136-manifest-turn.test.js
run "R136-02: identische Initiative und entfernte Gegner" node tests/r136-init-tie.test.js
run "R136-03: Kampf- und Gegner-IDs aus allen Bedienwegen" node tests/r136-id-paths.test.js
run "R136-04: Reihenfolge verschlüsselter Retained-Schreibvorgänge" node tests/r136-retained-order.test.js
run "AUD141-02: Dauerhafter Kampfabschluss" node tests/aud141-close.test.js
run "AUD141-01: Gegnerstruktur-Journal" node tests/aud141-structure.test.js
run "AUD141-01: Gegnerstruktur über lokalen Socket" node tests/aud141-structure-network.test.js
run "AUD141-06: Atomare Chronik (Modell)" node tests/aud141-chronik.test.js
run "AUD141-06: Native Chronik-Mehrtab-Prüfung" node tests/aud141-chronik-browser.test.js
run "R132-04: Spielerdokumente – TP und Initiative" node tests/r132-player-doc.test.js
run "R108-06: native IndexedDB-Transaktionen in zwei Tabs" node tests/r118-indexeddb-browser.test.js
run "R108-02: SL-Kampfautorität" node tests/r118-authority.test.js
run "R108-08: gleichzeitige Effekte" node tests/r118-order.test.js
run "R132-03: auflösbare Gruppen gleichzeitiger Effekte" node tests/r132-order-groups.test.js
run "R108-05: dauerhafte Gegneridentität" node tests/r118-identity.test.js
run "R108-05: Verweise folgen neu vergebener Alt-ID" node tests/dev198-r108-05-refs.test.js
run "R108-01/05/09: Snapshot-Grenzen und Gegneridentität" node tests/r108-snapshot.test.js
run "R108-05: gemischte Retirement-Historie" node tests/r108-mixed-retirement.test.js
run "R108-01/02/03/09: drei Geräte über lokalen Socket" node tests/r108-network.test.js
run "R108-06/07: Speicher und Kampfabschluss-Marker" node tests/r108-storage.test.js
run "dev.198: Generationen wiederverwendeter Gegner-IDs" node tests/dev198-target-generation.test.js
run "dev.198 D150-01: Snapshot- und TP-Abgleich" node tests/dev198-sync.test.js
run "D150-01: Effekt-Kapazität" node tests/d150-01-effect-capacity.test.js
run "D150-02: Gegnerlimit 300, Überlauf nie gespeichert oder gesendet" node tests/d150-02-capacity.test.js
run "D150-02: Gegner aus der Suche einfügen, Schutzprüfungen" node tests/d150-02-search.test.js
run "D150-06: Aufladungen unabhängig, ohne Verlust" node tests/d150-06-recharge.test.js
run "dev.198 GK07: gültige Altwerte, Text und Löschung" node tests/dev198-legacy.test.js
run "PO 30.11.: nur noch Tisch-Protokoll 7 (p7-only.test.js)" node tests/p7-only.test.js
run "MAX-Audit: Snapshot-Grenzen" node tests/max-snapshot.test.js
run "MAX-02: geordnete Befall- und TP-Ereignisse" node tests/max-effects.test.js
run "P0-186: Effekt-Speicherrueckmeldung (Modell)" node tests/effect-save-feedback.test.js
run "P0-186: Effekt-Dialog (Chromium, Offline-Fixture)" "$PYTEST" tests/effect-save-feedback.test.py
run "UX-CLEAN-01: Wuerfelanzeige (Chromium)" "$PYTEST" tests/dice-display-cleanup.test.py
run "UX-CLEAN-02: Rueckgaengig-Hinweise (Chromium)" "$PYTEST" tests/undo-display-cleanup.test.py
run "UX-CLEAN-03: Build- und Temporaerdatei-Bereinigung" "$PYTEST" tests/build-cleanup.test.py
run "CLEAN-06: Suchindex und Listenlayout (Chromium)" "$PYTEST" tests/search-layout-cleanup.test.py
run "CLEAN-07: Charakterbogen-Layout und Suchfilter (Chromium)" "$PYTEST" tests/sheet-cleanup.test.py
run "CLEAN-08: Timer, Hinweise, Schadensauswahl (Chromium)" "$PYTEST" tests/final-cleanup.test.py
run "MAX-03: segmentiertes TP-Journal" node tests/max-journal.test.js
run "MAX-Audit: Import und Backup" node tests/max-import.test.js
run "MAX-Audit: authentifizierte TP-Topics" node tests/max-crypto.test.js
# 8.12. Aufräumen: bisher nie im Gesamttest eingetragen, lokal grün
run "MAX-Audit: Eigenschaften und Fuzz des TP-Journals" node tests/max-property.test.js
run "MAX-Audit: Journal über echten lokalen Socket" node tests/max-live-socket.test.js
run "Effekt entfernt: keine verwaiste Rettungswurf-Erinnerung" node tests/effect-merge-reminder.test.js
run "3D-Würfel: Standbild/Animation je Leistungsstufe (Chromium)" "$PYTEST" tests/dice-artifact-policy.test.py
run "ChatGPT dev.14: Zustandszauber, Heilung, Monster und Folgeaktionen (dev14.test.js)" node tests/dev14.test.js
run "ChatGPT dev.16: Rast, Gegenstände und Ewigkeitsrune" node tests/dev16.test.js
run "ChatGPT dev.17: Gegenstandsaktionen und Inventar" node tests/dev17.test.js
run "ChatGPT dev.18: Begegnungen, NSC und Begleiter" node tests/dev18.test.js
run "ChatGPT dev.19: Klassen, Talente und Zugverwaltung" node tests/dev19.test.js
run "ChatGPT dev.20: Tiergestalt, Ressourcenwechsel und Magieaktionen" node tests/dev20.test.js
run "ChatGPT dev.21: Blutweber, Ruhiges Zielen, Drachenflügel, Odemwaffe" node tests/dev21.test.js
run "ChatGPT dev.22: Module, Runen und Flüche" node tests/dev22.test.js
run "ChatGPT dev.24: Formwandler, Fadenlenker und Aktionsgates" node tests/dev24.test.js
run "ChatGPT dev.25: Bollwerk und Volksmerkmale (dev25.test.js)" node tests/dev25.test.js
run "ChatGPT dev.26: Aktionsgebundene Merkmale" node tests/dev26.test.js
run "ChatGPT dev.27: Gedankenformer und Treffer-Effekte" node tests/dev27.test.js
run "ChatGPT dev.28: Konzentration und Urteilsfolgen" node tests/dev28.test.js
run "ChatGPT dev.29: Vollstrecker und Befall" node tests/dev29.test.js
run "ChatGPT dev.30: Seuchenpfade und Ausbreitungswelle" node tests/dev30.test.js
run "ChatGPT dev.31: Flächenzauber und Heilung" node tests/dev31.test.js
run "ChatGPT dev.32: Andauernde und Mehrziel-Zustandszauber" node tests/dev32.test.js
run "ChatGPT dev.33: Digitale NSC-Rettungswürfe, Konzentration, Zauberbuch" node tests/dev33.test.js
run "ChatGPT dev.34: Sichere Waffenangriffe und Warteschlange" node tests/dev34.test.js
run "ChatGPT dev.35: Suche und Bestiarium-Performance" node tests/dev35.test.js
run "ChatGPT dev.36: Navigation, Suche und Gerätewechsel" node tests/dev36.test.js
run "ChatGPT dev.37: Abenteuer-Vault, Dialoge und Texte (Simulation)" node tests/dev37.test.js
run "ChatGPT dev.38: Charakterbogen, Inventar, Suche und Layout" node tests/dev38.test.js
run "ChatGPT dev.39: Erschaffen und Stufenaufstieg" node tests/dev39.test.js
run "ChatGPT dev.39: private Chronik und Kampagnenbuch" node tests/dev39-vault.test.js
run "ChatGPT dev.40: Lore, Heldenfilter und Hintergrund" node tests/dev40.test.js
run "ChatGPT dev.41: Persistenter Vault (Node 22.13+)" node tests/dev41-vault.test.js
run "ChatGPT dev.42: Chronik und Kampagnenbuch UX" node tests/dev42.test.js
run "ChatGPT dev.43: Bilddarstellung und Bildmetadaten" node tests/dev43.test.js
run "ChatGPT dev.44: Neue Bestiarium-Motive" node tests/dev44.test.js
run "ChatGPT dev.46: Weitere Bestiarium-Motive" node tests/dev46.test.js
run "ChatGPT dev.47: Weitere Bestiarium-Motive" node tests/dev47.test.js
run "ChatGPT dev.48: Klassen- und Volksillustrationen" node tests/dev48.test.js
run "ChatGPT dev.49: Gedankenformer und Seuchenträger (Python Playwright)" "$PYTEST" tests/dev49.test.py
run "ChatGPT dev.50: Formwandler (Python Playwright)" "$PYTEST" tests/dev50.test.py
run "ChatGPT dev.51: Rechenkern, Monster und native Speicherung" "$PYTEST" tests/dev51.test.py
run "ChatGPT dev.52: Regelabgleich und Heilgebet" "$PYTEST" tests/dev52.test.py
run "ChatGPT dev.53: Vault-Zeitlimit und Speicherfehler (Offline-Fixture)" "$PYTEST" tests/dev53.test.py
run "ChatGPT dev.53: Quoten und SQLite-Snapshot" node tests/dev53-vault.test.js
run "ChatGPT dev.54: Navigation, Wiederaufnahme, Lore und Schadensbenchmark" "$PYTEST" tests/dev54.test.py
run "ChatGPT dev.55: Sichere Wiederherstellung von SL-Daten" "$PYTEST" tests/dev55.test.py
# Beide historischen Suiten laufen mit unveränderten Sollwerten gegen ihren jeweiligen Stand.
run_history 56 4207f9a0a9732e38cdede518423803bd9275917d # tests/dev56.test.py
run_history 57 14779987d970cd245359815852bbe94a96b4b6fa # tests/dev57.test.py
run "ChatGPT dev.58: Flavour- und Regeltext-Konsistenz (aktuelle Redaktion)" "$PYTEST" tests/dev58.test.py
run "ChatGPT dev.45: Weitere Bestiarium-Motive" node tests/dev45.test.js
run "ChatGPT dev.15: Vampirgriff, Hexenblitz und Zauberangriffsbindung" node tests/dev15.test.js
run "ChatGPT dev.12: Sonderzauber und Göttlicher Funke (dev12.test.js)" node tests/dev12.test.js
run "ChatGPT dev.11: Nachbesserungen und eigene W20-Gegenstände (dev11.test.js)" node tests/dev11.test.js
run "ChatGPT dev.9: Waffenbindung und Schadensverarbeitung (dev9.test.js)" node tests/dev9.test.js
run "Service-Worker-Cache (takeover-sw.test.js; Simulation)" node tests/takeover-sw.test.js
run "Regeltests (rules.test.js)" node tests/rules.test.js
run "Regressionen HB-01–HB-11 (hb.test.js)" node tests/hb.test.js
run "Robustheit & Sonderfälle (cases.test.js)" node tests/cases.test.js
run "Kritischer Audit A01–A06 (audit2.test.js)" node tests/audit2.test.js
run "Erklärkarten ⓘ (info.test.js)" node tests/info.test.js
run "Layout: ⚠ offene Punkte, Menüs (layout.test.js)" node tests/layout.test.js
run "Würfel-Designs (dice.test.js)" node tests/dice.test.js
run "Stufenaufstieg-Assistent (levelup.test.js)" node tests/levelup.test.js
run "Gegnerangriff: Treffer prüfen vor Schaden (npc.test.js)" node tests/npc.test.js
run "Kampf-Nachzügler, Überraschung, Treffer zustellen, Bestiarium (combat2.test.js)" node tests/combat2.test.js
run "SL-Werkzeuge: Zufallsbegegnung, Aufladung, eigene Monster, Beute (dmtools.test.js)" node tests/dmtools.test.js
run "Schaden mit Rettungswurf: erst fragen, dann würfeln (savedmg.test.js)" node tests/savedmg.test.js
run "Abläufe mit Zwischenschritt: Zustände, Reaktionen, Zusatzeffekte (mechanics.test.js)" node tests/mechanics.test.js
run "Aufgeräumter Spieltisch (table.test.js)" node tests/table.test.js
run "Abfragen und Ziele: nichts verdrängt, Ziel festgehalten (flow.test.js)" node tests/flow.test.js
run "Sicherung: alles sichern und wiederherstellen (backup.test.js)" node tests/backup.test.js
run "Willkommen: Name beim ersten Start (welcome.test.js)" node tests/welcome.test.js
run "Willkommen in der App (welcome.test.js app)" node tests/welcome.test.js app/Heldenbuch.html
run "Spielabend sichern, Stolpersteine (pflege.test.js)" node tests/pflege.test.js
run "Import aus D&D Beyond (ddbimport.test.js)" node tests/ddbimport.test.js
run "Import aus D&D Beyond (ddbimport.test.js app)" node tests/ddbimport.test.js app/Heldenbuch.html
run "Spielabend sichern, Stolpersteine, Server (pflege.test.js app)" node tests/pflege.test.js app/Heldenbuch.html
run "Rückmeldung: Art, Absender, Prüfung, Sammeln bei der SL (rueckmeldung.test.js)" node tests/rueckmeldung.test.js
run "Kampagnenbuch: Personen, Orte, Aufträge (kbuch.test.js)" node tests/kbuch.test.js
run "Kampagnenbuch in der App (kbuch.test.js app)" node tests/kbuch.test.js app/Heldenbuch.html
run "Überdeckungen: 9 Bildschirmgrössen, alle Ansichten (overlap.test.js)" node tests/overlap.test.js
run "Überdeckungen in der App (overlap.test.js app)" node tests/overlap.test.js app/Heldenbuch.html
run "Claude-Desktop-Brücke: MCP, Empfänger, Einrichtung (bruecke.test.js)" node tests/bruecke.test.js
run "Claude-Desktop-Brücke in der App (bruecke.test.js app)" node tests/bruecke.test.js app/Heldenbuch.html
run "Download-Seite: Geräte, feste Links, Version (download.test.js)" node tests/download.test.js
if [ -z "${HB_ELECTRON:-}" ] && [ -x ../node_modules/electron/dist/electron ]; then export HB_ELECTRON="$(cd .. && pwd)/node_modules/electron/dist/electron"; fi
if [ -n "${HB_ELECTRON:-}" ] && [ -x "$HB_ELECTRON" ] && command -v xvfb-run >/dev/null; then run "PC-App echt: Electron + Brücke + Claude-Desktop-Eintrag (desktop.test.js)" xvfb-run -a node tests/desktop.test.js; else echo "| desktop.test.js | SKIP | Electron/HB_ELECTRON oder xvfb-run fehlt – nicht geprüft |" >> "$OUT"; fail=1; fi
run "Hilfe-Stufe: Einsteiger, Standard, Erfahren (hilfe.test.js)" node tests/hilfe.test.js
run "Aufgeräumter Bogen: Kopfleiste, Kampfseite, Heldenliste (bogen.test.js)" node tests/bogen.test.js
run "Würfelverlauf (verlauf.test.js)" node tests/verlauf.test.js
run "Rückgängig, Wiederholen, Zug zurückspulen (undo.test.js)" node tests/undo.test.js
run "Claude als Helfer der Spielleitung (slhelfer.test.js)" node tests/slhelfer.test.js
run "Gegnerzug: Angriffe zählen, Zug beenden (npcturn.test.js)" node tests/npcturn.test.js
run "Monsterbilder (mobpics.test.js)" node tests/mobpics.test.js
run "Unterklassen-Bilder (subpics.test.js)" node tests/subpics.test.js
run "Kampfseite am Handy: Angriffe früher, Warnungen oben (m01.test.js)" node tests/m01.test.js
run "Bestiarium am Handy: Suche vor Einleitung (m03.test.js)" node tests/m03.test.js
run "Erschaffen am Handy: Auswahl vor Zusammenfassung (m02.test.js)" node tests/m02.test.js
run "Grosstest: alle Ansichten, Reiter, Schritte, Klassen, Stimmungen (gross.test.js)" node tests/gross.test.js
run "Grosstest in der App (gross.test.js app)" node tests/gross.test.js app/Heldenbuch.html --schnell
run "Klick-Fuzz: jeder Knopf in jeder Ansicht (klick.test.js)" node tests/klick.test.js
run "Daten: Sichern, Laden, Neustart, alte und kaputte Dateien, 5600 Kombinationen (daten.test.js)" node tests/daten.test.js
run "Daten in der App (daten.test.js app)" node tests/daten.test.js app/Heldenbuch.html
run "Jeden Zauber wirken (zauber.test.js)" node tests/zauber.test.js
run "Lange Zufallssitzung (affe.test.js)" node tests/affe.test.js --schritte=500
run "Befunde B-01–B-20 des Grosstests v1.9.40 (befunde.test.js)" node tests/befunde.test.js
run "Lesbarkeit: Kontrast in allen Stimmungen (kontrast.test.js)" node tests/kontrast.test.js
run "Stimmungen: Wechsel, Zeichenrate, Aus und reduzierte Bewegung (stimmung.test.js)" node tests/stimmung.test.js
run "Design 4.12.: Obsidian-Standard, Schriftprofile, Ressourcentöne (design-obsidian.test.js)" node tests/design-obsidian.test.js
run "Effekte: Einstellungen, alte Schalter, Leistung, Vibration (vfx.test.js)" node tests/vfx.test.js
run "Würfelergebnis bleibt 1 s stehen, dann Schadensfenster (wuerfel-pause.test.js)" node tests/wuerfel-pause.test.js
run "Effekte: Schaden, Heilung, Rast, Stufe, Zustände, lokale Krits (ereignis.test.js)" node tests/ereignis.test.js
run "Artefaktwürfel v5 (Prototyp): Schalter, WebGL, Rückfall (wuerfel3d.test.js)" node tests/wuerfel3d.test.js
run "Effekte: Ton, Hintergrundgeräusche, Vibration (ton.test.js)" node tests/ton.test.js
run "Effekte: Bedien-Animationen (ui.test.js)" node tests/ui.test.js
run "Ressourcen: Erklärungen zum Aufklappen (ressourcen.test.js)" node tests/ressourcen.test.js
run "Kampf am Tisch: eigener Zug gut sichtbar (zug.test.js)" node tests/zug.test.js
run "Erweiterung: 6 Klassen, 9 Völker, erweiterte Auswahl (erweiterung.test.js)" node tests/erweiterung.test.js
run "Prüfberichte 25.11.: Würfelanzeige, Schild, Tisch-Anfragen, Audit HB-01–HB-15 (pruefbericht.test.js)" node tests/pruefbericht.test.js
run "Tischhilfen: eigene Würfel, Zugleiste, Ladungen, Regeln der Runde, Vorbereiten (tischhilfen.test.js)" node tests/tischhilfen.test.js
run "Sicherheit: fremder Text wirkt nie als HTML (sicherheit.test.js)" node tests/sicherheit.test.js
run "GK-01/GK-07 Vertrauensgrenze am Tisch: fremde Kampf-, Runden- und Spielerdaten (gk-netz.test.js)" node tests/gk-netz.test.js
run "GK-02 Verdeckte Würfe werden nie nachträglich geteilt (gk-wuerfe.test.js)" node tests/gk-wuerfe.test.js
run "GK-03 Import und gespeicherter Bestand: Prüfung mit Feldpfad, keine Teilübernahme, Isolation (gk-import.test.js)" node tests/gk-import.test.js
run "GK-04/05/06 Aktionsökonomie: fremder Zug, Folgeangriffe, Vorbereiten (gk-zug.test.js)" node tests/gk-zug.test.js
run "Sperren mit Ausweg: Standard nur warnen, «Trotzdem (SL erlaubt)», Hinweis an die SL (sperren-ausweg.test.js)" node tests/sperren-ausweg.test.js
run "Spielabend-Korrekturen: Audit PL-01–03, Probelauf F1–F8 (spielabend-fixes.test.js)" node tests/spielabend-fixes.test.js
run "Grossrunde-Korrekturen: verschluckter Tipp, Treffer ohne Ziel, TP-Tippfehler, alte Abfragen, Gruppenrast, offline, alte Sicherung (grossrunde-fixes.test.js)" node tests/grossrunde-fixes.test.js
run "Vor dem Spielabend: Todesrettungswurf, Schwächen, ↶ Monsterschaden, Bardische Inspiration, Abfangen, halboffene Verbindung (vorabend-fixes.test.js)" node tests/vorabend-fixes.test.js
run "Geschichte: Vorgeschichte, Stärken, Schwächen, SL-Ansicht und Export (geschichte.test.js)" node tests/geschichte.test.js
run "Geschichte in der App (geschichte.test.js app)" node tests/geschichte.test.js app/Heldenbuch.html
run "Erschaffen einmal: im Bau bis Losspielen, Bearbeiten und Stufenaufstieg im Bogen, Schritt Geschichte (erschaffen-einmal.test.js)" node tests/erschaffen-einmal.test.js
run "Fehltipps: Heldenwechsel am Tisch, Verlassen, Spielleitung abgeben, Gegner entfernen, Chronik löschen nur mit Rückfrage (fehltipps.test.js)" node tests/fehltipps.test.js
run "Übertragung verschiebt: Empfangsbestätigung, Sendegerät fragt «Hier entfernen?» (uebertragung.test.js)" node tests/uebertragung.test.js
run "C-01: SL-Neustart stellt Spielleitung und laufenden Kampf wieder her (sl-neustart.test.js)" node tests/sl-neustart.test.js
run "F6: Zugstand bleibt nach Neuladen im eigenen Zug erhalten (zugstand.test.js)" node tests/zugstand.test.js
run "Begleiterzüge: Besitzer beendet den Zug, Monsterangriff auf Begleiter (begleiterzug.test.js)" node tests/begleiterzug.test.js
run "PL-05/PL-06: Gegenstand übergeben, Rast-Übersicht der SL (uebergeben.test.js)" node tests/uebergeben.test.js
run "Vorabend 2: Versionshinweis, Übergabe über Heldenwechsel (vorabend2.test.js)" node tests/vorabend2.test.js
run "Meldungen: Gegnerwürfe nur beim Ziel, keine Doppelmeldungen (meldungen.test.js)" node tests/meldungen.test.js
run "Nutzertests 15.12.: SL-Name, Zugleiste, Fehlschlag, Ziele, Zweiter Atem, Trefferwürfel (nutzertest.test.js)" node tests/nutzertest.test.js
run "Grosstest 15.12.: Schadensanfragen an die SL gehen nicht verloren, Teilschäden, Resistenz mit RW (grosstest-gt.test.js)" node tests/grosstest-gt.test.js
run "Grossaudit 23.12.: Schwere Waffen, Kerbe, Paktklinge, Todesrettungswurf, Durchspalten (grossaudit-regeln.test.js)" node tests/grossaudit-regeln.test.js
run "Grossaudit 23.12.: Beute und Schadensanfrage überstehen taube Leitung und Neuladen, SL ohne Helden (grossaudit-netz.test.js)" node tests/grossaudit-netz.test.js
run "Paket vor dem Spielabend 24.12.: Ziel nachfragen, SL würfelt bei Zuständen, Rast im Kampf, Rückgängig, Tierwerte (vor-spielabend.test.js)" node tests/vor-spielabend.test.js
run "Nutzertest 24.12. am Tisch: Konzentration und ↶, Trefferfrage, Meisterschaft, Todesrettung, Rast, Tatendrang (nutzertest-kampf.test.js)" node tests/nutzertest-kampf.test.js
run "Nutzertest 24.12.: Beute, Handouts, Ansagen im Abenteuer (nutzertest-abenteuer.test.js)" node tests/nutzertest-abenteuer.test.js
run "Nutzertest 24.12.: taube Leitung, Rettungswurf und Name der SL (nutzertest-netz.test.js)" node tests/nutzertest-netz.test.js
run "Regelprüfung 24.12. nach SRD 5.2.1: Niederstrecken, Nahkampfzauber, Schadensart an die SL, Resistenz und Ausweichen (regelpruefung.test.js)" node tests/regelpruefung.test.js
run "Nutzertest 24.12., zweiter Durchgang: SL-Anfragen, Handauflegen, Verhexen, Anrufungen, Druide, Waldläufer (nutzertest-klassen.test.js)" node tests/nutzertest-klassen.test.js
run "Nutzertest 25.12., fünfter Durchgang: Trefferabfrage, Arkanum, RK, SL-Karte, eigene Klassen, Resistenzen (nutzertest-eigene.test.js)" node tests/nutzertest-eigene.test.js
run "Umbau 25.12.: eigene Klassen, Unterklassen und Völker, Vollstrecker (klassen-umbau.test.js)" node tests/klassen-umbau.test.js
run "Grossprüfung 26.12.: zugesagte Fehler, neue Knöpfe eigener Klassen (grosspruefung.test.js)" node tests/grosspruefung.test.js
run "Lean 27.12.: schauen, suchen, finden, steuern (lean.test.js)" node tests/lean.test.js
run "Generalprobe 27.12.: erster Fingertipp nach einer Eingabe (fingertipp.test.js)" node tests/fingertipp.test.js
run "Vereinfachungen V1 bis V7 (vereinfachungen.test.js)" node tests/vereinfachungen.test.js
run "ChatGPT-Audit 8.12.: Mitteilungen ohne Würfelfreigabe, Ziel-ID, Abfangen, offene Treffer, Export, Wurf verbessern (audit-gpt.test.js)" node tests/audit-gpt.test.js
run "Grosstest 8.12.: Netz weg sofort offline, Abfangen nach Neuladen, gleiche Namen, offene Wahlen im Export (grosstest2-fixes.test.js)" node tests/grosstest2-fixes.test.js
run "Heldenbau am Spielabend: Werte nach Klasse, Doppelwahl, Sprachen, Ziel-Liste (heldenbau-tempo.test.js)" node tests/heldenbau-tempo.test.js
run "Attributswerte: Vorrat, Tauschen, Selbst verteilen (attribute-tauschen.test.js)" node tests/attribute-tauschen.test.js
run "Klarer bedienen: Klassenwechsel, fehlende Waffe, Angriffsknopf (klarer-bedienen.test.js)" node tests/klarer-bedienen.test.js
run "Porträt: vorhandene Bilder zur Auswahl, jedes Volk als Frau und Mann (portraet-auswahl.test.js)" node tests/portraet-auswahl.test.js
run "Audit 9.12.: SL-Rückfrage, Tippen, Sicherung, Kampfstand, Raumcode, Heldenbau, Urwissen (audit-vorabend.test.js)" node tests/audit-vorabend.test.js
run "GK-08 Grosse verschlüsselte Nachrichten (gk-b64.test.js)" node tests/gk-b64.test.js
run "Audit 4.12. FC-002/003/005/008/020: Übertragung und Raumwechsel (audit-fc.test.js)" node tests/audit-fc.test.js
run "GK-11 Gnaden-Dialog auf Deutsch (gk-gnade.test.js)" node tests/gk-gnade.test.js
run "GK-09 Prüfpaket: beide Fassungen und Manifest (gk-paket.test.js)" node tests/gk-paket.test.js
run "GK-10 SRD-5.2.1-Attribution wortgetreu (gk-lizenz.test.js)" node tests/gk-lizenz.test.js
run "Fablecrown: Name, Bildmarke, Kompatibilität B01–B15 (fc-marke.test.js)" node tests/fc-marke.test.js
run "Fablecrown Vault V2: Kern, zwei Geräte, Kopplung, Konflikte, Verlauf (vault.test.js)" node tests/vault.test.js
run "Fablecrown Vault V2 in der App: zwei Browserprofile gegen Prüfserver (vault-app.test.js)" node tests/vault-app.test.js
run "Unabhängige Prüfung 1.9.68: Mehrtab, Wandelgestalt, Hausregel-Import, Würfel (audit68.test.js)" node tests/audit68.test.js
run "Begleiter und Reittiere: Werte, TP, Initiative, eigene Würfel (begleiter.test.js)" node tests/begleiter.test.js
run "Bedienung mit Tastatur und im Querformat (bedienung.test.js)" node tests/bedienung.test.js
run "Zufallsspieler: 3 Minuten zufällige Bedienung ohne Fehler (zufallsspieler.test.js)" node tests/zufallsspieler.test.js --min=3
run "Langsames Handy: CPU 4× gedrosselt (handy.test.js app)" node tests/handy.test.js app/Heldenbuch.html --drossel=4
run "Abgleich mit dem SRD 5.2: Zauber und Monster (srd.test.js)" node tests/srd.test.js
run "Online-Tisch mit drei Geräten, lokal (echt.test.js --lokal)" node tests/echt.test.js --lokal
run "Online-Tisch, Server vergisst gespeicherte Nachrichten (echt.test.js --ohne-speicher)" node tests/echt.test.js --lokal --ohne-speicher
run "Kampfstart: Initiative-Fenster, Auswahl (initcall.test.js)" node tests/initcall.test.js
run "Tischhilfen: passive Werte, Rast für alle, EP nach dem Kampf (tablehelp.test.js)" node tests/tablehelp.test.js
run "Gegenstände: SRD-Liste, Flüche, Ausrüstung (items.test.js)" node tests/items.test.js
run "Rettungswürfe der Monster (mobsaves.test.js)" node tests/mobsaves.test.js
run "Leistung: Zwischenspeicher, ruhige Listen, Spieltisch, Effekte (perf.test.js)" node tests/perf.test.js
run "Gesinnung: neun Gesinnungen mit Erklärung (align.test.js)" node tests/align.test.js
run "Abenteuer: Machtader, Kampf auf Knopfdruck, Entscheidungen, Laden (adventure.test.js)" node tests/adventure.test.js
run "Abenteuer: Wirtshaus zum letzten Krug (krug.test.js)" node tests/krug.test.js
run "Klicktest kurz (ui.test.js)" node tests/ui.test.js
run "Abnahme-Klicktest (ui-full.test.js)" node tests/ui-full.test.js
run "Kombinationen Klasse×Unterklasse×Stufe (combos.test.js)" node tests/combos.test.js
for c in bar brd cle dru fig mon pal ran rog sor wlk wiz rk bw fk ma hxform hxmind hxguard hxthread hxexec hxblight; do run "Zugleisten-Fuzz $c" node tests/turnfuzz.test.js $c; done
if [ -f app/www/index.html ]; then run "OFFLINE-15: Hinweis nach längerem Verbindungsabbruch (offline15.test.js)" node tests/offline15.test.js; run "Online-Tisch (net.test.js)" node tests/net.test.js; run "Selbst-Update Android-App (boot.test.js)" node tests/boot.test.js; run "Mehrgeräte-Test: SL + 2 Spieler, gleichzeitig, Abbruch, Kampfablauf (multi.test.js)" node tests/multi.test.js ; run "Spielabend mit Abenteuer: SL + 2 Spieler (sitzung.test.js)" node tests/sitzung.test.js; else run "App-Version fehlt: Online-Tisch, Selbst-Update, Mehrgeräte und Spielabend nicht geprüft" false; fi
echo "" >> $OUT; echo "Gesamtergebnis: $([ $fail = 0 ] && echo 'alle Suiten bestanden' || echo 'mindestens eine Suite fehlgeschlagen oder nicht ausgeführt')" >> $OUT
echo; cat $OUT; exit $fail
