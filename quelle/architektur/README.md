# A+ — Umstellung, E0/E1-Kandidat

PO-Freigabe 28.11.2026: SL als einzige schreibende Autorität für gemeinsame Tischdaten; lokale Charakterhoheit; Offlineaufträge dauerhaft vormerken und bei Wiederverbindung am aktuellen Zustand prüfen; SL-Wechsel manuell; bei Ablehnung Undo anbieten; inkompatible Tischversionen sperren; Gegnerlimit 300. Gleichzeitigkeit ist ein fachliches Ereignis, nicht Ankunftszeit. Wer am Zug ist entscheidet die Reihenfolge; bei Gegnerzügen die SL. Kein Deployment, keine neuen Spielfunktionen.

## Ausführung

Node 22.16.0:

```
node quelle/architektur/baseline-check.cjs
node quelle/architektur/aplus-kernel.test.cjs
```

E0 prüft ausdrücklich die **Existenz** der sechs dev.150-Fehler. Der Test muss auf dev.150 6/6 Gegenbeispiele melden; das bedeutet nicht, dass der Anwendungscode korrigiert ist. Die vier Baseline-Skripte sind unveränderte Originale. E1 modelliert die sechs Fehler, das neue Ereignisprotokoll und die Replikation als isolierten Kern. Keine Aufnahme in den Standalone-/Web-/App-Build. Kein Parallelbetrieb zweier produktiver Schreiber.

## Ereignisvertrag (Kandidat, noch kein produktives Format)

- Aufträge: intentId, room, epoch, basisSeq, actor, kind, fight sowie typisierte Nutzdaten. Doppelte identische Aufträge liefern dieselbe Quittung; gleiche ID mit verändertem Inhalt wird abgewiesen. Fachlich unzulässige Aufträge erhalten eine negative Quittung mit Grund. Alte Kampf-ID oder entfernte Ziele werden am aktuellen Stand geprüft. Kein Rücksetzen auf basisSeq.
- Getrennte Aktionen werden sequentiell angewendet. Ankunft ist nur eine technische Commit-Reihenfolge, nicht der Nachweis einer zeitlichen Spielreihenfolge. Nach Offlinephasen müssen nicht mehr gültige oder fachlich abhängige Aktionen abgelehnt werden. Keine pauschale Vertauschbarkeit von Schaden, Heilung, Todeseffekten oder Ressourcenauslösern annehmen.
- Gleichzeitige Wirkungen: ereignisId, turnToken, Manifest (vollständige Mitgliedermenge, vom Ereigniserzeuger festgelegt), Mitglieder und explizite Reihenfolge. Fragmente können in beliebiger Reihenfolge eintreffen. Unvollständig → keine fachliche Buchung; widersprüchliche Dublette → Fehler. Eine vollständige Gruppe wird ganz oder gar nicht gebucht. Eine bereits verarbeitete ereignisId kann nicht nochmals mit neuer intentId ausgeführt werden.
- Reihenfolgewahl: nur aktiver Zuginhaber; bei Gegnerzug SL. Im Modell gibt es einen ausdrücklich gewählten Standardmodus (keinen Zeitablauf). Modell-Standard: Effekt entfernen → Ressource verbrauchen → Schaden → Heilung → Effekt hinzufügen; Gleichstand nach der **vorab fachlich definierten** Manifestreihenfolge, niemals zufälliger ID oder Eingang. Das ist eine technische Modellentscheidung zur Prüfung und noch keine produktive neue D&D-Regel. Die UI muss die Standardreihenfolge sichtbar machen; für nicht modellierte Wirkungstypen ist die passende Regelreihenfolge vor Integration zu definieren.
- Die autoritative Ereignisdefinition, Akteurauthentifizierung, Quittungen/Outbox und ein dauerhafter Fragmentpuffer sind Aufgaben des späteren Adapters. Er muss verhindern, dass die Reihenfolge wählende Person die Mitgliedschaft oder Werte fremder Wirkungen verändert. Unvollständige Ereignisse dürfen nicht versehentlich als endgültig abgelehnter Auftrag verbucht werden. Der aktuelle Kern testet vollständige Gruppen und eine reine Assemblierung, keine dauerhafte Fragmentverwaltung.
- Replay/Übernahme: nur bestätigte Snapshots gleicher Autorität, monotone seq, gleiche seq mit anderem Inhalt ablehnen. Ein höheres epoch allein beweist keine sichere SL-Übernahme. Für E4 zuerst kontrollierte, dauerhaft gespeicherte Übergabe mit Stilllegung des alten Writers und Transfer der offenen Quittungen. Kein automatisches Failover. Bei Netzwerkpartition kann ein einzelner retained MQTT-Wert keinen globalen Schreiblock garantieren; ohne sichere Übergabe keine parallele schreibende Autorität behaupten. Rechte bleiben vertrauensbasiert, sofern keine zusätzliche Rollenabsicherung erfolgt.

