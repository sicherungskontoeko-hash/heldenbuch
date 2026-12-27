# Fablecrown – Projektgedächtnis für Claude Code

Lies diese Datei zuerst. **Stand: 27.12.2026.** 1.9.101 (Umbau der eigenen Klassen und Völker) ist veröffentlicht. Auf `claude/charming-hopper-r3u97v` liegen die Behebung der Grossprüfung und «eigene Klassen auf Stärke A»; Veröffentlichung erst nach neuem PO-«ja» zur Änderungsliste. Bericht des Grossaudits: `GROSSAUDIT-1.9.99.md` auf `claude/grossaudit`. **Als Nächstes:** echter Spielabend (1 SL + ≥2 Spieler), danach Rückmeldungen auswerten (SL kopiert «Alle kopieren» aus 💬 Rückmeldung) und die Liste «Nach dem Spielabend». Arbeitszweige gehen von `main` ab (`claude/<thema>`), PR nach `main` erst auf PO-«ja». Die ausführliche Fassung dieser Datei bis 16.12. steht in der Git-Historie (`git log -- CLAUDE.md`).

## Produkt und Ziel
- Fablecrown (früher «Heldenbuch»): deutschsprachige, local-first Spielhilfe für D&D 2024 (SRD 5.2.1 + freigegebene Eigeninhalte «✦»). Am **echten Spieltisch**: 1 SL + 3–6 Spieler, Handy/Tablet zuerst, PC zweitrangig. Kein Konto.
- Leitsatz **«Gespielt wird am Tisch»**. Rangfolge: Datenintegrität → Zuverlässigkeit → schnelle, einfache Bedienung → Regeltreue → Wartbarkeit → neue Funktionen (praktisch keine). Kein Feature Creep, keine Enterprise-Architektur.
- Product Owner (PO): Manu. Antworte ihm auf Deutsch, kurz, direkt, kritisch; widersprich, wenn du anderer Meinung bist. Er hat ein begrenztes Kontingent: sparsam arbeiten, Tests im Hintergrund laufen lassen, keine langen Zusammenfassungen.

## Rollen
- **Claude:** Programmierung, Tests, technische Entscheide (vorschlagen, PO entscheidet).
- **ChatGPT:** Texte, Bilder, UX-Vorschläge, Audits/Grosstests (Paket: Quellcode per `git archive`, fertige App, `AUFTRAG_CHATGPT.md`). Alte Vorlagen im Zweig `archive/claude-content-dev198` (`_rueckgabe/`). Einbau nur nach PO-Freigabe.

## Verbote (immer)
- Kein Push/Merge auf `main`, kein Release, kein Deployment ohne ausdrückliches «ja» des PO. **Push auf main löst über CI ein öffentliches Release aus.** Feature-Zweige pushen ist ok.
- Keine Cloud-Infrastruktur, Konten oder Kosten. Vault bleibt lokal, `FC_VAULT_URL` leer (Vault V3 blockiert).
- Keine Mechanik-, Spielwert- oder Balanceänderungen ohne PO. Keine neuen Inhalte/Funktionen auf Verdacht.
- Technische Kennungen nie umbenennen: Speicherschlüssel `heldenbuch`, `heldenbuch_*`, `hb_*`, `hbdb:*`, IDs von Klassen/Zaubern/Gegenständen/Ressourcen, appId `ch.heldenbuch.app`, MQTT-Präfix/Salz, SW-Cache `heldenbuch-`, MCP-Name, Exportformat. Formatänderungen nur mit Migration und Freigabe.
- Testerwartungen nicht ändern, nur damit ein Test grün wird (veraltete Tests: begründen, Ziel weiter prüfen).
- Keine privaten Daten (z. B. D&D-Beyond-PDFs) ins Repo. Nichts als geprüft melden, was nicht ausgeführt wurde.
- Schweizer Rechtschreibung (ss, nie ß), kein «&» in Prosa/Marke, Anrede «du».

