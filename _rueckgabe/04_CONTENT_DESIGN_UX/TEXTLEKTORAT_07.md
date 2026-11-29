# Textlektorat 07 – Gegenstände, Bestiarium, UI

Basis dev.198. Nur Änderungsvorschläge. Regeltexte vor Einbau auf Parserwirkung und fachliche Bedeutung prüfen.


## C07-01 – MAGIC_ITEMS[gloves-swimming].text

**Alt:** Kletter- und Schwimmbewegung gleich deiner Bewegungsrate, +5 auf Athletik dafür.

**Neu:** Deine Kletter- und Schwimmbewegung entsprechen deiner Bewegungsrate. +5 auf Athletik beim Klettern oder Schwimmen.

**Grund:** Bezug des Bonus explizit.


## C07-02 – MAGIC_ITEMS[cloak-displacement].text

**Alt:** Angriffe gegen dich haben Nachteil. Erleidest du Schaden, wirkt er bis zu deinem nächsten Zug nicht.

**Neu:** Angriffe gegen dich haben Nachteil. Erleidest du Schaden, setzt diese Wirkung bis zu deinem nächsten Zug aus.

**Grund:** Pronomenbezug klären.


## C07-03 – MAGIC_ITEMS[ring-xray].text

**Alt:** Magieaktion: 1 Minute durch feste Stoffe sehen (9 m). Mehrmals täglich: KON SG 15, sonst Erschöpfung.

**Neu:** Magieaktion: 1 Minute durch feste Stoffe sehen (9 m). Bei mehrmaliger täglicher Nutzung: KON SG 15, sonst Erschöpfung.

**Grund:** Bedingung lesbarer, keine konkrete neue Schwelle festlegen.


## C07-04 – MAGIC_ITEMS[gloves-snaring].text

**Alt:** Reaktion: Fernkampfschaden um 1W10 + GES verringern; bei 0 fängst du das Geschoss.

**Neu:** Reaktion: Fernkampfschaden um 1W10 + GES verringern. Bei 0 Schaden fängst du das Geschoss.

**Grund:** 0 bezieht sich auf den verbleibenden Schaden.


## C07-05 – MAGIC_ITEMS[oil-sharpness].text

**Alt:** Waffe oder 20 Geschosse werden 1 Stunde zu +3.

**Neu:** Waffe oder 20 Geschosse erhalten für 1 Stunde einen Bonus von +3.

**Grund:** Verständlicher Satz; keine zusätzlichen Wirkungen definieren.


## C07-06 – MAGIC_ITEMS[robe-eyes].text

**Alt:** Vorteil auf Wahrnehmung (Sicht), Dunkelsicht 36 m, siehst Unsichtbares und Ätherisches.

**Neu:** Vorteil auf Wahrnehmung (Sicht), Dunkelsicht 36 m. Du siehst Unsichtbares und Ätherisches.

**Grund:** Satzbau.


## C07-07 – MAGIC_ITEMS[sword-wounding].text

**Alt:** Treffer: +2W6 nekrotisch und KON SG 15, sonst keine Heilung bis zum Beginn deines nächsten Zuges.

**Neu:** Treffer: +2W6 nekrotischer Schaden. Misslingt der KON-Rettungswurf gegen SG 15, kann das Ziel bis zum Beginn deines nächsten Zuges keine Heilung erhalten.

**Grund:** Rettungswurf und Folge klar trennen.


## C07-08 – MAGIC_ITEMS[ring-evasion].text

**Alt:** 3 Ladungen: Reaktion, um einen misslungenen GES-Rettungswurf in einen Erfolg zu verwandeln.

**Neu:** 3 Ladungen: Als Reaktion kannst du einen misslungenen GES-Rettungswurf in einen Erfolg verwandeln.

**Grund:** Vollständiger Satz.


## C07-09 – MAGIC_ITEMS[dragon-scale].text

**Alt:** +1 RK, Vorteil auf Rettungswürfe gegen Drachenodem und Resistenz gegen die Schadensart des Drachen. 1× pro Tag nächsten Drachen dieser Art spüren.

**Neu:** +1 RK, Vorteil auf Rettungswürfe gegen Drachenodem und Resistenz gegen die Schadensart des Drachen. 1× pro Tag kannst du den nächsten Drachen dieser Art spüren.

**Grund:** Vollständiger Satz.


## C07-10 – MAGIC_ITEMS[staff-striking].text

**Alt:** Kampfstab +3. 10 Ladungen: Treffer +1W6 Energie pro Ladung (bis 3).

**Neu:** Kampfstab +3. 10 Ladungen: Bei einem Treffer +1W6 Energieschaden pro Ladung (bis 3).

**Grund:** Art der Zusatzwirkung verständlich benennen.


## C07-11 – BESTIARY[orc][8]

**Alt:** Aggressiv: Bonusaktion bis zur Bewegungsrate auf einen Feind zu.

**Neu:** Aggressiv: Als Bonusaktion bewegt er sich bis zu seiner Bewegungsrate auf einen Feind zu.

