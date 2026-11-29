# Softwarearchitektur

## Grundprinzip
- Vanilla JavaScript, keine Frameworks, kein Bundler. Alle Module sind globale Skripte, die `quelle/build.sh` in **fester Reihenfolge** (Array `FILES`) hintereinanderhängt und zusammen mit `shell.html` (HTML + gesamtes CSS) zu **einer HTML-Datei** `quelle/index.html` macht. Reihenfolge = Initialisierungsreihenfolge; `app.js` ist zuletzt und startet die App (IIFE am Dateiende: Laden, `vaultInit`, `render`, `connectDb`).
- Bilddaten liegen als Base64 in `pics.js`, `subpics.js`, `scenes.js`, `assets.js`, `mobpics.js` (eigene `<script>`-Blöcke, Latin-1).
- `quelle/build_app.py` erzeugt daraus `quelle/app/www/` (PWA: `index.html`, `manifest.webmanifest`, `sw.js`, Icons, `version.json`). Diese `www` ist Inhalt für Capacitor (Android) und Electron. **Achtung:** Der Ordner `www/` und `Heldenbuch.html` im Repository-Wurzelverzeichnis sind historische Altartefakte (alter Name im Manifest, Master-Audit MA68-20); massgeblich ist der CI-Build.
- Neue Datei einbinden: in `build.sh` (`FILES`) **und** `build_app.py` (`scripts`) an passender Stelle vor `app.js` eintragen.

## Zustand und Rendering
- Globaler Zustand `S` (`app.js`): `S.chars` (Helden nach ID), `S.hb` (Hausregeln), `S.cur` (aktueller Held), `S.view`, `S.modal`, `S.combat`, `S.camp` (Raum), `S.log`, Pending-Objekte (`S.hitPend`, `S.healPend`, …).
- `render()` baut die aktuelle Ansicht als HTML-String und setzt `innerHTML`. Teilaktualisierungen über eigene Funktionen (`paintSave`, `boxHtml`, Prompts `orbPrompt`).
- **Alle Aktionen** über `data-act="name" data-arg="…"` und das Objekt `XA` (definiert in `extra.js`, erweitert per `Object.assign(XA, {...})` in vielen Modulen) bzw. die lokale Aktionstabelle in `app.js`. Dispatcher: `app.js` (`XA[act](t, arg, path, ch)`). `data-confirm="Text"` → Bestätigungsdialog (`ux.js`). Undo/Redo: `ux.js` (`undoBefore`), `commit()` speichert und rendert.
- **Sicherheit:** jeder dynamische Text ins HTML nur über `esc()`. Test `tests/sicherheit.test.js`.

## Regelkern
- `calc.js`: `derive(ch, hb)` berechnet alle abgeleiteten Werte (Stufen je Klasse `lv(id)`, Modifikatoren `mod`, ÜB `pb`, RK, TP-Max, Angriffe, Ressourcen `res[]` mit `reset:'short'|'long'`, Optionen `optSets`, Bewegungsrate). `rollExpr(expr)` Würfelausdrücke («2W6+3»).
- `data.js`: Grunddaten (u. a. `CLASSES`, `SPECIES`, `BACKGROUNDS`, `FEATS`, `WEAPONS`, `ARMOR`, `COND`). `hbclasses.js`: eigene Klassen (Erweiterung), `RUNES` u. a. `subs.js`/`subs2.js`: Unterklassen. `spells.js`/`spells2.js`: Zaubertexte (`SPELLS`), `spelldata.js`: strukturierte Zauberwerte `SPELL_DATA` (Rechengrundlage), `spellflav.js`: Flavour. `items2.js`/`extra.js`: Gegenstände (`MAGIC_ITEMS`), Begleiter (`COMPANIONS`). `monsters2.js`: Bestiarium (`BESTIARY`).
- Definitionen finden: `grep -n "^const NAME" quelle/*.js`.
- `rules.js`: Validierung (`validateChar`, `validHb`, `charShapeErrors`), `canAct`, Heilung (`healPrompt`), Folgezauber `FOLLOW`, Regeloptionen `rule(...)`.