## Entscheide des PO (verbindlich)
**Tisch und Netz**
- Online-Tisch ist vertrauensbasiert (privater Raumcode, private Runden). In ANLEITUNG dokumentiert. SL ist, wer den Raum erstellt; «übernehmen» nur nach Rückfrage.
- A+-Grundsatz (SL-Gerät schreibt gemeinsame Tischdaten, lokale Charakterhoheit) akzeptiert, **A+-Umbau eingefroren** (`archive/aplus-dev185`, nicht reaktivieren). Ein aktiver SL, ein aktives Gerät je Charakter. Offline-Aufträge vormerken und am aktuellen Stand prüfen; SL-Wechsel manuell; bei Ablehnung Undo anbieten; inkompatible Versionen sperren; Gegnerlimit 300.
- R108-02 = A (SL-Autorität Kampflebenszyklus), R108-08 = A (gleichzeitige Effekte: Reihenfolge wählt, wer am Zug ist; bei Gegnerzug die SL; nie Nachrichteneingang). QA-01/MAX-02/MAX-03 = B (TP-Journal, kausale Projektion, segmentiertes Journal). R108-06 = B (persistente Schreibabsichten/IndexedDB). R108-05-Grenzfall (Alt-Journale vor dev.123) nur dokumentiert.
- Nur noch **Tisch-Protokoll 7**; gespeicherte Abschlüsse mit 6 werden beim Lesen auf 7 gehoben. Modus ohne Tisch-Transaktionen bleibt nur für die Testfassung `index.html` (DB = null) und Test-Attrappen.
- GK05-T08 = B: begonnener Angriff/Schadensdialog darf nach Zugwechsel abgeschlossen werden; neue Angriffe gesperrt.
- **15.12. «SL soll das machen, Spieler geht das nichts an»:** Gegner sind Sache der SL. Spieler sehen keine Gegner-TP. Mit SL am Tisch trägt ein Spieler keinen Schaden an Gegnern ein, sondern schickt eine Anfrage; Rettungswürfe von Gegnern würfelt die SL.
- **24.12.:** Das gilt auch für Zustände («Person festhalten» usw.): Der Spieler wählt nur das Ziel, die SL würfelt den Rettungswurf und trägt ein. Ebenso Umwerfen, Untote vertreiben und die Folgewirkung von Geisterwächter (NT-66/67).
- **24.12. Vereinfachungen V1–V7 («los»):** Flächenzauber: Gegner ankreuzen (`areaPick`), SL bestätigt alle Ziele eines Zaubers mit einem Tipp (`dmgReqGroup`/`dmgReqAll`, «Einzeln» bleibt); Tischkopf im Kampf eine Zeile mit «⋯» (`campHeadPaint`); «Weiter» schliesst einen laut RK klaren Fehlschlag ab; gewürfelte Beute steht gleich im Formular (`lootToForm`); Planer nach dem Einsetzen leer (`encReset`); «Kampf beginnen» öffnet die Gegnerwahl; Probe ohne Auswahl gilt für alle (Rettungswürfe nicht, dort hängt Schaden dran). V8 (Rast-Menü) und V9 (Heldenbau) erst nach dem Spielabend.
- Neue Felder im Spielerdokument sind für ältere Versionen unsichtbar (bisher `prof`, `give`, `rest`, `av`, `nq` mit `sv`/`p`/`c`, `sl` für die SL ohne Helden, `reck` tollkühner Angriff). Neue Felder brauchen Versand (`meDoc`) **und** Empfang (`playerDoc`, `take(...)`). Gemischte App-Versionen: nur Hinweis, keine Sperre.
- Nicht umgesetzt (PO «nicht einbauen»): Online-Anzeige je Spieler für die SL (bräuchte neues Netzfeld). Bewusst nicht: Raumcode mit Umlauten/Kürzung (bestehende Codes brächen).

