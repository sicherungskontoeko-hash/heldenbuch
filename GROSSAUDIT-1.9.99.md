# Grossaudit Fablecrown 1.9.99

Stand: `main` 4c3b8f9, Prüfzeitraum 23.12.2026. Phase 1: nur Befunde, kein App-Code geändert.
Geprüft in Chromium mit der gebauten App (`quelle/app/www`), Online-Tisch über einen lokalen MQTT-Broker.

Schwere: kritisch / hoch / mittel / tief. **Nachgestellt** = mit Skript oder Klickpfad ausgelöst. Alles andere steht unter «Verdacht».
Sicherheitslücken stehen nicht in dieser Datei (öffentliches Repo), sie gehen direkt an den PO.

**Korrigiert auf `claude/grossaudit-korrekturen` (noch nicht in `main`):** D-01, N-01, N-02, N-05, N-06, R-01 bis R-05.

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

### N-06 · mittel · SL ohne Netz ändert Tischdaten, inzwischen übernimmt jemand anderes: alte SL überschreibt alles
- **Ort:** `quelle/appnet.js:418` (`publish`: die Warteschlange hält den ganzen Rundenstand), `quelle/app.js:9721` (`saveMeta`)
- **Schritte:** SL getrennt, gibt Beute. Ein anderes Gerät übernimmt die Spielleitung. Die alte SL kommt zurück.
- **Erwartet:** Die neue SL bleibt SL, der alte Auftrag verfällt.
- **Tatsächlich:** Die alte SL ist wieder SL, die neue verliert die Rolle, die Beute wird verteilt. Gefunden beim Testen der Korrekturen, am alten Stand (`main`) gleich nachgestellt.
- **Vorschlag:** Tischdaten ohne Netz nicht in die Warteschlange legen, sondern nur vormerken (Vormerkung aus der Korrektur N-01) und erst nach Abgleich mit dem Serverstand senden.
- **Aufwand:** klein bis mittel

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

## Bereich 3: Regeln D&D 2024 (SRD 5.2.1)

**Belegquelle:** SRD-5.2.1-Text im npm-Paket `@opencharacter/5e-srd-5.2` 0.4.1 (englisch, CC-BY). Das ist eine Zweitquelle, das offizielle PDF war aus dieser Umgebung nicht erreichbar. Das Paket enthält Zauber, Klassen, Waffen, Zustände, Talente und Monster, aber kein Regelglossar. Wo der Beleg anderswoher stammt, steht es beim Befund.
Nachgestellt in der gebauten Testfassung (`quelle/index.html`) mit festgelegten Würfeln.

### R-01 · mittel · Schwere Waffen: Nachteil bei STÄ oder GES unter 13 fehlt
- **Ort:** `quelle/app.js:745` (`rollState`), `quelle/calc.js:1375` ff. (Waffenangriffe)
- **SRD (Heavy):** «You have Disadvantage on attack rolls with a Heavy weapon if it's a Melee weapon and your Strength score isn't at least 13 or if it's a Ranged weapon and your Dexterity score isn't at least 13.»
- **Schritte:** Kämpfer 5, STÄ 8 und GES 8, Zweihandschwert und Langbogen, Angriff.
- **Erwartet:** Nachteil, begründet im Wurf.
- **Tatsächlich:** Normaler Wurf, kein Hinweis und keine Warnung am Helden. Die Erklärung der App (`info.js:181`) nennt die Regel richtig, angewendet wird sie nicht.
- **Vorschlag:** `heavy` am Angriff mitführen, in `weaponAttack` als Nachteil «Schwere Waffe» übergeben.
- **Aufwand:** klein (1–2 h mit Test)

### R-02 · mittel · «Kerbe»: danach ist noch ein zweiter Zusatzangriff als Bonusaktion möglich
- **Ort:** `quelle/turn.js:1784–1796` (`turnOpts`), `quelle/app.js:1245` (`weaponAttack`, `how = 'nick'`)
- **SRD (Nick):** «When you make the extra attack of the Light property, you can make it as part of the Attack action instead of as a Bonus Action. You can make this extra attack only once per turn.»
- **Schritte:** Schurke 1, Kurzschwert und Dolch mit Meisterschaft. Angriff mit dem Kurzschwert, Zweitwaffe Dolch (Kerbe), dann nochmals Zweitwaffe Dolch.
- **Erwartet:** Der Zusatzangriff ist verbraucht.
- **Tatsächlich:** Die Zugleiste bietet «Zweitwaffe: Dolch» weiter als Bonusaktion an und führt sie ohne Warnung aus: drei Angriffe statt zwei.
- **Vorschlag:** Nach dem Zusatzangriff einen Zugmerker setzen (für Kerbe und Bonusaktion gemeinsam), Option ausblenden, bei Umgehung `ruleGate`.
- **Aufwand:** klein (1–2 h)

