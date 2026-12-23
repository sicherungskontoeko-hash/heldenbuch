# Grossaudit Fablecrown 1.9.99

Stand: `main` 4c3b8f9, Prüfzeitraum 23.12.2026. Phase 1: nur Befunde, kein App-Code geändert.
Geprüft in Chromium mit der gebauten App (`quelle/app/www`), Online-Tisch über einen lokalen MQTT-Broker.

Schwere: kritisch / hoch / mittel / tief. **Nachgestellt** = mit Skript oder Klickpfad ausgelöst. Alles andere steht unter «Verdacht».
Sicherheitslücken stehen nicht in dieser Datei (öffentliches Repo), sie gehen direkt an den PO.

## Bereich 1: Datenverlust

### D-01 · hoch · Übertragung: Änderungen nach dem Senden gehen beim «Hier entfernen?» verloren
- **Ort:** `quelle/extra.js:5771` (`XA.txSend`), `quelle/extra.js:5884` (`txOutDone`)
- **Schritte:** Gerät A «Aktiven Helden senden» (Gold 10, Stufe 5). Auf A weiterspielen (Gold 500, Stufe 6). Gerät B empfängt den Code. A fragt «… ist jetzt auf dem anderen Gerät. Hier entfernen?» → Ja.
- **Erwartet:** A merkt, dass sein Stand neuer ist als der gesendete, und warnt.
- **Tatsächlich:** A leer, B hat Gold 10, Stufe 5. Der neuere Stand ist weg. Der Code gilt bis zu 7 Tage, das Fenster ist also gross.
- **Vorschlag:** Beim Senden `ch.updated` in `hb_txOut` merken. Weicht es bei der Bestätigung ab, anderer Text («Hier wurde seither gespielt, der Stand hier ist neuer») und «Behalten» als Vorgabe.
- **Aufwand:** klein (1–2 h mit Test)

### D-02 · mittel · Verlorene Datenbankverbindung wird nicht neu geöffnet, die Meldung rät zum Falschen
- **Ort:** `quelle/app.js:98` (`atomicError`), `quelle/app.js:221` (`atomicEnqueue`), `quelle/atomicstore.js:112` (`atomicOpen`: kein `onclose`, kein erneutes Öffnen)
- **Schritte:** Verbindung zur IndexedDB schliessen (simuliert mit `atomicDB.close()`), dann den Helden viermal ändern.
- **Erwartet:** Die App öffnet die Datenbank neu und spielt die Ausgangsliste nach.
- **Tatsächlich:** Jede weitere Speicherung scheitert bis zum Neuladen: «⚠ Nicht gespeichert – bitte exportieren», dazu der Rat, die Anwendung nicht zu schliessen. Neuladen behebt es sofort, alle vier Änderungen waren in der Ausgangsliste (localStorage) und wurden nachgeholt.
- **Risiko:** Die Ausgangsliste wächst mit jeder Änderung um den doppelten Heldenumfang. Ist localStorage voll, ist der Rest wirklich nur noch im Arbeitsspeicher.
- **Einschränkung:** Wie oft Geräte die Verbindung im Alltag verlieren, ist nicht gemessen.
- **Vorschlag:** Bei Fehler einmal neu öffnen, dann `atomicDrain()`. Meldung: «App neu laden, die Änderungen sind vorgemerkt», solange die Ausgangsliste schreibbar ist.
- **Aufwand:** mittel (3–5 h, Speicherkern)

### D-03 · mittel · Lässt sich die Datenbank beim Start nicht öffnen, erscheint ein veralteter Stand als aktuell
- **Ort:** `quelle/app.js:13581–13588` (Rückfall auf `lsGet()`)
- **Schritte:** Gerät mit Altdaten von vor dem Wechsel auf IndexedDB (Schlüssel `heldenbuch` bleibt liegen). `indexedDB.open` scheitert beim Start einmal.
- **Erwartet:** Klare Sperre: «Speicher nicht erreichbar, bitte neu laden», keine alten Helden.
- **Tatsächlich:** Der Altstand wird als normaler, spielbarer Held gezeigt, der aktuelle Held fehlt. Alles, was man jetzt tut, wird nicht gespeichert und auch nicht vorgemerkt (`atomicStage` bricht vor der Ausgangsliste ab).
- **Vorschlag:** Bei Fehler in `atomicStart` einmal wiederholen, danach Hinweisseite mit «Neu laden» statt Altstand.
- **Aufwand:** klein (2 h)