**Regeln und Spiel**
- Regeln nach D&D 2024 / SRD 5.2.1; 2014er-Befunde werden abgelehnt. Bewusste Abweichungen entscheidet der PO, sie stehen hier: **Riesenadler bleibt als Tiergestalt wählbar** (24.12.; im SRD kein Tier).
- **25.12. (PO «alle Fragen gemäss Empfehlung»):** Alleskönner des Barden zählt nicht für die Initiative; Resistenzen, Immunitäten und Verwundbarkeiten der Bestiarium-Gegner stehen aus dem SRD in `MOB_DMG` (mobsaves.js; Banshee, Ork, Drow, Duergar, Echsenmensch und Kriechende Klaue stehen nicht im SRD, dort gilt der Freitext); Magierrüstung stellt die RK beim Wirken um (`play.mageCast`, endet mit der langen Rast, von Hand gesetzt bleibt sie); «Gültiger Auslöser …?» entfällt mit SL am Tisch (`slAtTable`); Ermächtigte Hervorrufung (NT-77) bleibt. Erst nach dem Spielabend: RK von Tiergestalt und Mönch, Ende von Segnen bei Mitspielern mit der Konzentration.
- **25.12. Umbau eigener Klassen, Unterklassen und Völker («baue alles um», Ziel «etwas A, noch nicht S»; am 26.12. zur Veröffentlichung freigegeben):** Vollstrecker: das Urteil wächst mit jedem eigenen Waffentreffer am selben Ziel (`hxJudgeSteps`), die App zählt je Kampf und Ziel (`play.hxHits`) und wählt die Stufe vor; «Letzter Widerstand» 1× je kurzer Rast Fehlschlag → Treffer (`hxSure`). Bollwerk: Abfangen + ÜB, selbst nur die Hälfte (Lebenswacht ab 6 nichts), «Wachthieb» ab 5. Gedankenformer «Nachhall», Fadenlenker 1W10/1W12, Maschinist ohne «Laden», Mimik «Vertrautes Gesicht», Hainhüter «Wurzelgriff», Golem aus Lehm «Langer Arm», Brachar «Vierarmiger Griff», Oculi «Vorausblick» 1W6. Gedämpft: Hain (Frühling heilt nur bis zur Hälfte der TP), Mykori (Sporenwolke höchstens zwei Ziele). Alle Paare alt/neu mit Grund in `tests/regelaenderungen-po.json` (neue Paare stehen dort vorn, sonst greifen ältere Ersetzungen zuerst); Suite `klassen-umbau`.
- **26.12. Korrekturen nach der Neubewertung («machen»):** Fallen setzen bis zum Ende des nächsten Zuges fest, Feldtechniker höchstens eine Falle pro Zug; Fluchmarke ab 11 zwei Fluchwürfel; Waffenmodifikation ab 14 3W6.
- **26.12. Eigene Klassen auf Stärke A («ich will sie anpassen bis ihr Stärkelevel A ist»), Völker so lassen:** Ziel A gegenüber Kämpfer, Barbar, Hexenmeister auf Stufe 3/5/11/17, nicht S. Neuer als die Zeilen darüber: Bollwerk Wachthieb ab 1 mit Abfangwürfel (ab 11 zwei) und Kampfstil, «Feste Stellung» ohne Aktion; Formwandler Kampfstil, Klinge ab 17 drei Würfel, Mimik «Vertrautes Gesicht» ab 3; Gedankenformer 1W10 und 3–7 Psionikpunkte; Fadenlenker «Gespannter Faden»; Vollstrecker Nachsetzen mit zweitem Urteil, Schwung ÜB-mal, Druckpunkt ohne Würfelverzicht; Seuchenträger Befall ab 11 zwei Würfel; Runenmeister Gleitschrift und Sternenschrift je kurzer Rast; Blutweber Schnelle Gerinnung ÜB + KON; Fluchklinge Fluchmarke je kurzer Rast; Maschinist «Überladene Geschosse» ab 11, Falle unter einer Kreatur löst sofort aus, Waffenmodifikation ab 3 (ab 6 2W6), Schwarm zwei Drohnen. Alle Paare in `tests/regelaenderungen-po.json`, Suite `grosspruefung`.
- **27.12. Flavour-Durchgang der eigenen Klassen («wenn du die Sachen … unlogisch findest und nicht zur Grundidee passen, alle ändern»):** Der Seuchenträger trägt eine echte (magische) Seuche. Unterklassen (IDs bleiben): `spread` Pfad des Schwarmträgers (gelenkter Seuchenschwarm, keine Wolke), `decay` Pfad der Fäulnis, `defile` Pfad des Siechtums (Krankheitszeichen schwächen; «Schwache Glieder» kostet den Seuchenschaden nicht mehr, `hxSkip` nur noch für Altstände). Schwarmkunst des Fadenlenkers: aus rotem Faden geknüpfte Falter, Spinnen, Wespen (nicht Insekten/Sporen). Schattenjäger ab 10: neben eine Kreatur, nicht ins helle Licht. Bannrichter «Einspruch» statt «Urteil» (Vollstrecker). Bild von `hxblight-spread` zeigt noch eine Wolke (neues Bild über ChatGPT). Flavour- und Unterklassentexte (`flavor`, `desc`) gehören als Paar in `textkorrekturen-p3.json`, alles andere in `regelaenderungen-po.json`.
- **27.12. Bollwerk «du kommst an mir nicht vorbei» («er sollte zwingen, dass der Gegner ihn angreifen muss», aber zeitlich begrenzt und nicht übermächtig):** Herausforderung: Bonusaktion, WEI-Rettungswurf; misslungen muss das Ziel eine Runde lang auf das Bollwerk losgehen und alle Angriffe gegen es richten (nicht in offensichtliche Gefahr; Zauber und Fähigkeiten ohne Angriffswurf bleiben frei; andere nur mit Nachteil). Jede Runde ein neuer Rettungswurf. «Kein Vorbeikommen» ab 3: Treffer mit Gelegenheitsangriff setzt die Bewegungsrate bis Zugende auf 0 (`d.hxStop`, Hinweis im Schadenseintrag). Zorniger Gegenschlag auch, wenn der Herausgeforderte das Bollwerk verfehlt.
- **26.12. Gabe und Kehrseite der zwölf eigenen Völker («ja, bau die zwölf Paare … ein»):** Grundsatz des PO: Ein Nachteil braucht einen starken Gegenwert und kommt aus Körper oder Wesen, kein Würfelabzug. Die Kehrseite ist nur Text, die SL entscheidet (keine Sperren, keine Rückfragen). Texte in `gaben.js` (`SP_GABEN`, bewusst nicht in `SPECIES`), als Merkmale mit `gk`/`fl` in `derive`, Kasten `medalHtml`. Umgesetzt: Oculi `initAdv`; Dämmerling `turnSt().hxNight`; Brachar `play.hxGrab` (nur gegen das selbst gepackte Ziel); Golem `play.hxCore` (`hxCoreDown`/`hxCoreUp`, nach dem Kampf sofort); Höhlenwanderer `fx.hxEcho` (startet beim Initiativewurf und verbraucht eine Nutzung); Mykori `myzelRest` (jedes Gerät heilt den eigenen Helden, der Mykori steht in `S.table`, kein neues Netzfeld); Feyri Ressource `hxs_vow` (der Feyri würfelt); Trilaner Schwanzfeger frei, 1× pro Zug; Gratling `hxSpikeDice`; Hainhüter zwei Ziele. Nur Text: Seidling (Heimlichkeit im Dunkeln), Steinwerdung («Halb» wählen). Sporenwolke, Seidenstaub und Schwanzfeger gehen wie Wurzelgriff über `saveCond` an die SL. Seidling: Flügelschlag ab Stufe 1 (statt 5) und ohne Gelegenheitsangriffe (PO «ja»).
- «Regeln streng durchsetzen» standardmässig **aus** (nur warnen); ist sie an, «Trotzdem (SL erlaubt)» (`strictPass`), jede Abweichung im Kampf als verdeckter Eintrag «⚠ SL-Ausnahme»/«⚠ Regel locker» (`ruleNote`). Sonderprüfungen eigener Klassen ohne Ausweg.
- FC-009: ungültige eigene Würfeleingabe bricht den Klick ab (ausser im selben Klick wurde schon gebucht).
- «Wurf verbessern» nur auf Wunsch über ＋. Waffenmeisterschaft und fehlende Sprachen sind weiche Punkte (GPT-10 abgelehnt).
- Urwissen des Barbaren nur aus der Barbarenliste (D-04). Magie-Eingeweihter ohne eigene Wahl: Magierliste INT, sonst WEI (`miAbDefault`).
- Eigene Inhalte: keine Fähigkeiten, die verdecktes Wissen (TP-Schwellen von Gegnern) voraussetzen («Gezeichnet für alle», 3.12.). Balance eigener Klassen/Völker 4.12.; alle Regeländerungen des PO stehen paarweise mit Grund in `tests/regelaenderungen-po.json` (dev58 rechnet zurück). Wissens-Fähigkeiten Vitalsicht, Lageblick, Taktischer Blick bleiben bewusst.
- Ross finden und Wildgefährten teilen die Initiative des Besitzers (stehen direkt dahinter, `after`/`compShares`); Vertraute, Reittiere und eigene Begleiter würfeln selbst.
- Keine Zauberempfehlungen, kein automatischer Beispielheld beim ersten Start. Erschaffen findet einmal statt (`building:true` bis «Losspielen», danach «Bearbeiten»).