## Aktionsökonomie und Kampf
- `turn.js`: Zugzustand `ch.play.turn` (a/b/r/Angriffe/Bewegung), `turnReset`, `tSpend(ch, 'a'|'b'|'r'|'f', label)` prüft Handlungsfähigkeit, eigenen Zug und Budget (streng/locker über `rule('strict')`). Fähigkeitsliste `FEAT_ACTIONS` (id, cost, when, run), Zugleiste `tUse` → `kind:…`-Zweige. `featureCost(text)` leitet Aktionsart aus Text ab (Altlast; für Klassenoptionen jetzt `optAct`).
- `encounter.js`: Kampf am Tisch, Gegner, Treffer an Helden (`npcHit`, `hitPrompt`, `XA.hitApply`, Warteschlange `S.hitQ`/`hitFlush`), Proben anfordern.
- `effects.js`: laufende Effekte mit Dauer/Ziel, Zustandsabgleich `effSyncMine` (Herkunft `P.effOwn`, MA68-11).
- `mechanics.js`, `savedmg.js`, `explain.js`: Zusatzeffekte, Rettungswurf-Schaden, Rechenweg.
- `extra.js`: Gegenstände (`itDrink` u. a.), Klassenoptionen (`optUse`, `optAct`, `optCost`, `optDice`, `OPT_RES`), Rast `doRest`, SL-Geschenke.

## Speicherung, Import, Migration
- localStorage `heldenbuch` = `{v:2, chars, hb, cur}`; `lsSet(keys)` schreibt nur genannte Datensätze und prüft per Zurücklesen; `persist(kind,id)` (kind `c`=Held, `h`=Hausregel) → localStorage + ggf. Claude-Datenbank (`DB`) + `vaultMark`. Mehrtab: `lsExternal` + Drei-Wege-Merge `merge3`/`extMerge` (FC68-01).
- Weitere Schlüssel: `heldenbuch_*`, `hb_*` (u. a. `hb_vault`, `hb_resume`, `hb_sample_done`), `hbdb:*` (lokale Datenschicht `appnet.js`).
- Import zweistufig: `importPlan(text)` prüft alles ohne Änderung, `importJson` übernimmt; kein Teilimport. Normalisierung/Migration: `normChar` → `migrateChar`. Export: `exportData`, «Alles sichern» inkl. `backupExtras`.
- Beschädigte Helden werden isoliert (`S.broken`), nie still verworfen.

## Multiplayer
- `appnet.js`: `HbMqtt` (WebSocket-MQTT zu öffentlichen Brokern, mehrere Broker), `hbDoc`-Datenschicht (gleiche Form wie Claude-Datenbank), Raumschlüssel aus Raumcode, Ende-zu-Ende-Verschlüsselung der Nachrichten (`hbSeal`), grosse Nachrichten gestückelt. Vertrauensmodell: alle im Raum gelten als vertrauenswürdig.
- Tischlogik in `app.js` (Kampf, Spieler, SL), `encounter.js`, `initcall.js`, `slhelfer.js`.

## Vault (inaktiv)
- `vault.js` (Kern, Web Crypto: HKDF-SHA-256, AES-GCM-256, AAD vid|oid|schema|rev, If-Match-Revisionen, Warteschlange, Konflikte, Löschmarken, Verlauf, Kopplung, Widerruf), `vaultui.js` (Dialog, nur aktiv wenn `FC_VAULT_URL` gesetzt), `tools/vault-mock.js` (lokaler Prüfserver = API-Vertrag). Doku: `berichte/VAULT_V0_ADR.md`, `VAULT_V2.md`.

## Grafik, Würfel, Offline
- `dice3d.js`, `wuerfel3d.js`: 3D-Würfel (Canvas/WebGL, eigene Engine, keine externe Bibliothek), `vfx*.js`: Effekte/Ton, `theme*.js`: Stimmungen.
- Offline: Service Worker aus `build_app.py` (`sw.js`, Cache `heldenbuch-…`). Bekannter Mangel MA68-19 (cacht Fehlerantworten, HTML-Fallback für alle Requests).
- Electron: `electron/` (main.js, preload, MCP-Brücke für Claude Desktop). Android: `android/` (Capacitor). CI: `.github/workflows/build.yml` (Builds + Release bei Push auf main), `browser.yml` (Firefox/WebKit, manuell).

## Kopplungen – Vorsicht bei Änderungen
- Feld-/Strukturänderungen an Helden: `validateChar`, `charShapeErrors`, `normChar`/`migrateChar`, Import/Export, Mehrtab-Merge, Vault, Tisch-Payload (`appnet`/`app.js`) und Tests betroffen.
- `derive()` wird überall aufgerufen; Fehler dort brechen alle Ansichten. Ressourcen-Schlüssel (`res[].k`) sind gespeicherte Daten.
- Texte werden teils **geparst** (`featureCost`, `optDice`, Zauber-Regex als Fallback zu `SPELL_DATA`): Textänderung kann Mechanik ändern (Textaudit-Hinweis!).
- `build.sh`-Reihenfolge: spätere Dateien überschreiben/erweitern frühere (`Object.assign(XA, …)`).
- Speicherschlüssel, IDs von Klassen/Zaubern/Gegenständen, Ressourcen-Schlüssel nie ohne Migration ändern.