## Abnahmetore

| Tor | Nachweis | Zustand |
|---|---|---|
| E0 | Originale D150-01..06 reproduzieren | 6/6 bestätigt |
| E1 Modell | Originalprototyp 13/13; neuer reiner Kern 27/27; 1'000 Szenarien, 21'024 Vergleiche, inklusive 24 Permutationen | bestanden im Modell |
| E1 Produktparität | Fachliche Zuordnung aller Mutationen, Effektquellen, Initiative, Konzentration, Zustände, temporäre TP, Begleiter, Aktionsökonomie, Monster-Reset, Effektdauer und Regeln. Keine Snapshot-Diff-Aufträge als Ersatz für semantische Aktionen. | offen |
| E2 | Ein atomarer IDB-Commit Kampf + Chronik + Quittung; keine Erfolgsmeldung vor Commit; Ausfall/Reload, Quarantäne pro fehlerhaftem Eintrag | nicht begonnen |
| E3 | Persistente Spieler-Outbox, Rollen und Wiederanlauf; echter MQTT-Broker 1 SL + 3 Spieler; Verlust/Duplikat/Umordnung | nicht begonnen |
| E4 | Übergabe und Fencing mit zwei SL-Geräten, Partition/Absturz, keine doppelte Bestätigung | nicht begonnen |
| E5 | Migration und Entfernung alter Schreibpfade erst nach Nachweis; native Browserpersistenz, vollständige Regression auf einem HEAD und echte Geräte | nicht begonnen |

## Grenzen und nächste Arbeit

Der Kern ist klein und absichtlich nicht der vollständige D&D-Reducer. Er kennt nur wenige Kampf- und Chronikaktionen, keine vollständige Initiative und keine native Speicherung. Er nutzt vollständige Kopien und unbegrenzte Quittungstabellen im Test; dies ist kein produktives Grössen- oder Laufzeitversprechen. Der separate ursprüngliche Prototyp besitzt Dateispeichertests, keine native IDB. Die sechs Produktbefunde bleiben offen. D150-03 (vergiftete Outbox) und D150-04/05 (falsche Quittung/Chronik) verschwinden nicht allein durch Zentralisierung. Persistenz, Quarantäne und Commit-Kopplung sind eigene Abnahmetore. Der alte Gegner-ID-Altfall bleibt offen.

Die 59 textuellen Schreibpfad-Fundstellen (siehe Inventar im Kontrollpaket) müssen auf semantische Aufträge abgebildet werden; die Zahl ist keine vollständige Laufzeitabdeckung. Vor E2 eine vollständige Aktions-/Regelmatrix erstellen. Bei E1-Produktparitätslücken keine Aktivierung. Ein Feature-Flag ist kein Datenrollback: Migration erst nach Export/Recovery-Test, neue Writer nie gleichzeitig mit alten aktivieren. Kein Rückbau vorhandener Reparaturen vor bestandenen Abnahmetoren.

## E1-Fortsetzung – dev.153

`node quelle/architektur/aplus-npc.test.cjs`: typisierte Gegneranlage (auch unbekannte TP), explizite Feldänderungen ohne Identitäts-/TP-Override, manuelle SL-TP-Korrektur, Heilung am aktuellen Zustand, halber Schaden, atomare Gruppenbuchungen, Zustandsmitgliedschaft und Befall-Bereinigung. 12 Testgruppen, 500 generierte Folgen, 20'000 Sollwertvergleiche (TP und Befall-Anwesenheit). Bestehender Kern weiterhin 27/27. E0 weiterhin 6/6 Fehler reproduziert. Keine Produktaktivierung.

`AKTIONSMATRIX.csv` ordnet die 59 bisherigen textuellen Schreibpfad-Fundstellen sowie sieben direkte updNpc-Aufrufer zu. Teilmodell bedeutet ausdrücklich weder vollständige Regelparität noch produktive UI-Anbindung; kein Eintrag ist zur Produktabnahme freigegeben. Direkte Zustandszuweisungen, Metadaten, lokale Heldenressourcen und Chronikpfade benötigen zusätzlich separate Inventare. Die isolierte NPC-Datenform verwendet max statt hpMax; Adapter, Schema-ID-Kompatibilität, Lebenszyklus, unbekannte HP, Monsterreferenz und Owner-Rechte sind vor Integration vollständig abzugleichen. Die neuen typisierten Aktionen sind noch nicht in der vollständigen gleichzeitigen Ereignisgruppe zugelassen. Befall-Dauer, Todbelege, Weitergabe, Konzentration, allgemeine Effektziele, temporäre TP des eigenen Helden, Initiative und Monster-Reset bleiben offene Paritätsbereiche. Keine neue Spielregel freigegeben.

