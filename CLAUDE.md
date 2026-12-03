# Fablecrown – Projektgedächtnis für Claude Code

Lies diese Datei zuerst. Sie ersetzt den langen Chatverlauf. Stand: 29.11.2026, Arbeitszweig `claude/dev198` (Basis `gpt/dev198-fix` @ 42d7d53, 1.9.68-dev.198). Veröffentlicht ist **1.9.68** auf `main`.

## Produkt und Ziel
- Fablecrown (früher «Heldenbuch»): deutschsprachige, local-first Spielhilfe für D&D 2024 (SRD 5.2.1 + freigegebene Eigeninhalte «✦»). Am **echten Spieltisch**: 1 SL + 3–6 Spieler, Handy/Tablet zuerst, PC zweitrangig. Kein Konto.
- Leitsatz **«Gespielt wird am Tisch»**. Rangfolge: Datenintegrität → Zuverlässigkeit → schnelle, einfache Bedienung → Regeltreue → Wartbarkeit → neue Funktionen (praktisch keine). Kein Feature Creep, keine Enterprise-Architektur.
- Product Owner (PO): Manu. Antworte ihm auf Deutsch, kurz, direkt, kritisch; widersprich, wenn du anderer Meinung bist. Er hat ein begrenztes Kontingent: sparsam arbeiten, Tests im Hintergrund laufen lassen, keine langen Zusammenfassungen.

## Rollen
- **Claude:** Programmierung, Tests, technische Entscheide (vorschlagen, PO entscheidet).
- **ChatGPT:** Texte, Bilder, UX-Vorschläge. Liegen vorbereitet im Zweig `archive/claude-content-dev198` (`_rueckgabe/`). Einbau nur nach PO-Freigabe, siehe «Nächste Schritte».

## Verbote (immer)
- Kein Push/Merge auf `main`, kein Release, kein Deployment ohne ausdrückliches «ja» des PO. **Push auf main löst über CI ein öffentliches Release aus.** Feature-Zweige pushen ist ok.
- Keine Cloud-Infrastruktur, Konten oder Kosten. Vault bleibt lokal, `FC_VAULT_URL` leer (Vault V3 blockiert).
- Keine Mechanik-, Spielwert- oder Balanceänderungen ohne PO. Keine neuen Inhalte/Funktionen auf Verdacht.
- Technische Kennungen nie umbenennen: Speicherschlüssel `heldenbuch`, `heldenbuch_*`, `hb_*`, `hbdb:*`, IDs von Klassen/Zaubern/Gegenständen/Ressourcen, appId `ch.heldenbuch.app`, MQTT-Präfix/Salz, SW-Cache `heldenbuch-`, MCP-Name, Exportformat. Formatänderungen nur mit Migration und Freigabe.
- Testerwartungen nicht ändern, nur damit ein Test grün wird (veraltete Tests: begründen, Ziel weiter prüfen).
- Keine privaten Daten (z. B. D&D-Beyond-PDFs) ins Repo. Nichts als geprüft melden, was nicht ausgeführt wurde.
- Schweizer Rechtschreibung (ss, nie ß), kein «&» in Prosa/Marke, Anrede «du».