### R-03 · mittel · «Durstige Klinge» und «Verschlingende Klinge» geben keinen zusätzlichen Angriff
- **Ort:** `quelle/calc.js:1529–1543` (`attacksPer`)
- **SRD (Devouring Blade):** «The Extra Attack of your Thirsting Blade invocation confers two extra attacks rather than one.»
- **Schritte:** Hexenmeister 5 mit Pakt der Klinge und Durstiger Klinge, zwei Angriffe im selben Zug.
- **Erwartet:** Zwei Angriffe in einer Aktion (mit Verschlingender Klinge drei).
- **Tatsächlich:** `attacksPer` bleibt 1. Der zweite Angriff meldet «Aktion schon verbraucht: Angriff wurde trotzdem ausgeführt (Regeln locker)» und schreibt der SL einen Regelhinweis. Bei strengen Regeln braucht es «Trotzdem (SL erlaubt)».
- **Vorschlag:** Anrufungen in `attacksPer` berücksichtigen. Die Einschränkung auf die Paktwaffe kennt die App nicht, dafür reicht ein Hinweis.
- **Aufwand:** klein (1–2 h)

### R-04 · mittel · Todesrettungswurf ignoriert Segnen und Schutzgegenstände
- **Ort:** `quelle/app.js:12690–12775` (`deathRoll`)
- **SRD:** Segnen: «Whenever a target makes an attack roll or a saving throw before the spell ends, the target adds 1d4». Umhang und Ring des Schutzes: «+1 bonus to Armor Class and saving throws». Leuchtfeuer der Hoffnung: «Advantage on Wisdom saving throws and Death Saving Throws».
- **Schritte:** Kämpfer 5 auf 0 TP, gewürfelte 9. a) mit Segnen, W4 = 4. b) mit Umhang des Schutzes.
- **Erwartet:** a) 13, b) 10, beides Erfolg.
- **Tatsächlich:** Beide Male «9 · Fehlschlag». Der gewöhnliche Rettungswurf rechnet Segnen richtig ein. Erschöpfung zählt auch hier, nur die Boni fehlen.
- **Vorschlag:** Segnen und allgemeine Rettungswurf-Boni (Gegenstände, «Sonstiges», eigene Aura siehe R-07) addieren, natürliche 1 und 20 unverändert lassen. Für Leuchtfeuer der Hoffnung den Vorteil-Schalter gelten lassen.
- **Aufwand:** klein (2 h mit Tests)

### R-05 · mittel · «Durchspalten» streicht auch den magischen Waffenbonus
- **Ort:** `quelle/app.js:1837` (`if (d.cleave && flat > 0) flat = 0`)
- **SRD (Cleave):** «the second creature takes the weapon's damage, but don't add your ability modifier to that damage unless that modifier is negative.»
- **Schritte:** Zweihandaxt +2, STÄ 16, Angriff und Durchspalten.
- **Erwartet:** 1W12 +2 am zweiten Ziel.
- **Tatsächlich:** 1W12 ohne Bonus. Beim Zusatzangriff mit leichter Waffe eine Zeile weiter unten ist es richtig gelöst (nur der Attributsmodifikator entfällt).
- **Vorschlag:** Gleiche Rechnung wie beim Zusatzangriff.
- **Aufwand:** sehr klein (30 min)

### R-06 · mittel · Zauber-Kurztexte widersprechen dem SRD 5.2.1
- **Ort:** `quelle/spells*.js` (Texte). Würfel, Rettungswürfe, Dauer, Wirkzeit und Steigerung in den Mechanikdaten stimmen.
- **Nachgestellt:** Textabgleich App gegen SRD, alle 339 gemeinsamen Zauber.