### D-04 · mittel · «Änderungen verwerfen» hängt magische Waffen an die falsche Waffe
- **Ort:** `quelle/app.js:12355` (`editDrop`), Gegenstück `quelle/extra.js:806` (`removeWeapon`)
- **Schritte:** Held mit Dolch, Langschwert, Langbogen und «Waffe +1» auf dem Langschwert. Bearbeiten → Ausrüstung → Dolch entfernen → Verwerfen.
- **Erwartet:** Alles wie vorher, Langschwert +1.
- **Tatsächlich:** Dolch +1 (1W4+5), Langschwert ohne Bonus. Die Waffenliste wird zurückgesetzt, die beim Entfernen verschobenen Verweise in `items[].w` nicht.
- **Vorschlag:** Beim Verwerfen `items[].w` für alle Gegenstände aus dem Schnappschuss (nach `uid`) wiederherstellen.
- **Aufwand:** klein (1 h)

### D-05 · mittel · Zwei Tabs: frisch erstellter Held fällt auf alte TP zurück
- **Ort:** `quelle/app.js:6300` (`renderSheet` setzt `play.hp`), `quelle/app.js:142–147` (`atomicAdopt` wartet bei ungespeicherten Unterschieden)
- **Schritte:** Neuer Held, Bogen noch nie gespeichert. Bogen in zwei Tabs öffnen. Tab A: 10 Schaden (39 TP). Tab B zeigt weiter 49 TP. In Tab B Gold ändern.
- **Erwartet:** B übernimmt 39 TP.
- **Tatsächlich:** Beide Tabs springen auf 49 TP, der Schaden landet in einer Kopie «… (anderer Tab)». Das reine Anzeigen des Bogens erzeugt einen Unterschied zum Speicher, der das Übernehmen blockiert. Bei Helden mit gespeichertem Bogen läuft es richtig (gegengeprüft).
- **Vorschlag:** Vorgabewerte (`hp`, `turn`, `coins`, `story`) in `normChar` setzen statt beim Zeichnen.
- **Aufwand:** klein bis mittel (2–3 h)

### D-06 · mittel · «Alles sichern» lässt beschädigte Helden ohne Hinweis weg
- **Ort:** `quelle/app.js:12376` (`exportAll`, nur `S.chars`), ebenso `quelle/pflege.js` (`pfBkGo`)
- **Schritte:** Ein Held liegt unter «Beschädigte Helden». «Alles sichern».
- **Erwartet:** Hinweis oder Rettungsdatei wie bei beschädigter Chronik.
- **Tatsächlich:** Meldung «Exportiert ✓», der Held fehlt in der Datei, «Letzter Sicherungsexport: heute».
- **Vorschlag:** Bei `S.broken.size` Hinweis zeigen und die Rohdaten als eigene Datei mitgeben.
- **Aufwand:** klein (1 h)

### D-07 · tief · Regeloptionen fehlen in der Sicherung
- **Ort:** `quelle/app.js:3634` (`backupExtras`), `quelle/rules.js:54` (`hb_rules`)
- **Schritte:** «Regeln streng durchsetzen» an, «Alles sichern», auf neuem Gerät laden.
- **Tatsächlich:** Alle Regeloptionen stehen wieder auf Standard, ohne Hinweis. Bei «Stufe 20 als Obergrenze: aus» oder «Attributsobergrenze: aus» rechnet derselbe Held andere Werte. Der Text «gilt auf diesem Gerät» steht in den Optionen, nicht beim Sichern.
- **Vorschlag:** `hb_rules` optional mitsichern und beim Laden fragen, wenn sie abweichen.
- **Aufwand:** klein (1–2 h, Exportformat nur ergänzt)

### D-08 · tief · Eigenes Monster löschen entfernt still ganze Begegnungen
- **Ort:** `quelle/encounter.js:75` (`encLoad` filtert), `quelle/mobedit.js:371` (`meDel`)
- **Schritte:** Begegnung «2× eigenes Monster + 1 Goblin» speichern, eigenes Monster löschen.
- **Tatsächlich:** Die Begegnung verschwindet aus der Liste, beim nächsten Speichern einer Begegnung endgültig. Die Rückfrage nennt nur Gegner im Kampf.
- **Vorschlag:** In der Rückfrage die betroffenen Begegnungen nennen.
- **Aufwand:** klein (1 h)

### D-09 · tief · Unlesbare Altdaten blockieren die Speicherung dauerhaft
- **Ort:** `quelle/app.js:338–347` (`legacy()` wirft), Folge: `atomicOpen` bricht jedes Mal ab
- **Schritte:** Altbestand `heldenbuch` ist kein gültiges JSON (z. B. abgeschnitten), IndexedDB noch leer. App öffnen, neuen Helden bauen, neu laden.
- **Tatsächlich:** Bei jedem Start «⚠ Nicht gespeichert». Neue Helden sind nach dem Neuladen weg. In der App gibt es keinen Ausweg.
- **Vorschlag:** Rohtext nach `heldenbuch_defekt` sichern (geschieht schon) und dann mit leerem Bestand starten.
- **Aufwand:** klein (1–2 h)