## Entscheide des PO (verbindlich)
- Online-Tisch ist vertrauensbasiert (privater Raumcode, private Runden). In ANLEITUNG dokumentiert.
- GK05-T08 = B: begonnener Angriff/Schadensdialog darf nach Zugwechsel abgeschlossen werden; neue Angriffe gesperrt; keine neue Aktionsökonomie belastet.
- #15 = A Klassenwahl verdichten; #17 = B Bildbudget vorläufig akzeptieren, 32-KiB-Einzelgrenze bleibt, reale Messung vor neuem Budget.
- QA-01/MAX-02/MAX-03 = B (TP-Journal, kausale Projektion Befall/TP, segmentiertes Journal, mit Migration). R108-06 = B (persistente Schreibabsichten/IndexedDB). R108-02 = A (SL-Autorität Kampflebenszyklus). R108-08 = A (gleichzeitige Effekte: Reihenfolge wählt, wer am Zug ist; bei Gegnerzug die SL; nie Nachrichteneingang).
- 28.11. A+-Grundsatz (SL-Gerät schreibt gemeinsame Tischdaten, lokale Charakterhoheit) **akzeptiert, aber die A+-Umbauarchitektur ist eingefroren** (Zweig `archive/aplus-dev185`, nicht reaktivieren). Normale App, bisheriger Produktpfad; ein aktiver SL, ein aktives Gerät je Charakter, abwechselnder Gerätewechsel. Folgeentscheide: Offline-Aufträge vormerken und am aktuellen Stand prüfen; SL-Wechsel manuell; bei Ablehnung Undo anbieten; inkompatible Versionen sperren; Gegnerlimit 300.
- Branding Fablecrown; Funktionsumfang erhalten; gezielte Verbesserungen statt Redesign.
- 29.11. **Textstil freigegeben: bildhaft und erzählerisch** – Leute sollen sich die Szene vorstellen können. Vergleiche erlaubt («trifft, als wäre das Holz aus Eisen geschmiedet»), aber keine falschen Regelversprechen (kein Materialwechsel, keine Zustandswörter wie «Furcht», «benommen», wenn kein Zustand entsteht). ChatGPT-Vorschläge (118) gelten als Liste der zu korrigierenden Stellen; Claude schreibt die Texte in diesem Ton. Freigegebene Beispiele: Shillelagh «Dein Knüppel oder Stab erwacht unter deiner Hand. Grünes Licht kriecht durch die Maserung, und jeder Hieb trifft, als wäre das Holz aus Eisen geschmiedet.»; Heiligtum «… muss erst gegen eine stille, heilige Macht ankämpfen – mancher wendet sich ab und sucht sich ein anderes Ziel.»
- 29.11. Kein automatischer Beispielheld beim ersten Start (von Hand über loadSample weiter ladbar). Hinweis «in anderem Tab gelöscht» entfällt unter IndexedDB (Daten bleiben erhalten). Veraltete Tests: Ziel erhalten, Lesestelle auf IndexedDB umstellen; «Speicher voll» als scheiternder IndexedDB-Schreibvorgang prüfen.
- 29.11. R108-05-Grenzfall (Alt-Journale vor dev.123) nur dokumentiert (ANLEITUNG), kein Umbau. Reihenfolge: D150-02 und OFFLINE-15 → echter Spielabend → Content/UX.

## Technik in Kürze
- Vanilla JS, globale Skripte; `quelle/build.sh` hängt `FILES` in fester Reihenfolge an `shell.html` → `quelle/index.html` (Einzeldatei). `build_app.py` → `quelle/app/www` (PWA, Android/Electron). CI: `bash quelle/build_www.sh` mit `HB_VERSION`. Wurzel-`www/` und `Heldenbuch.html` sind Altartefakte – nicht als Quelle bearbeiten, nicht auf Verdacht löschen. Neue Datei: in `build.sh` und `build_app.py` eintragen.
- Zustand `S`, `render()`, Aktionen über `data-act` + `XA`; jede dynamische Ausgabe über `esc()`. Regelkern `calc.js` (`derive`, `rollExpr`), Validierung `rules.js`, Aktionsökonomie `turn.js` (`tSpend`), Kampf `encounter.js`, Effekte `effects.js`, Klassenoptionen `extra.js` (`optUse`), Tisch/Netz `appnet.js` + Journal/Snapshot-Logik in `app.js`/`rules.js` (`hp*`), Speicher `atomicstore.js`, Chronik `chronik.js`, Vault `vault.js`/`vaultui.js`.
- Texte werden teils als Mechanik **geparst** (`featureCost`, `optDice`, Zauber-Regex): Textänderung kann Regeln ändern → mechanische Daten vor/nach vergleichen.
- Grundsatz aus dem Master-Audit: eine zustandsändernde Handlung = **ein** validierter Weg, keine knopfspezifischen Sonderpfade.