**Texte, Design**
- Textstil bildhaft und erzählerisch, aber ohne falsche Regelversprechen (keine Zustandswörter ohne Zustand). Beispiele: Shillelagh «Dein Knüppel oder Stab erwacht unter deiner Hand. Grünes Licht kriecht durch die Maserung, und jeder Hieb trifft, als wäre das Holz aus Eisen geschmiedet.»; Heiligtum «… muss erst gegen eine stille, heilige Macht ankämpfen – mancher wendet sich ab und sucht sich ein anderes Ziel.» Textkorrekturen stehen in `tests/textkorrekturen-p3.json`. Abenteuertexte nur in `abenteuer/*/` ändern und mit `krug-gen.js`/`gen.js` erzeugen.
- Branding Fablecrown; Funktionsumfang erhalten; gezielte Verbesserungen statt Redesign. Stimmung «Obsidian und Messing» Standard nur für neue Installationen (`THEME_OLD_INSTALL`), Schriftprofil `hb_fp` «Royal»/«Original», kein helles Design. Zauberplätze in einem Violett-Ton nach Grad. Bildbudget: 32-KiB-Einzelgrenze.
- Geschichte (`ch.story`, Reiter `notiz`): Schwächen erzeugen eine Szene, keine Routine; SL-Export «📜 Gruppe exportieren (für Claude)» ohne KI-Auftrag.
- Zurückgestellt (nur auf PO-Wunsch): Anführungszeichen vereinheitlichen; UX09-02 bis reproduzierbar; UX09-05 bewusst nicht.