| Zauber | App | SRD 5.2.1 |
|---|---|---|
| Heldenmahl | Immunität gegen verängstigt und Gift, Vorteil auf WEI-Rettungswürfe | Resistenz gegen Giftschaden, immun gegen verängstigt und vergiftet, kein WEI-Vorteil |
| Ebenenwechsel | «oder: Ein Ziel verbannen (CHA-Rettungswurf)» | gibt es nicht mehr, nur du und bis zu acht Willige |
| Gasförmige Gestalt | Resistenz gegen nichtmagischen Schaden | Resistenz gegen Wucht, Stich, Hieb; immun gegen liegend; Vorteil auf STÄ-, GES- und KON-Rettungswürfe |
| Tiere herbeirufen | Zug dort beginnen | Zug dort beenden |
| Arkane Hand | Packen 2W6 + Mod | 4W6 + Mod, +2W6 je höherem Grad |
| Verwirrung des Geistes | keine Zauber, Nachteil auf Angriffe | keine Zauber und keine Magieaktion, kein Nachteil; bei Erfolg halber Schaden |
| Ansteckung | «Krankheit nach Wahl, die ein Attribut schwächt» | vergiftet, Nachteil auf Rettungswürfe eines gewählten Attributs, drei Erfolge oder drei Fehlschläge |
| Kontakt zu anderen Ebenen | «Wahnsinn» | kampfunfähig bis zur langen Rast |
| Kältegriff, Strahl der Übelkeit | bis zu deinem nächsten Zug | bis zum Ende deines nächsten Zuges |
| Wächter des Glaubens, Feuersturm | halber Schaden bei Erfolg fehlt | halber Schaden bei Erfolg |
| Metall erhitzen | KON-Rettungswurf und Nachteil fehlen | Gegenstand fallen lassen oder Nachteil auf Angriffe und Attributsproben |
| Unwiderstehlicher Tanz | Zustand bezaubert fehlt (auch in `SPELL_COND`) | Ziel ist bezaubert |

- **Vorschlag:** Texte gesammelt korrigieren. Vorher prüfen, ob ein Text als Mechanik gelesen wird, und mechanische Daten vor und nach der Änderung vergleichen.
- **Aufwand:** mittel (2–3 h, Texte vom PO freigeben lassen)

### R-07 · tief · Aura des Schutzes wirkt auch bei kampfunfähigem Paladin
- **Ort:** `quelle/calc.js:508`
- **SRD:** «The aura is inactive while you have the Incapacitated condition.»
- **Schritte:** Paladin 6, CHA 16, Zustände betäubt und kampfunfähig setzen.
- **Erwartet / tatsächlich:** KON-Rettungswurf 0 / weiterhin +3.
- **Vorschlag:** Aura bei Zuständen mit `incap` auf 0. Betrifft den Paladin selbst; Boni an Mitspieler prüft die SL.
- **Aufwand:** klein (1 h)