## Bauen und testen
```bash
cd quelle && npm ci          # postinstall: Python-venv + Chromium (Download kann in Sandboxes gesperrt sein)
bash build.sh && python3 build_app.py
npm test                     # = bash tests/run-all.sh, seriell, 1–2 h; Ergebnis tests/RESULTS.md, Logs tests/run-logs/
node tests/<name>.test.js    # einzelne Suite
```
- Tests seriell (feste Ports). Neue Suite in `tests/run-all.sh` eintragen. Auf Elemente warten statt fester Wartezeiten.
- Sandbox-Hinweis: Falls `playwright install chromium` blockiert ist, vorhandenes Chromium über `PLAYWRIGHT_BROWSERS_PATH` auf die erwartete Revision mappen und das im Bericht vermerken.
- Ergänzende dev.198-/D150-Prüfungen: `archive/claude-content-dev198:_rueckgabe/` (PRUEFEN_MASTER.py, Zusatzrepros).

## Arbeitsweise
- Eine Aufgabe pro Sitzung; ein Befund = ein Commit (Befund-ID in der Nachricht); vorher reproduzieren, Ursache beheben, betroffene + benachbarte Suiten laufen lassen.
- Zweig: `claude/dev198` (oder davon abgeleitete Feature-Zweige). PR nach `main` erst nach PO-Freigabe.
- Commit-Nachrichten Deutsch.