## Technik in Kürze
- Vanilla JS, globale Skripte; `quelle/build.sh` hängt `FILES` in fester Reihenfolge an `shell.html` → `quelle/index.html` (Testfassung ohne Online-Tisch). `build_app.py` → `quelle/app/www` (PWA, Android/Electron). CI: `bash quelle/build_www.sh` mit `HB_VERSION`. Build-Ergebnisse sind nicht im Repo (FC-001); im Repo bleiben `www/icons/`, `www/download.html`, `www/teilen.jpg`. Neue Datei: in `build.sh` und `build_app.py` eintragen.
- Zustand `S`, `render()`, Aktionen über `data-act` + `XA` (bzw. lokales `A` im Klick-Handler von app.js); jede dynamische Ausgabe über `esc()`. Regelkern `calc.js` (`derive`, `rollExpr`), Validierung/Heilung/Rast `rules.js`, Aktionsökonomie `turn.js` (`tSpend`), Kampf `encounter.js`, Rettungswurf-Schaden `savedmg.js`, Effekte `effects.js`, Klassenoptionen/Beute/Übergaben `extra.js` (`optUse`), Netz `appnet.js` + Journal/Snapshot in `app.js`/`rules.js` (`hp*`), Speicher `atomicstore.js`, Rückfrage-Dialog `ux.js` (`ynConfirm`: window.confirm im Klick wird zum In-App-Dialog; Tests, die window.confirm ersetzen, laufen synchron).
- Wirkungen nach einem Treffer an die SL: `hitCond` (mechanics.js), mehrere Ziele `slFoesMany`. Nachbessern eines Rettungswurfs bei bekanntem SG: `saveSecond` + `XA.saveBoost`. Beistand: `play.hpAid` (Mitspieler über den Heilungseintrag, kein Netzfeld). Schlaf und Hypnotisches Muster enden bei Schaden über `hurtEnds`. Zusatzzauber mit `slots` gehen auch mit Zauberplätzen. Auffrischung beim Initiativewurf: `hxInitRes`.
- Paare in `regelaenderungen-po.json` stehen in der JSON-Datenform der Merkmale (`"Name","Text"`), nur `res` in Quelltextform.
- Texte werden teils als Mechanik **geparst** (`featureCost`, `optDice`, Zauber-Regex): Textänderung kann Regeln ändern → mechanische Daten vor/nach vergleichen.
- Grundsatz: eine zustandsändernde Handlung = **ein** validierter Weg, keine knopfspezifischen Sonderpfade.
- Dateien, die Tests einzeln einlesen (app.js, rules.js, encounter.js, extra.js, effects.js, chronik.js, adventure.js, search.js u. a.): dort `typeof`-Absicherungen und Kopien nicht entfernen.
- Schadensanfrage an die SL: `applyPrompt` (Spieler, SL am Tisch) → Verlaufseintrag `pub:'sl'` mit `nq` {id, f, a, ty, sv?, p?}; SL: Empfang in app.js (Schlüssel `uid:t`, `pushLog` vergibt je Gerät eindeutige Zeitstempel) → `dmgReqIncoming` → `S.dmgQ` → `dmgReqFlush` → `XA.dmgReq` (Vorschlag `dmgReqSuggest`, erledigte je Raum in `hb_dmgdone_<Raum>`, Nachholen nach Neuladen `dmgReqLate`, 10 min). Flächenzauber mit SL: `saveDmg` → `o.slArea`, `svRes 'areaSl'` (höchstens 25 Ziele).
- «Die Sterbenden verschonen»: `stabAsk` → geteilter Eintrag «Stabilisiert …» mit `to` → `stabIncoming` (encounter.js). Ziele für Fenster an die SL: `slFoes` (auch Gegner ohne Werte). Zauber aus Anrufungen beliebig oft: `INV_SPELL`, `c.atWill`.
- Schaden oder Zustand ohne gewähltes Ziel im Kampf: `dmgTgtAsk` (savedmg.js) fragt nach dem Gegner. Zustände an die SL: `condToSl` → `nq.c` → `condReqPrompt`/`condReqGo` → `condApply` (Effekt unter dem Zaubereffekt des Spielers, `parent`).
- Begonnene Auswertung nach Zugwechsel: Fenster mit `late: true` (bezahlter Zauber, Treffer, Heilung, Kugel) bleiben gültig, bis der eigene nächste Zug beginnt (`resolutionTurnOK`, app.js). Dialoge ohne `late` (Tiergestalt, Vorbereiten, Arkane Erholung) verfallen beim Zugwechsel, dort ist noch nichts bezahlt.
- Taube Leitung («Online», aber nichts kommt durch): appnet.js merkt unbestätigte Kampfstände (`unack`, nur Pfad `/state/combat`) und sendet sie nach der Wiederverbindung nochmals (`requeue`).
- Schadensanfrage mit gemischtem Schaden: Teile mit Schadensart (`dtypeParts`), Vorschlag je Anteil in `hitExtras` (`own`). Der Rettungswurf des Gegners bleibt beim Neuladen gleich (`dmgSvr`).
- Punkte unter «Ressourcen» für Tatendrang, Tiergestalt und Bardische Inspiration lösen die Fähigkeit aus (`turnRun`), statt nur zu zählen.
- Gruppenrast im laufenden Kampf wartet (`S.restWait`, `restWaits`/`restWaitCheck`) bis zum Kampfende. Rückgängig (`undoMove`) nimmt nur den eigenen Schritt zurück, Beute und Treffer von danach bleiben.
- Erledigte Treffer merkt sich das Gerät dauerhaft (`hb_hit_<Kampf>` in localStorage, NT-86), offene Abfragen kommen nach dem Öffnen wieder. Vor dem ersten Kampfstand vom Server beendet `effSyncMine` nichts (`S.combatSeen`, NT-90).
- Schild des Glaubens und Hast: `acFxCast` fragt am Tisch nach dem Ziel, `effSyncMine` schreibt `play.effAc`, `derive` rechnet +2 RK (NT-95). Mystisches Arkanum ist ein Zusatzzauber mit Ressource `arc<Grad>` (NT-91). Blutpreis: freie Aktion, die eine verbrauchte Blutladung zurückgibt (NT-97).
- Fällige Rettungswürfe der Gegner stehen bei der SL oben im Kampf (`npcRemBox`), nicht mehr in der Gegnerzeile (NT-96).
- Neuladen mitten im Ablauf: `openSave`/`openResume` (sessionStorage `hb_open_*`, 10 min), `srestMark` (kurze Gruppenrast).
- `paintCamp` zeichnet `#dmTools` nicht neu, solange dort ein Feld den Fokus hat: Wer nach einer Auswahl Werte ins Formular schreibt, muss vorher den Fokus lösen (`lootToForm`, NT-83).
- `items[].eq` hat keinen Schalter in der App; `false` hiess bis 1.9.99 «übergeben und wirkungslos», `normChar` setzt es beim Laden auf `true` (NT-75).
- Resistenzvorschlag der SL (`npcDmgMod`): zuerst `MOB_DMG` (SRD), sonst Freitext.
- Runen und Module mit Rettungswurf oder Schaden stehen in `OPT_FOE` (extra.js) und gehen wie Zauber an die SL (NT-105), ihre Dauer steht in `COND_DUR` (mechanics.js, NT-110); Zusatzwürfel im Trefferfenster von Zauberangriffen über `saFadenDie` (Roter Faden, Marionettenhieb). Schadensminderung als Reaktion immer über `hitLess` (NT-107).
- Raumbeitritt: `queueMe` hält den Stand mit `applyMeta` fest, sobald ein Held erstmals sendet, sonst verpasst er die erste Gruppenrast und Belohnung (NT-104).
- Endet der letzte Rettungswurf gegen Person/Monster festhalten oder Grässliches Gelächter, endet auch der Zauber beim Wirker (`ENDS_ON_SAVE`, NT-102).