E1-Produktparität bleibt offen. E2 nicht begonnen; keine doppelte Writer-Aktivierung.

## dev.154 — Initiative, gewöhnliche Effekte, Monsterressourcen
`aplus-turn.cjs` ergänzt im isolierten E1-Modell den expliziten Startmodus `initiative:true`. `turn_begin`/`turn_advance` leiten die Reihenfolge und Runden aus kanonischen Teilnehmerdaten ab. Erste Initiative entspricht `fightGo` (kein `effTick` oder Aufladungswurf); weitere Übergänge wie `nextTurn`, einschliesslich Anker nach Entfernen. Würfe werden als Ergebnisse eingespeist, nicht im Kern erzeugt. Der neue Modus weist alte untypisierte Schreibaktionen zurück. Alte Modellsuiten bleiben im bisherigen isolierten Modus reproduzierbar; keine zwei produktiven Pfade. Gewöhnliche Effekte mit Quelle/Ziel, Dauer, Konzentrations-ID, Kind-Effekten und Save-Remindern; Monsterdefinitionen mit Aufladungen, LA/LR, Angriffszähler. Bestiariumadapter muss autoritativ die Metadaten liefern. Typisierte HP-Effekte sind in vollständigen Gruppen zugelassen; gemischte Ereignisse und Autorisierung der einzelnen Ursprünge noch offen. Kein neuer Produktentscheid zu Regeln oder Datenformaten.

Tests: `node aplus-turn.test.cjs`; `node aplus-legacy-parity.test.cjs` (Differenztest gegen echte dev.150-Funktionen mit kontrollierten Abhängigkeiten, kein unabhängiger SRD-Abgleich); `node aplus-turn-mutation.test.cjs` (temporäre Kopien). Befall-Fachaktionen bewusst noch nicht im neuen Initiativemodus freigeschaltet; kein Umweg über alten untypisierten Effektpfad. Teilnehmerprojektionen brauchen vor Integration noch authentifizierte Quellrevisionen und Gerätewechselregeln; Ereignismanifeste und Rollenprüfung im Adapter offen. Private Konzentration, lokale Ressourcen und gemeinsame Ergebnisse müssen an der Grenze zwischen Charakterhoheit und Tischzustand getestet werden. E1 weiterhin offen; keine Produktaktivierung.

## dev.155 — Befall, Gruppenaktionen, Begleiter, Rettungswurfanforderungen
Isolierte neue Domänen `aplus-blight.cjs`, `aplus-table.cjs`. Markierung pro Verursacher/Ziel, Stufenstaffelung, Erneuerung, explizit bestätigte älteste Entfernung bei Kapazität, Verteilung/Versetzen, Todesbeleg aus verbindlicher HP-Transition, Status (Skip/Heilungsblock), höchster zulässiger periodischer Würfel und einmalige SL-Schadensbestätigung. Das neue Modell lässt die SL einen Betrag zwischen 0 und 2× Würfelergebnis bestätigen; endgültige Schadensmodifikatoren und UI müssen vor Produktintegration gegen die vorhandenen Regeln geprüft werden. Private Treffer-, Reichweiten- und Ressourcennachweise sind derzeit ausdrücklich Eingaben des noch fehlenden vertrauenswürdigen Adapters, keine vollständig autorisierten produktiven Aktionen. Gezielte Zersetzung, Schneller Befall, volle Aktionen-/Ressourcenkopplung noch offen. Keine Produktregel geändert. Todesbelege nur aus tatsächlicher HP-Änderung; bestehende Fehler zu historischen IDs nicht durch Modelltests als behoben erklären.

Gruppenanlage und Gruppenbedingungen atomar; Begleiter in gemeinsamer Initiative mit Besitzer/Held/Comp-ID, private TP bleiben ausserhalb des Kampf-Snapshots. Rettungswurfanforderung mit Ergebnis pro adressiertem Spieler, Grundschaden und Folgen; privates Entrinnen, Resistenzen, tatsächlicher Ressourcen-/TP-Commit und Quittung noch offen. Das historische 10-Anforderungen-Fenster bleibt als Modellannahme erhalten; ausstehende Anforderungen bei Überlauf und lokale Wiederherstellung sind vor Integration zu prüfen. Ereignisgruppen für verschiedene Quellen benötigen weiterhin ein autoritativ gespeichertes Manifest; die bisherige Modell-API ist kein abgesicherter Netzwerkvertrag.

Neue Tests `aplus-blight.test.cjs`, `aplus-table.test.cjs`, `aplus-blight-mutation.test.cjs`. Vergleich gegen tatsächliches `hpEffectAdvance` aus dev.150 für Dauer/Skip, keine vollständige Befall-Parität. Weiterhin keine E1-Produktabnahme; E2–E5 nicht begonnen. Keine Änderungen ausserhalb `quelle/architektur`.
