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
- Zufallsbedienung mit rund fünf Durchläufen über alle Ansichten: Nach jedem Schritt geprüft, ob jede Änderung gespeichert ist, ob der Held ein Neuladen übersteht und ob «Alles sichern» sich wieder laden lässt. Keine Verletzung.
- Voller Rundlauf der Sicherung (Held, eigenes Monster, Begegnungen, Chronik, Kampagnenbuch, SL-Notizen) auf ein leeres Gerät: vollständig bis auf D-07.
- Zwei Tabs mit bestehendem Helden: Änderungen kommen an, echte Konflikte ergeben eine Kopie.

### Verdacht (nicht nachgestellt)
- **V-01** Android-App, sehr alte APK mit heruntergeladener neuerer Version: Wird die App in den ersten Sekunden geschlossen, startet danach die eingebaute alte Version (`quelle/appboot.js:58–62`). Kennt diese IndexedDB noch nicht, zeigt sie alte Helden. Braucht eine APK von vor dem Speicherwechsel zum Prüfen.