## Bauen und testen
```bash
cd quelle && npm ci          # postinstall: Python-venv + Chromium (Download kann in Sandboxes gesperrt sein)
bash build.sh && python3 build_app.py
npm test                     # = bash tests/run-all.sh, seriell, 1–2 h; Ergebnis tests/RESULTS.md, Logs tests/run-logs/
node tests/<name>.test.js    # einzelne Suite
```
- Prüfprogramme ausserhalb von run-all: `node tests/alles-werte.js <klassen> [ordner]` (alle Werte jeder Volk-Klasse-Kombination) und `node tests/alles-aktionen.js <klasse> [startwert] [sekunden] [ordner]` (jede Aktion samt Zufallskampf).
- Tests seriell (feste Ports; doppelte Ports wie 8892/8893/8897 sind deshalb unkritisch). Neue Suite in `tests/run-all.sh` eintragen. Auf Elemente warten statt fester Wartezeiten. Vor Commits `npm run format` (Prettier) in quelle/.
- Sandbox: Falls `playwright install chromium` blockiert ist, vorhandenes Chromium über `PLAYWRIGHT_BROWSERS_PATH` mappen und im Bericht vermerken.
- Neue Befunde: Gegenprobe (neuer Test gegen den alten Stand muss rot sein), dann betroffene und benachbarte Suiten.
- Nutzertests mit Hilfsagenten: eigener Tisch je Agent (aedes-Broker + Webserver + Chromium, Bedienung nur über sichtbaren Text); günstige Modelle liefern viele Fehlalarme → jeden Befund nachprüfen.

