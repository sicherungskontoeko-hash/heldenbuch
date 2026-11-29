# Datei- und Funktionsreferenz (quelle/*.js)

Erste Kommentarzeile jeder Datei (automatisch extrahiert) und Grösse. Zentrale Funktionen siehe 03.

| Datei | Bytes | Zweck (Kopfkommentar) |
|---|---:|---|
| `adv-krug.js` | 243035 | Eingebautes Abenteuer „Das Wirtshaus zum letzten Krug“ – erzeugt mit abenteuer/krug/krug-gen.js, nicht von Hand ändern. |
| `adv-machtader.js` | 85626 | Eingebautes Abenteuer „Die Machtader“ – erzeugt aus dem Abenteuerbuch (gen.js), nicht von Hand ändern. |
| `adventure.js` | 47176 | ---------- Abenteuer: fertige Abenteuer am Tisch leiten ----------    Kapitel und Szenen mit Vorlesetext, Hinweisen für die Spielleitung, Proben, Kämpfen u |
| `app.js` | 267429 | ==== Heldenbuch – Oberfläche ==== |
| `appboot.js` | 5067 | ==== Nur Android-App: holt neue Versionen selbst von der Web-App (GitHub Pages) ====    Ablauf: Beim Start läuft die neueste gespeicherte Version (oder die |
| `appnet.js` | 16321 | ==== Heldenbuch als eigenständige App: Speicher auf dem Gerät + Online-Tisch über MQTT (WebSocket) ====    Wird nur in der App-Version eingebunden (nicht |
| `assets.js` | 1309675 | Bilder (aus "Heldenbuch Plus", eigens erzeugt), als WebP eingebettet |
| `calc.js` | 55790 | ==== Rechenkern: alle abgeleiteten Werte eines Charakters ==== |
| `chronik.js` | 17671 | ==== Abenteuerverfolgung: Chronik der Spielleitung und Ansagen der Spieler ====    Chronik: schreibt auf dem Gerät der Spielleitung automatisch mit, was pas |
| `claudebr.js` | 20671 | ==== Claude-Brücke: Werkzeuge, mit denen Claude Desktop das Heldenbuch liest und für die Spielleitung steuert ====    In der PC-App reicht electron/main.js |
| `crests.js` | 2669 | Klassen-Wappen als Strichzeichnungen (eigene Gestaltung), Rahmen 64×64 |
| `data.js` | 75262 | HTML-Maskierung: ganz vorne, weil auch Dateien vor app.js beim Laden Markup bauen |
| `ddbimport.js` | 50159 | ==== Import: Charakterbogen-PDF von D&D Beyond → Held ====    D&D Beyond exportiert ein ausfüllbares PDF. Die Werte stehen in den Formularfeldern (/T = Fe |
| `dice3d.js` | 69927 | ==== Würfel: räumliche Würfel (SVG, ohne Bibliothek), 10 Designs + Klassik + Spielleitung, eigene Effekte, Geräusche ====    Leistung: pro Würfel höchs |
| `effects.js` | 14589 | ==== Effekt- und Dauer-Tracker (P05): Rundendauer, Rettungswurf-Erinnerungen, Ablauf ==== |
| `encounter.js` | 45444 | ==== Gegner- und Begegnungsmanager (P06) ==== |
| `explain.js` | 6269 | ==== Erklärbare Berechnungen und Nachbessern nach dem Wurf (P07) ==== |
| `extra.js` | 107128 | ==== Heldenbuch-Erweiterung: Gegenstände, Inventar, Begleiter, Bestiarium, Spielleitung, Stufenaufstieg ==== |
| `flavor.js` | 10518 | ==== Beschreibungen: Klassen, Unterklassen, Völker, Hintergründe (eigene Texte) ==== |
| `hbclasses.js` | 92932 | ==== Heldenbuch-Erweiterung: eigene Klassen und Völker (überarbeitete, spielbare Fassung) ==== |
| `help.js` | 14147 | ==== Kontexthilfe: kleine „?“-Knöpfe mit Erklärungen ==== |
| `hilfe.js` | 7602 | ==== Hilfe-Stufe: wie viel die App erklärt, mitzählt und nachfragt (Einsteiger · Standard · Erfahren) ==== |
| `info.js` | 22419 | ==== Erklärkarten im Heldenbau: kleines ⓘ rechts an Auswahlen, Karte mit Text und „Wählen“ ==== |
| `initcall.js` | 2616 | ---------- Kampfstart: grosses Fenster „Würfle Initiative“ und optional nur einige Helden auswählen ---------- |
| `items2.js` | 33403 | ---------- Weitere magische Gegenstände aus dem SRD 5.2.1 (eigene deutsche Kurzfassung) ----------    Felder wie in MAGIC_ITEMS: r = Seltenheit, att = Einst |
| `kbuch.js` | 13990 | ==== Kampagnenbuch: Personen, Orte und Aufträge (Reiter im Chronik-Fenster) ====    Je Buch (Abenteuer, Tisch oder «Ohne Abenteuer», wie die Chronik) in l |
| `levelup.js` | 10262 | ==== Stufenaufstieg-Assistent: 1. Aufstieg (Klasse, TP) · 2. Das ist neu (Merkmale + was sich verändert) · 3. Jetzt entscheiden ====    Drei Schritte: Vor |
| `loot.js` | 9576 | ---------- ✦ Beute würfeln nach Herausforderungsgrad (eigene Tabellen) ----------    Quelle: besiegte Gegner des laufenden Kampfs (sonst alle Gegner, sons |
| `mechanics.js` | 16157 | ---------- Abläufe mit Zwischenschritt (Regeln wie am Tisch) ----------    1. Zustände durch Rettungswurf (Person festhalten, Betäubender Schlag, Packen � |
| `mobedit.js` | 11348 | ---------- Eigene Monster: Editor im Bestiarium ----------    Gespeichert in localStorage „hb_mobs“ (nur auf diesem Gerät, teilbar als Text). Schlüssel |
| `mobfx.js` | 10335 | ---------- Gegner-Fähigkeiten im Kampf: Aufladung (W6), legendäre Aktionen und Widerstände ----------    Liest die Merkmale aus dem Bestiarium (Text „Fe |
| `mobpics.js` | 1668363 | ---------- Monsterbilder (aus Manus Bilderbogen ausgeschnitten, 96 px hoch, WebP; ersetzte Bilder 256 × 256 px) ---------- |
| `mobsaves.js` | 5413 | ---------- Rettungswürfe der Monster (STÄ, GES, KON, INT, WEI, CHA) aus dem SRD 5.2.1; nur Gegner ohne Eintrag brauchen den Bonus von Hand ---------- |
| `monsters2.js` | 28397 | ==== Bestiarium II: weitere SRD-Kreaturen, typische Fundorte und Stufenempfehlung ====    Werte nach dem SRD (deutsche Kurzfassung). Format wie BESTIARY: [Na |
| `pflege.js` | 9644 | ==== Pflege: Speicher absichern, Sicherung nach dem Spielabend anbieten, Stolpersteine sammeln ==== |
| `pics.js` | 2352956 | ==== Auswahlbilder für Klassen, Spezies und Hintergründe (Erschaffen und Infokarte), Abenteuer-Cover, 420 px breit ==== |
| `randenc.js` | 8972 | ---------- Zufallsbegegnung auf Knopfdruck ----------    Fundort + Gruppe (Anzahl/Stufen) + Schwierigkeit → ausgewogene Begegnung nach dem EP-Budget (SRD 5 |
| `rules.js` | 63397 | ==== Regelkern: Regeloptionen, Durchsetzung, Einmal-pro-Zug, Ziele, Zugbeginn, Validierung, Migration ==== |
| `savedmg.js` | 3270 | ---------- Schaden mit Rettungswurf des Ziels: erst den Ausgang klären, dann würfeln ----------    Zauber (Feuerball, Heilige Flamme …), andauernde Zaube |
| `scenes.js` | 2105799 | Stimmungs-Hintergrundszenen – komprimierte WebP, offline |
| `search.js` | 16580 | ==== Globale Suche (P02): Zauber, Talente, Fähigkeiten, Gegenstände, Regeln, Monster … ==== |
| `slhelfer.js` | 13816 | ==== Claude als Helfer der Spielleitung ====    „Lage für Claude“: fasst Abenteuer-Szene, Gruppe, Kampf und letzte Würfe als Text zusammen – zum Kopi |
| `spelldata.js` | 7609 | ==== Strukturierte Zauberwerte (Grundwürfel, Steigerung, Angriff/Rettungswurf, Schadensart) ====    n×W s am Grundgrad · up = +Würfel pro höherem Grad � |
| `spellflav.js` | 47695 | ==== Zauberbilder: wie man sich das Wirken vorstellt (eigene Texte, keine Regelwirkung) ==== |
| `spells.js` | 37681 | ---------- Zauber (Auswahl aus dem SRD 5.2.1, eigene deutsche Kurzfassung) ----------    id: [Name, Originalname, Grad, Schule, Klassen, Zeitaufwand, Reichwe |
| `spells2.js` | 54949 | ---------- Weitere Zauber aus dem SRD 5.2.1 (eigene deutsche Kurzfassung) ---------- |
| `stand.js` | 10483 | ==== Spielstand: Zusammenfassungen der Spielabende, damit ein neuer Chat mit wenig Tokens weitermachen kann ====    Je Buch (wie Chronik und Kampagnenbuch) i |
| `subpics.js` | 2153716 | ==== Unterklassen-Bilder (aus den Bildbögen geschnitten, 280 px, WebP) ==== |
| `subs.js` | 13777 | ==== Zusätzliche, selbst erfundene Unterklassen für die SRD-Klassen (✦ = eigene Erfindung, kein SRD) ==== |
| `subs2.js` | 43941 | ==== Weitere eigene Unterklassen (✦ Heldenbuch-Erfindungen, eigene Mechanik und eigene Texte) ==== |
| `theme-fx.js` | 20734 | ==== Stimmungen: kräftige Verzierungen, Licht-Ebenen und Reaktionen auf kritische Würfe ==== |
| `theme.js` | 23097 | ==== Stimmungen: ändern nur das Aussehen (Farben, Schrift, Hintergrund-Effekt), nie die Funktion ==== |
| `turn.js` | 76362 | ==== Zugleiste: Aktion, Bonusaktion, Reaktion, Bewegung + Favoriten (P01/P03) ==== |
| `ux.js` | 11064 | ==== Bedienkomfort: Rückgängig (P04), Bestätigungen, automatisches Seitenlayout ==== |
| `vault.js` | 21209 | Fablecrown Vault – Kern (Stufe V2: zwei Geräte, Kopplung, Widerruf, Verlauf, Löschmarken; nur gegen lokalen Prüfserver).    Ende-zu-Ende verschlüsselt |
| `vaultui.js` | 17585 | Fablecrown Vault – Einbindung in die App (Stufe V2). Ohne eingerichteten Dienst vollständig inaktiv: kein Knopf,    kein Netzverkehr. Der echte Dienst (V3 |
| `verlauf.js` | 4436 | ==== Würfelverlauf: jeder Wurf bleibt nachlesbar – Helden, Kreaturen, Mitspieler; auf dem Gerät gespeichert ==== |
| `vfx.js` | 12317 | ---------- Effekte: Einstellungen, Leistung und Budget (Visual Effects 2.0, Schritt 1) ----------    Gespeichert nur auf diesem Gerät unter hb_vfx (JSON), n |
| `vfxspiel.js` | 10087 | ---------- Spielereignisse sichtbar machen (Effekte 2.0, Schritt 2) ----------    Nur bestätigte Änderungen am eigenen, aktiven Helden: commit() meldet den |
| `vfxton.js` | 5974 | ---------- Ton für Spielereignisse und Hintergrundgeräusche (Effekte 2.0, Schritt 3) ----------    Eigene Schalter, beide standardmässig aus: «Spielgerä |
| `vfxui.js` | 4137 | ---------- Kleine Bedien-Animationen (Effekte 2.0, Schritt 4) ----------    Nur Deckkraft und Verschiebung, kurze feste Dauern, kein «transition: all», kei |
| `welcome.js` | 3179 | ---------- Willkommen: beim ersten Start den eigenen Namen eingeben (kein Konto, kein Passwort) ---------- |
| `wuerfel3d.js` | 50477 | ---------- Artefaktwürfel v5 (nur Optik) ----------    WebGL-Darstellung einzelner Würfel mit echten räumlichen Ornamenten je Set, alle 12 Sets, W4 bis W1 |

## Weitere Verzeichnisse
- `quelle/shell.html`: HTML-Grundgerüst und gesamtes CSS. `quelle/marke/`: Logo-Original, Icon-Generator `icons.py`, Teilen-Bild. `quelle/fonts/`: Schriften (OFL).
- `quelle/abenteuer/`: Generatorquellen der Abenteuer (Machtader, Krug); daraus `adv-*.js` und `*.heldenbuch.json`. Nach Änderung Generator ausführen, generierte Dateien nicht von Hand ändern.
- `quelle/tests/`: Node- und Playwright-Tests, `run-all.sh`, Fixtures. `quelle/tools/`: `vault-mock.js`, `messung.js` (Leistungsmessung).
- `electron/`, `android/`, `capacitor.config.json`, `package.json`: Plattformen. `.github/workflows/`: CI. `berichte/`: Prüf- und Entscheidungsberichte.