**Grund:** Handlung und Akteur klar.


## C07-12 – BESTIARY[giant-goat][8]

**Alt:** Rammen nach 6 m Anlauf: +2W4 Wucht und liegend. Trittsicher.

**Neu:** Rammen nach 6 m Anlauf: +2W4 Wuchtschaden; das Ziel liegt am Boden. Trittsicher.

**Grund:** Zustand bezieht sich auf Ziel.


## C07-13 – BESTIARY[purple-worm][8]

**Alt:** Mehrfachangriff: Biss und Schwanzstachel. Biss packt (Entkommen SG 19), festgesetzt. Verschlucken: STÄ SG 19, Säure pro Zug.

**Neu:** Mehrfachangriff: Biss und Schwanzstachel. Biss: Das Ziel wird gepackt (Entkommen SG 19) und festgesetzt. Verschlucken: STÄ SG 19, Säure pro Zug.

**Grund:** Zielzustände eindeutig.


## C07-14 – BESTIARY[remorhaz][8]

**Alt:** Biss packt (Entkommen SG 17), festgesetzt. Hitzeaura: Berührung 3W6 Feuer. Verschlucken: STÄ SG 19.

**Neu:** Biss: Das Ziel wird gepackt (Entkommen SG 17) und festgesetzt. Hitzeaura: Berührung 3W6 Feuerschaden. Verschlucken: STÄ SG 19.

**Grund:** Zielzustände und Schadensart eindeutig.


## C07-15 – BESTIARY[ghast][8]

**Alt:** Klaue: KON SG 10 oder gelähmt (bis zum Ende seines nächsten Zuges, nicht Untote). Gestank: KON SG 10 oder vergiftet.

**Neu:** Klaue: KON SG 10 oder gelähmt (bis zum Ende seines nächsten Zuges; ausgenommen Untote). Gestank: KON SG 10 oder vergiftet.

**Grund:** Ausnahme verständlich; Bezug des Zuges bewusst nicht geändert.


## C07-16 – BESTIARY[nightmare][8]

**Alt:** Ätherischer Schritt mit Reiter. Verleiht Licht 3 m.

**Neu:** Ätherischer Schritt mit Reiter. Strahlt Licht in 3 m aus.

**Grund:** Unnatürliche Formulierung korrigieren.


## C07-17 – BESTIARY[shield-guardian][8]

**Alt:** Mehrfachangriff: zwei Fäuste. Schützt seinen Träger (Schaden geteilt), speichert einen Zauber.

**Neu:** Mehrfachangriff: zwei Faustangriffe. Schützt seinen Träger (Schaden geteilt) und speichert einen Zauber.

**Grund:** Angriff statt Körperteil benennen.


## C07-18 – BESTIARY[giant-crab][8]

**Alt:** Schere packt (SG 11). Amphibisch.

**Neu:** Schere: Das Ziel wird gepackt (SG 11). Amphibisch.

**Grund:** Ziel klar benennen, SG unverändert.


## C07-19 – appJoinHtml / Intro

**Alt:** Handys und PCs spielen zusammen: Alle im selben Raum sehen Würfe, Initiative und die Gruppe live. Kein Konto nötig.

**Neu:** Handy, Tablet und PC spielen zusammen. Bei bestehender Verbindung werden Initiative und gemeinsame Gruppendaten synchronisiert. Bei Würfen bestimmt die gewählte Sichtbarkeit, wer sie sehen kann. Kein Konto nötig.

**Grund:** Live-Synchronisation nicht ohne Verbindung versprechen.


## C07-20 – appJoinHtml / Raum erstellen

**Alt:** Gib deiner Runde einen Namen – die App hängt einen Zufallscode an, damit niemand Fremdes hineinfindet.

**Neu:** Gib deiner Runde einen Namen. Die App ergänzt einen Zufallscode. Teile den vollständigen Raumcode nur mit deiner Gruppe.

**Grund:** Keine absolute Sicherheitsgarantie.


## C07-21 – transferHtml / Anleitung

**Alt:** Vom Handy auf den PC oder umgekehrt: Auf dem alten Gerät „Senden“ tippen, auf dem neuen Gerät den Code eingeben. Beide Geräte brauchen Internet.

**Neu:** Tippe auf dem bisherigen Gerät auf „Aktiven Helden senden“. Gib den Code auf dem anderen Gerät ein und tippe auf „Empfangen“. Beide Geräte brauchen Internet.

**Grund:** Tatsächliche Schaltflächen verwenden; geräteneutral.


## C07-22 – Speicherfehler / bannerToast

**Alt:** Sichere deine Helden jetzt über „Exportieren“.

**Neu:** Öffne die Heldenübersicht und tippe auf „Alles sichern“.

**Grund:** Tatsächlich vorhandene Aktion für alle Helden benennen.


## C07-23 – renderBuild / Klassensuche

**Alt:** Klasse wählen / suchen

**Neu:** Klasse suchen

**Grund:** Die Beschriftung eines Suchfelds nicht mit einer Auswahlaktion vermischen.