### R-08 · tief · «Ausweichen» gibt Vorteil trotz Bewegungsrate 0
- **Ort:** `quelle/app.js:798–805`
- **Beleg:** nicht im Paket. [D&D Wiki, SRD 5.2](https://new.dnd-wiki.org/wiki/Dash_(5e24)) und [Roll20](https://roll20.net/compendium/dnd5e/Rules:Actions?expansion=33335): «You lose these benefits if you have the Incapacitated condition or if your Speed is 0.» Am offiziellen PDF nicht gegengelesen.
- **Schritte:** Ausweichen wählen, Zustand gepackt (Bewegungsrate 0), GES-Rettungswurf.
- **Erwartet / tatsächlich:** normal / Vorteil.
- **Vorschlag:** `c.speed > 0` als Bedingung ergänzen.
- **Aufwand:** sehr klein (30 min)

### R-09 · tief · «Unbändiger Kampfrausch» würfelt ohne Erschöpfung und Segnen
- **Ort:** `quelle/app.js:12167–12172`
- **SRD (Exhaustion):** Jeder W20-Wurf sinkt um 2 je Erschöpfungsstufe.
- **Schritte:** Barbar 11, Erschöpfung 3, fällt im Kampfrausch auf 0 TP, gewürfelte 6, Bonus +6.
- **Erwartet / tatsächlich:** 6 und Fehlschlag gegen SG 10 / 12 und Erfolg, Held steht mit 22 TP. Segnen fehlt laut Code ebenso (nicht eigens ausgelöst).
- **Vorschlag:** Denselben Wurfweg wie andere Rettungswürfe nutzen.
- **Aufwand:** klein (1 h)

### R-10 · tief · Goliath: Traglast nicht verdoppelt
- **Ort:** `quelle/calc.js:1053`
- **SRD (Powerful Build):** «You also count as one size larger when determining your carrying capacity.»
- **Schritte:** Mensch und Goliath mit STÄ 16 vergleichen.
- **Erwartet / tatsächlich:** 120 kg und 240 kg / beide 120 kg, obwohl der Merkmaltext der App die Regel nennt. Folge: falsche Überladungswarnung.
- **Aufwand:** sehr klein (30 min)

### R-11 · tief · Shillelagh kann einen Angriff verschlechtern
- **Ort:** `quelle/calc.js:1389` (`if (shill) ab = shillAb`)
- **SRD:** «you **can** use your spellcasting ability instead of Strength».
- **Schritte:** Druide 1, STÄ 18, WEI 12, Kampfstab, Shillelagh aktiv.
- **Erwartet / tatsächlich:** Angriff bleibt +6 / fällt auf +3. Selten, weil Druiden meist mehr WEI haben.
- **Vorschlag:** Nur wechseln, wenn der Modifikator besser ist.
- **Aufwand:** sehr klein (15 min)

### R-12 · tief · «Unbezwingbare Stärke» (Barbar 18) nur als Text
- **Ort:** `quelle/app.js:921` (`d20`)
- **SRD:** «If your total for a Strength check or Strength saving throw is less than your Strength score, you can use that score in place of the total.»
- **Schritte:** Barbar 18, STÄ 20, STÄ-Rettungswurf mit gewürfelter 2.
- **Erwartet / tatsächlich:** 20 / 13, kein Hinweis. Das vergleichbare «Verlässliche Talent» des Schurken rechnet die App ein.
- **Aufwand:** klein (1 h)

### R-13 · tief · Materialangaben einzelner Zauber falsch
- **Ort:** `quelle/spells*.js` (`mat`, `matCost`, `matUsed`)
- Schutz vor Gut und Böse: Weihwasser ab 25 GM, wird verbraucht (App: weder Kosten noch Verbrauch). Untote erschaffen, Verbot, Programmierte Illusion: App «wird verbraucht», im SRD nicht. Arkanes Schwert: 250 GM nicht als Kosten markiert. Gefangenschaft: SRD verlangt eine Statuette ab 5000 GM, die App ein Pergament.
- **Folge:** Falscher Eintrag «Material verbraucht» und falsche Sperre bei Bestienzaubern.
- **Aufwand:** klein (1 h)

### Ohne Befund
- **Zauber:** 339 Zauber automatisch verglichen: Wirkzeit, Dauer, Komponenten, Rettungswurf, halber Schaden, Würfel, Heilung, Steigerung.
- **Waffen und Rüstungen:** 38 Waffen (Würfel, Eigenschaften, Meisterschaft, Reichweite), 12 Rüstungen und Schild.
- **Tabellen:** Zauberplätze, vorbereitete Zauber, Zaubertricks, Paktplätze, Mehrklassen-Zauberstufe.
- **Nachgestellt:** Konzentration (endet bei kampfunfähig, Wurf auch bei Schaden an temporären TP), Heilung von 0 TP, Mehrklassen-Voraussetzungen, kurze Rast gibt Hexenmeister/Magier nur Paktplätze zurück, Stufenaufstieg erhöht TP und TP-Maximum, «Bedrängen» läuft nach dem nächsten eigenen Zug ab.
- **Im Code gelesen, nicht ausgelöst:** ein Zauberplatz pro Zug, Tatendrang ohne Magieaktion, kritische Würfel verdoppelt, Hinterhältiger Angriff, Göttliches Niederstrecken, automatischer kritischer Treffer bei gelähmt/bewusstlos.
- **Durchgelesen, nicht Wort für Wort verglichen:** Merkmaltexte der 12 Klassen, Spezies, Hintergründe, Anrufungen, Zustände.

### Offene Fragen (ohne Beleg)
- **Kurze Rast bei 0 TP:** Die App erlaubt sie, gibt Ressourcen und Paktplätze zurück, heilt aber nicht (nachgestellt: Tatendrang und Zweiter Atem zurück, 0 TP). Nach meiner Kenntnis verlangt D&D 2024 mindestens 1 TP. Belegt fand ich das nur in einem Forumsbeitrag, nicht im SRD-Text.
- **Waffenmeisterschaft bei Mehrklassen:** Die App nimmt den höchsten Wert statt der Summe. Kein Beleg gefunden, nicht nachgestellt.

### Nicht geprüft
- Metamagie, Tiergestalt und Verwandlungen im Ablauf, Zustandsdauern über mehrere Runden, Reihenfolge von Resistenz und Verwundbarkeit.
- Monsterwerte über den vorhandenen `srd.test.js` hinaus (feldgenau: bekannt als FC-010).
- Eigene Klassen und Unterklassen («✦»), dafür gibt es keinen SRD-Beleg.

## Bereich 4: Bedienung am Handy

Stand der Prüfung: Zweig `claude/grossaudit-korrekturen` (95dde2e). Echte App-Fassung in Chromium, 390×844, eine SL und ein Spieler an einem lokalen Server. Massstab: weniger Tipps, weniger Lesen, keine neuen Funktionen. Zeilenangaben gelten für diesen Zweig.

### B-01 · hoch · Treffer ohne gewähltes Ziel: der Schaden verpufft still
- **Ort:** `quelle/app.js:2058` (Anfrage nur mit `d.tgt`), Zielauswahl `quelle/rules.js:351`
- **Schritte:** SL startet einen Kampf mit 3 Goblins. Spieler ist am Zug, tippt «Angriff», dann «Treffer – Schaden würfeln». Das Feld «Ziel» steht auf «— kein bestimmtes —» und wird nicht verlangt.
- **Erwartet / tatsächlich:** Die SL bekommt die Schadensanfrage. / Der Spieler sieht «Schaden 10», die SL bekommt keine Anfrage, die Goblins behalten 10 TP, keinen Hinweis gibt es auf beiden Geräten. Mit gewähltem Ziel kommt die Anfrage an.
- **Vorschlag:** Fehlt am Online-Tisch mit SL das Ziel, nach «Treffer» einmal «Wen triffst du?» mit den lebenden Gegnern als Knöpfen zeigen, dazu «ohne Ziel». Bei nur einem Gegner ihn direkt vorwählen.

### B-02 · mittel · Würfelmeldung verdeckt «Zug beenden»
- **Ort:** Würfelmeldung `#toast` (`quelle/app.js:2942`) über der Zugleiste `#turnpill`
- **Schritte:** Schaden würfeln, danach sofort «Zug beenden» tippen.
- **Erwartet / tatsächlich:** Der Zug endet. / Die Meldung liegt rund 5 s über der Leiste, der Tipp öffnet den Würfelverlauf, der Zug läuft weiter.
- **Vorschlag:** Meldung über die Leiste setzen, solange diese sichtbar ist.

### B-03 · tief · Leerer Schritt «Zauber» für Klassen ohne Zauber
- **Ort:** `quelle/app.js:60` (`STEPS`)
- **Nachgestellt:** Kämpfer Stufe 1, Schritt 5 zeigt nur «wirkt keine Zauber».
- **Vorschlag:** Schritt beim Weiter- und Zurückgehen überspringen, wenn es nichts zu wählen gibt.

### B-04 · tief · Heldenbau: Nebensachen stehen zwischen dem Neuling und «Weiter»
- **Gemessen (Kämpfer Stufe 1):** Schritt «Klasse» 4,3 Bildschirme, «Abschluss» 3,9. «Herkunft» → liegt unter Multiclassing-Erklärung und Merkmalstabelle, «Losspielen» unter Porträt, Würfel-Set, Gesinnung und Notizen. «Losspielen» steht zweimal da, der Name wird zweimal abgefragt.
- **Vorschlag:** Multiclassing auf Stufe 1 zuklappen. Im Abschluss Würfel-Set, Gesinnung und Notizen in ein zugeklapptes «Mehr (freiwillig)», nur ein «Losspielen».

### B-05 · tief · SL im Kampf: oberstes Drittel ohne Nutzen
- **Gemessen:** Im Zug eines Gegners beginnt die Kampfkarte erst bei rund 375 von 844 Pixeln. Darüber: Raumname, Name eingeben, abgeben, «Ich spiele selbst mit», Würfe teilen, Zum Bogen, Verlassen, Einladen. Der Gegnerangriff selbst ist gut: sichtbar ohne Aufklappen, ein Tipp.
- **Vorschlag:** Bei laufendem Kampf diesen Kopf auf eine Zeile mit «⋯» zuklappen. Nichts entfernen.

### Ohne Befund
- Raum erstellen und beitreten, Initiative-Dialog, Angriff bis Schaden (2 Tipps), Anfrage an die SL mit Vorschlag (1 Tipp), Gegnerangriff der SL. Keine JavaScript-Fehler.

### Nicht geprüft
- Zauberwirker im Ablauf, Rast, Stufenaufstieg, Beute, Tablet, echte Handys, Bildschirmleser.

## Vertiefung mit Prüfagenten (24.12.)

Sieben Agenten haben je ein Gebiet am Stand 95dde2e geprüft. Aufgenommen ist nur, was danach ein zweites Mal unabhängig nachgestellt wurde. Aufwand je Befund klein, wenn nichts anderes steht.

### Kampf und Tisch
- **K-01 · hoch · Kampf bleibt hängen.** `app.js:11758`. SL entfernt den Gegner am Zug, oder der Spieler am Zug verlässt den Raum. Erwartet: der Nächste ist dran. Tatsächlich: Leiste zeigt «Kampf beginnt – Initiative würfeln», «Weiter ▸» fehlt; es bleiben «Neue Begegnung» und «Kampf beenden». Vorschlag: «Weiter ▸» auch zeigen, wenn der Zug gesetzt ist, die Figur aber fehlt.
- **K-02 · hoch · Gegner einsetzen verpufft oder verdoppelt.** `encounter.js:944, 976`. Anzahl 2 tippen, direkt «In den Kampf einsetzen». Handy: 0 Gegner, Dialog offen. Maus: 2 Gegner, Dialog offen, zweiter Klick ergibt 4. Vorschlag: bei Zahlenfeldern den Dialog nicht neu aufbauen; nie neu zeichnen, wenn er schon zu ist.
- **K-03 · hoch · Gruppenrast verpufft und gilt als erhalten.** `extra.js:4170`. SL vergisst das Kampfende und gibt eine Rast. Spieler: «Lange Rast» und zugleich «Keine Rast im Kampf», TP und Plätze bleiben. SL sieht «✓», nachgeholt wird nichts. Vorschlag: erst nach erfolgter Rast als erhalten merken; SL vor dem Senden fragen, wenn der Kampf noch läuft.
- **K-04 · mittel · Heilung vom Mitspieler geht beim Neuladen verloren.** `encounter.js:1511`. Abfrage «Eintragen?» offen, Seite neu: Abfrage weg, Platz der Heilerin verbraucht. Vorschlag: nachholen wie bei Schadensanfragen (`dmgReqLate`).
- **K-05 · mittel · SL sieht einen fremden Angriffswert.** `encounter.js:1560`. Initiative 12 würfeln, dann Magisches Geschoss: «Angriff 12 gegen RK 15». Vorschlag: W20 nur übernehmen, wenn der Name passt.
- **K-06 · mittel · ↶ nach Zustandszauber lässt den Zustand stehen.** `ux.js:272`. «Person festhalten», ↶: Platz und Konzentration zurück, Goblin bleibt gelähmt. Vorschlag: eigene Konzentrationseffekte mit beenden.
- **K-07 · mittel · Angefangene SL-Formulare werden geleert.** `app.js:9678`. Handout, EP und Beute ausfüllen, dann verdeckt würfeln: alles leer. Vorschlag: Feldwerte beim Neuzeichnen übernehmen.
- **K-08 · mittel · «Verdeckt würfeln» klappt nach dem Wurf zu.** `encounter.js:2364`. Das Ergebnis ist unsichtbar. Vorschlag: offen lassen.
- **K-09 · mittel · EP-Vorschlag und Beutewurf nach Neuladen weg.** `loot.js:89, 255`. Vorschlag: je Raum lokal merken.
- **K-10 · mittel · Abenteuer-Beute «An alle» vervielfacht sich.** `adventure.js:1388`. Jeder Held bekommt dieselbe Kiste und je 100 GM, ohne die sonst übliche Rückfrage. Vorschlag: vorhandene Rückfrage auch hier.
- **K-11 · mittel · Gerät ohne Helden: Initiative-Knopf tut nichts.** Einladungslink auf neuem Gerät, Kampf beginnt, Tipp: nur ein Fehler im Hintergrund. Vorschlag: «Held erschaffen oder laden» statt der Knöpfe.
- **K-12 · tief · Neuladen mitten im Zauber.** `app.js:8004`. Magisches Geschoss, Feuerball, Sengender Strahl, Brennende Hände: Platz verbraucht, Dialog weg. Vorschlag: wie den Waffenangriff vormerken.
- **K-13 · tief · ↶ nach Heilung:** Platz zurück, der Mitspieler kann trotzdem eintragen.
- **K-14 · tief · Hinweis «noch N weitere» fehlt,** wenn die zweite Schadensanfrage bei offenem Dialog eintrifft. Beide kommen an.
- **Ergänzung zu B-01:** gilt auch für Zauber ohne Ziel (Heilige Flamme): Der Spieler würfelt Schaden, die SL erhält nichts.

### Daten und Bogen
- **D-10 · hoch · «Änderungen verwerfen» verliert oder vervielfacht das Startpaket.** `app.js`, `editDrop`. Hintergrund antippen und verwerfen: Gold 18 → 4, fünf Gegenstände weg, Paket gilt als bezogen. Umgekehrt: Goldpaket nehmen, verwerfen, wiederholen: 205, 410, 615 GM. Vorschlag: Unterschied der Pakete beim Verwerfen zurückrechnen. Aufwand mittel.
- **D-11 · hoch · ↶ nimmt Beute und Eingetipptes mit zurück.** `ux.js:179, 272`. 7 Schaden, SL gibt 500 GM, ↶: Gold 750 → 250, ohne Hinweis. Vorschlag: nur die Felder zurücksetzen, die der Schritt geändert hat. Aufwand mittel.
- **D-12 · mittel · Waffe entfernen, dann ↶: Bonus springt auf eine andere Waffe.** `extra.js:806`, `ux.js:179`. Zusammen mit D-04 beheben.
- **D-13 · mittel · KON-Erhöhung beim Aufstieg: aktuelle TP bleiben zurück.** `app.js:12739`. 38/38 wird 38/42. Vorschlag: Zuwachs mitgeben.
- **D-14 · tief · Neuer Held ist nach dem Neuladen nicht aktiv.** `app.js:12436`. Er bleibt erhalten.
- **D-15 · tief · Gewürfelte TP beim Aufstieg nach «Abbrechen» neu würfelbar.** `extra.js:5232`. Am Vertrauenstisch hinnehmbar.

### Bedienung
- **B-06 · hoch · Rast am kleineren Handy nicht erreichbar.** `shell.html:1116`. Das Menü «Rast · ⋯» ist 714 px hoch und scrollt nicht. Bei 360×640, 375×667 und 390×664 liegen «Kurze Rast» und «Lange Rast» über dem oberen Rand. Vorschlag: Höhe begrenzen und scrollen.
- **B-07 · mittel · Würfelbecher auf kleinen Bildschirmen nicht schliessbar.** `shell.html:468`. Oberkante bei 320×568 −95 px, quer −229 px. Vorschlag: wie B-06.
- **B-08 · mittel · «Lehren der Ersten» springt in den falschen Schritt.** `app.js`, `warnTarget`.
- **B-09 · mittel · Punktekauf mit 27 freien Punkten gilt als fertig.** `app.js`, `buildOpen`. Sechsmal 8 ohne Rückfrage.
- **B-10 · tief · Kampfleiste macht die Seite bei 320 und 360 px zu breit** (363 px). `app.js:11750`.
- **B-11 · tief · Zurück-Taste im Browser verlässt die App,** auch mit offenem Dialog. Android-App nicht am Gerät geprüft.
- **B-12 · tief · Zusatzfertigkeiten bieten bereits Geübtes an,** danach folgt «eine andere wählen». `app.js:5257`.

### Regeln (SRD 5.2.1, Textfassung aus einem npm-Paket)
- **R-14 · hoch · Gemischter Schaden: «Halb» auf alles hervorgehoben.** `mechanics.js:630`. Zwerg, «21 Stich + Gift»: «Halb (10)» vorgeschlagen. SRD: «You have Resistance to Poison damage.» Vorschlag: bei gemischtem Schaden nur Hinweis.
- **R-15 · hoch · Tiergestalt mit falschen Werten.** `rules.js:2239`. Braunbär App STÄ 19/GES 10/KON 16, SRD 17/12/15; Wolf STÄ 12 statt 14; ebenso Löwe, Schwarzbär, Wildschwein, Riesenratte. Fertigkeiten der Tierform fehlen. `mobsaves.js` hat für Wolf und Braunbär die richtigen Boni. Der Riesenadler ist im SRD «celestial», kein Tier (PO entscheidet).
- **R-16 · mittel · «Alleskönner» zählt auf Initiative und reine Attributswürfe.** `calc.js:722, 952`. SRD: «any ability check you make that uses a skill proficiency you lack».
- **R-17 · mittel · «Angeborene Zauberei»: Zauber-SG bleibt gleich.** `calc.js:1167`. SRD: «The spell save DC of your Sorcerer spells increases by 1.»
- **R-18 · tief · Anrufungen ohne nötigen Pakt wählbar,** ohne Warnung. `app.js:5371`.
- **R-19 · tief · Waffen zählen nicht zum Gewicht.** `extra.js:1355`.
- **Frage an den PO:** Bei «Person festhalten» entscheidet der Spieler über den Rettungswurf des Gegners. Der Entscheid vom 15.12. sagt, Gegner würfelt die SL; der Code nimmt Zauber mit Zustand ausdrücklich aus.

### Ohne Befund
Alle 12 Klassen Stufe 1 und Aufstieg bis 5, Start auf Stufe 5 und 11 (Magier, Kämpfer), Mehrklasse Kleriker/Hexenmeister, Tiergestalt-Ablauf, temporäre TP, Bardische Inspiration, Paktmagie, Hochstufen, kurze Rast, beide Abenteuer öffnen, Einladungslink beim Start, Überraschung, gleiche Initiative, Verstärkung, verdeckte Würfe, SL-Neuladen im Kampf, Sicherung laden, Duplizieren.

### Nicht geprüft
Echte Handys und Safari, D&D-Beyond-PDF, legendäre Aktionen, alle Abenteuerkämpfe durchgespielt, Metamagie (die App zählt nur Punkte), eigene Inhalte «✦».

## Bereich 6: Tests

Ein Agent hat 21 Fehler absichtlich in eine Kopie eingebaut und die Suiten darüber laufen lassen. 15 wurden erkannt, einer war wirkungslos, fünf blieben unbemerkt. Die falschen Ergebnisse der fünf sind ein zweites Mal nachgestellt. **In der App sind diese fünf Stellen heute richtig; es fehlt nur der Schutz vor künftigen Fehlern.**

### T-01 · mittel · Fünf Kernregeln ohne Prüfung
| Eingebauter Fehler | Ergebnis richtig | Ergebnis mit Fehler |
|---|---|---|
| Ein Zauberplatz zu viel (`app.js:7475`) | 4 von 4 | 5 von 4 |
| Lange Rast senkt Erschöpfung nicht (`extra.js:4324`) | 2 → 1 | 2 → 2 |
| Lange Rast gibt Trefferwürfel nicht zurück (`extra.js:4307`) | 2 → 0 verbraucht | 2 → 2 |
| Konzentration: Schaden durch 3 statt 2 (`app.js:8265`) | SG 20 bei 40 Schaden | SG 13 |
| Gleiche Initiative: GES verkehrt (`app.js:11333`) | GES 4 vor GES 1 | GES 1 vor GES 4 |

- **Vorschlag:** Fünf kurze Prüfungen in `rules.test.js`. **Aufwand:** klein.

### T-02 · mittel · Release startet ohne Gesamttest
- **Ort:** `.github/workflows/build.yml`, `tests.yml:8`. Aus den Workflows gelesen, nicht ausgelöst.
- **Tatsächlich:** Ein Push auf `main` baut und veröffentlicht sofort. Der Gesamttest läuft nur auf Arbeitszweigen, `main` hat keine Pflichtprüfung. Heute schützt nur die Arbeitsweise.
- **Vorschlag:** Auf GitHub «Gesamttest» als Pflichtprüfung für `main` einstellen (macht der PO). Kein Code nötig.

### T-03 · tief · Zugleisten-Fuzz prüft nicht alle Klassen und bleibt bei null Fällen grün
- **Ort:** `tests/turnfuzz.test.js:19`, `tests/run-all.sh:302`.
- **Schritte:** `node tests/turnfuzz.test.js gibtsnicht` ergibt «ran 0 bad 0», Exit 0. In der Liste von `run-all.sh` fehlen Formwandler, Gedankenformer, Bollwerk, Fadenlenker, Vollstrecker und Seuchenträger.
- **Nachgeholt:** alle sechs Klassen einzeln, 1140 Aktionen, kein Fehler.
- **Vorschlag:** Sechs Klassen ergänzen, bei null Fällen Exit 1.

### Verdacht (nicht nachgestellt)
- `net.test.js:34`: «Klartext wird verworfen» prüft nach 1,2 s nur, dass nichts da ist. Käme die Nachricht später, bliebe der Test grün.
- `net.test.js` und `combat2.test.js` waren unter Last je einmal rot, danach grün.

### Ohne Befund
Alle Testdateien stehen in `run-all.sh`; kein verschluckter Fehlschlag gefunden (Suche im Code).

### Nicht geprüft
Lange Suiten (overlap, affe, zufallsspieler, klick, gross, kontrast, handy, desktop, echt, stimmung, perf) gegen die fünf unbemerkten Fehler; andere Zeitzonen; Mitternacht.