## CI und Umgebung
- «Gesamttest» (`.github/workflows/tests.yml`, ubuntu-24.04) bei jedem Push auf Arbeitszweige (~70 min); «Browser prüfen» (Firefox, WebKit Linux/macOS, echter Online-Tisch über hivemq/emqx) bei PR nach main; «Fablecrown bauen» (Release) nur auf main.
- `overlap.test.js` überschreitet im CI gelegentlich das 20-min-Limit (Exit 124, keine Assertion) → Job neu starten. WebKit macOS «job was not acquired by Runner» ist kein Testergebnis → `gh run rerun <id> --failed`. Der nachgelieferte macOS-Release-Build bricht gelegentlich ab.
- Android-Release: Maven-Central-Drosselung (429) mit Gradle-Cache, drei Versuchen und Google-Spiegel behoben.
- Cloud-Sitzungen: Zweige löschen geht nicht (Proxy 403, PO räumt auf GitHub auf); PR eröffnen über REST (`gh api repos/.../pulls`), GraphQL ist gesperrt.

- Auf dem PC des PO (8 Kerne) laufen alle Suiten in rund 15 min: `node C:\Users\admin\.fc-testshim\parallel.js <quelle> <ergebnisordner>` mehrmals aufrufen, bis «FERTIG» erscheint (Etappen unter 10 min, Portsuiten auf einer Spur, ohne `overlap` und ohne die Python-Suiten `tests/*.test.py`; diese im Container laufen lassen, rund eine Minute).
- Beim PO (Windows, ausserhalb des Repos): Drehbuch `..\Spielabend-Drehbuch.md`, Spielerzettel `..\Spielerzettel.md`, Testumgebung `C:\Users\admin\.fc-testshim\` (gesamttest.sh, bauen.sh, suiten.sh), Repo mit `core.autocrlf=false`. fc-marke B02 vergleicht PNG-Icons per Bildpunkt (Linux-zlib komprimiert anders). Ergänzende dev.198-/D150-Prüfungen: `archive/claude-content-dev198:_rueckgabe/`.
- RC1 erst nach bestandenem Spielabend, integriertem Gesamttest und PO-Freigabe.

## Arbeitsweise
- Ein Befund = ein Commit (Befund-ID in der Nachricht); vorher reproduzieren, Ursache beheben, betroffene + benachbarte Suiten laufen lassen. Commit-Nachrichten Deutsch.
- Merge nach main erst, wenn Gesamttest und «Browser prüfen» grün sind.

## Nach dem Spielabend (bekannt, bewusst verschoben)
- PL-07 Gerätewechsel (braucht Vault V3), Hügelsturz-Knopf.
- Wiederbeleben ohne Ziel, Ghul-Lähmung ohne Dauer, Unglaubliches Ausweichen bei 0 TP, Abenteuer an Stufen anpassen, Probenkästen im Abenteuer mit «Probe anfordern».
- Audit 9.12.: B-02, B-04–06, B-08–12, C-05–13, A-06–08. GPT-06 (Nachricht während Neuladen), GPT-08 (Konzentrationswurf verbessern), GPT-11.
- FC-006 Übertragungscode-Länge, FC-010 SRD-Test feldgenau, FC-017 Quellenhinweis Hexensicht.
- Beobachten: viele «SL: …?»-Rückfragen bei eigenen Klassen; Befall-Limit am Online-Tisch fragt noch über den Browser; WebKit-Linux in «Browser prüfen» war zeitweise wechselnd rot (zurückgestellt).
- Eigene Klassen: Flüche ohne Ziel an die SL, Zusatzschaden (Fluchmarke, Roter Faden mit Waffe) nicht als eigene Schadensart, Traglast Brachar, zusätzliche Zellen für Flammenwerfer und Teslaspule.
- Aus Nutzertests, nicht umgesetzt: Angriffsknopf auf dem Bogen ist nur die Zahl («+5»); «Losspielen» nennt eine fehlende Waffe nicht.

## Historie (Kurzfassung, Details im Git-Log)
- 29.11.–1.12.: Altlasten entfernt (Protokoll 5/6, localStorage-Weg, Einzelkopie), Prettier, 112 Textkorrekturen, 5 Regelbefunde C02-19–23, UX09/UX10; 1.9.69/1.9.70.
- 1.–4.12.: Rückmeldungen Manu (4W6, Startausrüstung, Sprachen, ⓘ überall, Ja/Nein-Dialog in der App), Erschaffungs-Leiste «Hier noch offen», ChatGPT-Gesamtaudit FC-001–024, Balance eigene Inhalte, Design «Obsidian und Messing».
- 7.–9.12.: Sperren mit Ausweg, Playability-Audit PL/F, Grossrunde R1–R4, Grossputz, Bardische Inspiration/Abfangen, Geschichte, ChatGPT-Audit GPT-01–15, Grosstest 2, Heldenbau-Vorbelegung, Audit vor dem Spielabend.
- 11.–12.12.: Grosstest 3, Release-Build Android, Spielabend-Feinschliff (Erschaffen einmal, Fehltipps, Übertragung verschiebt, SL-Neustart C-01, Zugstand F6, Begleiterzüge, Übergaben, Rast-Übersicht).
- 14.12.: Vorabend 2 (App-Version am Tisch, Übergaben je Gerät), Meldungsrauschen.
- 15.12.: Nutzertests mit 17 Opus-Rollen in fünf Runden (SL-Name, Schadensanfrage an die SL, Neuladen mitten im Ablauf u. v. m.), Runde 2 mit 6 Haiku + 1 Sonnet (Flächenzauber an die SL, Gegnerangriff erst mit Ziel, «Losspielen» fragt), 3 Haiku-Kontrolltests (Übergaben korrekt), Grosstest ChatGPT GT-01–07 (Schadensanfragen gehen nicht verloren). Releases 1.9.93–1.9.95.
- 16.12.: Aufräumen 2 (Teilschäden ohne Doppelcode, tote Ausdrücke, CLAUDE.md verdichtet).
- 25.–26.12.: Umbau der eigenen Klassen, Unterklassen und Völker, Gabe und Kehrseite (`gaben.js`), Suite `klassen-umbau`.
- 24.–25.12.: Nutzertest vor dem Release mit 16 Rollen in drei Stufen, danach drei weitere Durchgänge mit anderen Klassen und Stufen (bis 10). Neue Suiten: `vereinfachungen`, `nutzertest-kampf`, `nutzertest-abenteuer`, `nutzertest-netz`, `nutzertest-klassen`, `nutzertest-eigene`, `regelpruefung`.
- 23.–24.12.: Grossaudit 1.9.99 (sechs Bereiche); PR #99 und Paket vor dem Spielabend (Ziel nachfragen, Rast im Kampf, Rückgängig, Startpaket beim Verwerfen, Tierwerte SRD 5.2.1, Bedienung am Handy, Importprüfung, fünf Kernregel-Tests).