## Stand und feste Pendenzen (PO 29.11.)
Erledigt 29.11.: Gesamttest auf dev.198 (218/221, Rest Windows-Umgebung), HB-25, R108-05 (Verweise + Doku), ereignis-Effekte, 16 veraltete Tests, Beispielheld entfernt, D150-02 erfüllt (Tests im Gesamttest), OFFLINE-15 (Hinweis + Doku), 💬 Rückmeldung (automatisch an die SL). **Veröffentlicht als 1.9.69** (PR #65, Merge cc5fc84). CI-Workflow «Gesamttest» (`.github/workflows/tests.yml`, ubuntu-24.04) läuft bei jedem Push auf Arbeitszweige. Windows-Testumgebung: `C:\Users\admin\.fc-testshim\` (gesamttest.sh, bauen.sh, suiten.sh); Repo mit `core.autocrlf=false`. Drehbuch Spielabend: `..\Spielabend-Drehbuch.md`.

**Als Nächstes: realer Spielabend** (1 SL + ≥2 Spieler). Danach Rückmeldungen auswerten (SL kopiert «Alle kopieren» aus 💬 Rückmeldung).

**Stand 30.11. (Nacht):** Pendenz 1 teilweise, Pendenz 2 erledigt auf Zweig `claude/aufraeumen` (d89bdc0 localStorage-Mehrtab-Abgleich entfernt, cb3b2e5 Prettier, 8afeb1d CI). **PO 30.11.: Claude-Artifact-Fassung wird nicht mehr gebraucht.** Entfernt: Konto-Einzelkopie (pendMark/hb_pend:, persist-Spiegel, connectDb-Zusammenführung, SL-Notiz-Kopie n_<Raum>), claude.ai-Diktat, direkte Claude-Antwort im SL-Helfer, Artifact-Einladungslink (APP_URL), Artifact-Datei im Prüfpaket. `index.html` (build.sh) bleibt als Testfassung ohne Online-Tisch. **PO 30.11.: nur noch Tisch-Protokoll 7** («alte Kämpfe vor dem Update abschliessen»): Annahme von Protokoll 6 entfernt (eingehende Kampfstände → hpWarnLegacy), gespeicherte Abschlüsse mit 6 werden beim Lesen auf 7 gehoben (sonst Sperre über hpEndBlocked), dev.141-Wiederholungsweg schreibt 7, `hpTxProject` mit Lebenszyklus immer 7; legacyCorrection entfernt. Test `p7-only.test.js`. **Bewusst behalten:** Modus ohne Tisch-Transaktionen (`!hpAuthorityMode()`, Protokoll 5) – in der App nie aktiv, aber Modus der Testfassung index.html (DB = null) und vieler Test-Attrappen; Entfernen hiesse die Testgrundlage umbauen. Bericht: `..\Nachtbericht-29-11.md`. Code ist jetzt Prettier-formatiert: vor Commits `npm run format` in quelle/.

**Stand 30.11. (Tag), Pendenz 3:** 112 Textkorrekturen eingebaut (9b628f8; Liste mit Alt/Neu in `quelle/tests/textkorrekturen-p3.json`, dev58 rechnet sie vor dem Basisvergleich zurück). Mechanikvergleich vorher/nachher über die Textparser der App ohne wirksame Abweichung; Zustände bleiben kleingeschrieben. Abenteuertexte nur in `abenteuer/*/` ändern und mit `krug-gen.js`/`gen.js` neu erzeugen. 2 WebP-Bilder ersetzt (c1074b9, Ankheg jetzt 256×256). UX10-01 (Mehr-Menü als Panel über fester Leiste, Escape/Tipp daneben schliesst), UX10-02 (Punkte 32 px mobil/Touch, Name «Zauberplatz Grad 1: 1 von 4, verfügbar» + aria-pressed), UX10-03 («Blutig»: nur Verlaufsflächen dunkle Schrift auf #FF7B7B→#E34C54). UX10-04 war mit OFFLINE-15 erledigt, UX10-05 mit den Texten. **PO 30.11.: alle 5 Regelbefunde C02-19 bis C02-23 übernommen** (Ringer, Giftdolch, Blitzspeer, Glücksklinge 1W3 Wunschladungen, Schwurbogen), Wortlaut gegen SRD 5.2.1 geprüft; Blitzspeer SRD-getreu (statt Angriffswurf; auch das Ziel rettet). PR #66 (`claude/aufraeumen` → main) inzwischen gemergt (siehe Stand 1.12.). **PO 30.11.: fc-marke B02 vergleicht PNG-Icons per Bildpunkt** (Linux-zlib komprimiert anders, Bilder identisch).

**Stand 30.11. (Abend), Feinschliff** auf Zweig `claude/feinschliff` (PO: bis zum Spielabend säubern, glätten, optimieren – keine neuen Funktionen): UX09-01 aktiver Held vor «Erschaffen»; UX09-03/04/06/07/08 (44-px-Ziele, ≤380 px bleibt kompakt wegen B-18; «Neuer Zug» umrandet; Beitreten vor Erstellen; Mehr-Menü in drei Gruppen; Zauberfilter zweizeilig; --muted statt --faint); Bogenreiter bleibt nach Wechsel sichtbar und nicht unter ↶ (`mnavReveal`); Hilfe-Verweis «Zusätzliche Würfel von Verbündeten». UX09-05 (Umfärben «Auswahl offen») bewusst nicht – Warnung nicht sicher von normaler Auswahl unterscheidbar. UX09-02 offen bis reproduzierbar. **Zurückgestellt:** Anführungszeichen vereinheitlichen (App überwiegend „…“, 648 Stellen, davon 470 Abenteuer; 117 Teststellen) – nur auf PO-Wunsch. **PO 30.11.: WebKit-Linux in «Browser prüfen» vorerst lassen** – jedes Mal andere Suiten rot (Würfel, Zugleiste, Überdeckung, GK04/05), WebKit macOS und Firefox grün; nur Testumgebung, App nicht betroffen. Lokale Nachstellung scheiterte (WebKit-Download hing). Wieder aufgreifen, falls WebKit macOS rot wird oder am Spielabend iPhone-Probleme auftreten.

**Stand 1.12.: Veröffentlicht als 1.9.70** (PR #66 mit Pendenzen 1–3 und Feinschliff, Merge 3e5f8cf, PO-«ja» 30.11.). Vor dem Merge alles grün: Gesamttest (Linux) mit allen Suiten, «Browser prüfen» inkl. WebKit Linux und macOS, echter Tisch. CI-Skript-Fehler behoben (tests.yml: grep unter pipefail liess den Gesamttest ohne rote Suite scheitern). WebKit macOS startet manchmal nicht («job was not acquired by Runner», kein Mac frei) – das ist kein Testergebnis: nur den Job neu starten (`gh run rerun <id> --failed`). Hausputz auf Zweig `claude/hausputz`: GitHub-Actions auf Node-24-Versionen (upload-artifact v6, download-artifact v7, configure-pages v6, upload-pages-artifact v5 – lässt Dateien mit Punkt am Anfang weg, www/ hat keine –, deploy-pages v5, action-gh-release v3); `build.yml` läuft nur auf main, wird also erst mit dem nächsten Release echt geprüft.

**Stand 1.12., Rückmeldungen Manu (Tisch runde-egkknurv), PO: «alle umsetzen»** – Zweig `claude/rueckmeldungen` (baut auf `claude/hausputz` auf): (1) Attribute «4W6 würfeln» (sechsmal 4W6, tiefsten streichen, Werte frei verteilen; höchste zuerst auf Klassen-Hauptattribute; `ch.rolled`); «Gewürfelt / frei» heisst jetzt «Frei eingeben». (2) Startausrüstung im Schritt Ausrüstung: Paket A/B(/C) oder Gold je Klasse (SRD 5.2.1, Erweiterungsklassen wie HX_START) und Hintergrund (Paket oder 50 GM), je Quelle einmal (`ch.startKit`); rk/bw/fk/ma ohne Daten → Hinweis «mit der SL absprechen». (3) Sprachen als Auswahlknöpfe über dem Textfeld (gespeichert bleibt `ch.languages`). (4) **PO 3.12. (Manu = PO), Paket «Gezeichnet für alle» – Grundsatz: keine eigenen Fähigkeiten, die verdecktes Wissen (TP-Schwellen von Gegnern) voraussetzen.** Vollstrecker (alle Pfade): angeschlagen = in diesem Kampf schon selbst mit einem Waffenangriff getroffen (SL bestätigt). Scharfrichter: Präziser Schnitt → Henkersschlag (1× pro kurzer Rast, ab 18 2×, angesagter Waffenangriff kritisch ab 18); die Zwischenstände Blutspur/Gezeichnet-als-Pfadmerkmal sind wieder weg. Kampfblick (7) = Vorteil auf Initiative. Endurteil (20) = nach drei eigenen Treffern. Fluchklinge: Jagdende (18) nach eigenem Treffer, +2 statt +3 Fluchwürfel; Letztes Urteil (18) über 50 TP → 6 Fluchwürfel psychisch (CHA-RW halbiert). Prüfung aller eigenen Klassen/Völker 3.12.: sonst keine solchen Merkmale. dev58 rechnet alles über `tests/regelaenderungen-po.json` (je Paar mit Grund) zurück. (5) ⓘ je Aktion im Aktionsmenü (Standardaktionen eigener Text, sonst Merkmals-/Zaubertext). (6) **PO 3.12.: Rückmeldungen nicht zurückstellen** – echte Ja/Nein-Knöpfe statt Browser-«OK/Abbrechen» werden umgesetzt (siehe Commits «Ja/Nein»).

**Feste Pendenzen (PO 29.11.) – alle drei erledigt und mit 1.9.70 veröffentlicht:**
1. **Altlasten entfernen:** Kompatibilität alter Tisch-Protokolle (hpProtocol 5/6, Alt-IDs/hpLegacyAbsent), alter localStorage-Speicherweg (lsSet/lsExternal/extMerge ausser about:blank-Fixture), abgeschaltete Einzelkopie (hbdb:/hb_pend:, pendMark). Nur mit vollem Gesamttest; vorher PO bestätigen lassen, was genau weg darf.
2. **Code formatieren:** Prettier o. ä. nur für Code-Dateien (nicht pics/mobpics/scenes/subpics/assets/Daten), ein rein mechanischer Commit, Verhalten unverändert (Gesamttest + identische Prüfungen).
3. **Texte und UX einbauen:** 118 ChatGPT-Vorschläge als Korrekturliste, Texte selbst im freigegebenen bildhaften Stil schreiben; 51 parserrelevante Texte mit Vorher/Nachher-Mechanikvergleich, 5 Regelbefunde einzeln vom PO entscheiden lassen; 2 WebP-Ersatzbilder; UX10 vor UX09 – priorisiert nach dem, was am Spielabend gestört hat. Plan: `archive/claude-content-dev198:_rueckgabe/ARBEITSPLAN.md`.
- WebKit-Linux («Browser prüfen»): wechselnd rot, vom PO am 30.11. zurückgestellt (siehe Stand Feinschliff); danach drei Läufe in Folge grün (30.11./1.12., zuletzt auf 9c0f2d0).
- RC1 erst nach bestandenem Spielabend, integriertem Gesamttest und PO-Freigabe.

Berichte und Historie: `berichte/`, Git-Log, `archive/*`-Zweige. Nur bei Bedarf lesen.