### Ohne Befund
- Zufallsbedienung in vier Durchläufen (je bis 1 Minute) über alle Ansichten: Nach jedem Schritt geprüft, ob jede Änderung gespeichert ist, ob der Held ein Neuladen übersteht und ob «Alles sichern» sich wieder laden lässt. Keine Verletzung.
- Voller Rundlauf der Sicherung (Held, eigenes Monster, Begegnungen, Chronik, Kampagnenbuch, SL-Notizen) auf ein leeres Gerät: vollständig bis auf D-07.
- Zwei Tabs mit bestehendem Helden: Änderungen kommen an, echte Konflikte ergeben eine Kopie.

### Verdacht (nicht nachgestellt)
- **V-01** Android-App, sehr alte APK mit heruntergeladener neuerer Version: Wird die App in den ersten Sekunden geschlossen, startet danach die eingebaute alte Version (`quelle/appboot.js:58–62`). Kennt diese IndexedDB noch nicht, zeigt sie alte Helden. Braucht eine APK von vor dem Speicherwechsel zum Prüfen.

## Bereich 2: Online-Tisch

Aufbau: drei Geräte (SL + 2 Spieler) an einem lokalen Broker, dazwischen je Gerät ein Zwischenserver, der die Leitung trennt oder «taub» macht.
**Taube Leitung** heisst: Die Verbindung sieht offen aus, es kommt aber nichts mehr an (WLAN-Wechsel, Handy im Funkloch). Die App bemerkt das nach bis zu 22 s (`appnet.js`, `HB_DEAD_MS`). So lange zeigt sie «Online».

### N-01 · hoch · Beute der SL geht bei tauber Leitung still verloren
- **Ort:** `quelle/app.js:9721` (`saveMeta`), `quelle/appnet.js:401–425` (`publish` löscht den Eintrag nach `ws.send`), `quelle/app.js:9148–9172` (Wiederverbinden sendet Held, TP und Kampf neu, die Tischdaten nicht)
- **Schritte:** Leitung der SL wird taub. SL gibt 1000 GM Beute. Verbindung bricht ab und kommt wieder.
- **Erwartet:** Der Spieler erhält 1000 GM, oder die SL sieht, dass es nicht geklappt hat.
- **Tatsächlich:** Status «Online», Warteschlange leer. Nach dem Wiederverbinden überschreibt der alte Stand vom Server den neuen auch bei der SL. Spieler-Gold 30 statt 1030, keine Meldung.
- **Reichweite:** Nachgestellt mit Beute. Rast, angeforderte Proben und Handouts laufen über denselben Weg (`saveMeta`), einzeln nicht geprüft.
- **Gegenprobe:** Sauber getrennte Verbindung ohne Neuladen: Beute kommt an.
- **Vorschlag:** Letzte eigene Änderung der Tischdaten merken, bis sie vom Server zurückkommt, und nach dem Wiederverbinden erneut senden, bevor der alte Stand übernommen wird.
- **Aufwand:** mittel (4–6 h mit Test)

### N-02 · mittel · Offline gegeben, dann neu geladen: weg
- **Ort:** wie N-01, beim Spieler `quelle/app.js:2725–2760` (`pushLog`, Verlauf nur im Arbeitsspeicher)
- **Schritte:** (a) SL offline, gibt 100 GM, lädt neu. (b) Spieler offline, schickt eine Schadensanfrage an die SL, lädt neu.
- **Erwartet:** Wird nach dem Verbinden nachgeholt, wie TP-Schaden.
- **Tatsächlich:** (a) Beute kommt nie an. (b) SL erhält keine Anfrage, auch der Verlauf des Spielers ist leer.
- **Vorschlag:** Beide Auftragsarten bis zur Bestätigung auf dem Gerät vormerken. Mit N-01 zusammen lösen.
- **Aufwand:** mittel (3–5 h zusätzlich)

### N-03 · mittel · Zugwechsel geht verloren, Geräte zeigen verschiedene Züge
- **Ort:** `quelle/app.js:9175` (`combatRepublish`: bricht bei offenem `S.combatPend` ab und gilt nur für die SL)
- **Schritte:** (a) Leitung des Spielers taub, er beendet seinen Zug. (b) Leitung der SL taub, sie tippt «Weiter». (c) SL offline, «Weiter», neu laden. Danach jeweils wieder verbinden.
- **Erwartet:** Alle zeigen denselben Zug.
- **Tatsächlich:** (a) und (b): Auch 30 s nach dem Wiederverbinden zeigt das betroffene Gerät den neuen Zug, die anderen den alten. (c) Der Zugwechsel ist überall weg. Der nächste Zugwechsel gleicht alles wieder an.
- **Vorschlag:** Einen unbestätigten Zugwechsel nach dem Wiederverbinden erneut senden, wenn der Serverstand noch der alte ist, sonst verwerfen.
- **Aufwand:** mittel (3–5 h, Kampfkern)

### N-04 · mittel · Falsch gehende Geräteuhr verschluckt Beute, Anfragen und Würfe
- **Ort:** `quelle/extra.js:4197` (Beute älter als Beitritt), `quelle/app.js:9021` (Würfe älter als Beitritt), `quelle/encounter.js:1602` (`dmgReqLate`), `quelle/encounter.js:2277/2297` (Proben, 15 min)
- **Schritte:** Uhr des Spielergeräts verstellen, Tisch beitreten, spielen.
- **Tatsächlich:**
  - 5 min **nach**: Schadensanfragen und Würfe des Spielers erreichen die SL nicht, bis seit dem Beitritt so viel Zeit vergangen ist, wie die Uhr falsch geht.
  - 5 oder 20 min **vor**: Beute der SL kommt nicht an (0 statt 50 GM). Bei 20 min wird auch die angeforderte Probe nicht angezeigt.
  - Kein Hinweis auf keinem Gerät. Mit richtiger Uhr kommt alles an.
- **Einschränkung:** Handys stellen die Uhr meist automatisch, betroffen sind vor allem Laptops und ältere Tablets.
- **Vorschlag:** Beim Beitritt die vorhandenen Kennungen merken statt Uhrzeiten zweier Geräte zu vergleichen. Kleinere Lösung: Abweichung beim Gruss messen und warnen.
- **Aufwand:** mittel (3–5 h), nur Warnung: klein (1–2 h)

### N-05 · mittel · SL ohne eigenen Helden: geteilte Würfe und «verfehlt» kommen nie an
- **Ort:** `quelle/app.js:8755` und `8760` (`queueMe`/`writeMe` brechen ohne `cur()` ab)
- **Schritte:** SL-Gerät ohne Helden, «Würfe teilen: an». Goblin greift Spieler an, SL tippt «Verfehlt».
- **Erwartet:** Der angegriffene Spieler bekommt die Meldung, die anderen sehen es im Verlauf (so steht es in `encounter.js` bei `XA.npcMiss`).
- **Tatsächlich:** Kein Eintrag bei beiden Spielern. Die SL liest «Online – deine Würfe werden geteilt». Mit einem beliebigen Helden auf dem SL-Gerät kommt alles an (gegengeprüft).
- **Vorschlag:** Für die SL ein Tischdokument ohne Held senden (Name «SL»). Vorher prüfen, dass sie dadurch nicht als Spieler in Gruppe, Rast und Initiative auftaucht. Kleinere Lösung: Statuszeile ehrlich machen.
- **Aufwand:** mittel (3–4 h), nur Statuszeile: klein (30 min)

### Ohne Befund
- TP-Schaden der SL und eigene TP des Spielers kommen auch nach tauber Leitung an (Journal).
- SL und Spieler beenden denselben Zug gleichzeitig: niemand wird übersprungen (9 von 9 Durchläufen).
- Gleichzeitig dreimal Schaden, Zugende und Schaden am Spieler: Ergebnis stimmt auf allen Geräten.
- Alle drei Geräte laden im Kampf gleichzeitig neu: gleicher Stand.
- Kampfende offline, danach SL neu geladen: Abschluss kommt an.
- Würfe «nur SL» und «nicht geteilt» werden Mitspielern in der App nicht angezeigt, auch nicht nach späterem Einschalten der Freigabe.
- Spieler sehen keine Gegner-TP und keine SL-Knöpfe.
- 696 zufällige Bedienschritte der SL mit zwei Spielern: keine Skriptfehler, am Schluss gleicher Stand.

### Nicht geprüft
- Öffentliche Broker (vom Prüfrechner aus gesperrt), Firefox und Safari, echte Handys.
- Übergabe von Gegenständen zwischen Spielern bei Verbindungsabbruch, zwei Tabs am selben Tisch, mehrere Rasten hintereinander offline.
- Ob der Wurfverlauf der SL Gegner-TP verrät (die Zufallsbedienung hat keinen solchen Eintrag erzeugt).
