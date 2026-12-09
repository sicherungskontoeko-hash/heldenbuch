# Fablecrown als App – Anleitung

Fablecrown (bisher «Heldenbuch») gibt es als Web-App, als Android-App und als PC-Programm. Alle Formen können miteinander spielen, sobald sie im selben **Raum** sind.

| Form | Für wen |
|---|---|
| **Web-App** (Link) | iPhone, iPad, Android, PC – «Zum Home-Bildschirm» |
| **Android-App (APK)** | wer eine echte App installieren möchte |
| **PC-Programme** (Windows, Mac, Linux) | Spielleitung am Laptop, Claude Desktop als Co-Spielleiter |

---

**Download für alle Geräte (ein Link zum Weitergeben):** https://sicherungskontoeko-hash.github.io/heldenbuch/download.html

## 1. Sofort loslegen

1. Den Download-Link oben öffnen. Die Seite zeigt dein Gerät zuerst.
2. App installieren (siehe unten) oder die Web-App direkt im Browser öffnen.
3. Fertig. Deine Helden bleiben auf deinem Gerät. Der Online-Tisch funktioniert in allen Formen.

> Tipp: Sichere deine Helden ab und zu (**Helden → Alles sichern**) und behalte die Datei.

> Helden aus **D&D Beyond**: dort beim Charakter «Export PDF» wählen, dann in Fablecrown unter **Helden → Helden aus Datei laden** das PDF öffnen. Vor dem Anlegen siehst du, was übernommen wird. Inhalte ausserhalb des freien SRD (z. B. Oath of Vengeance) legt die App als Hausregel nur auf deinem Gerät an.

---

## 2. Installieren und aktualisieren

Neue Versionen baut GitHub automatisch bei jeder Veröffentlichung (Web-App, Android, Windows, Mac, Linux) und legt sie unter **Releases** ab. Die Download-Seite zeigt immer die neueste.

- **Android:** `Fablecrown.apk` auf dem Handy herunterladen und öffnen. Beim ersten Mal fragt Android, ob Installationen aus dieser Quelle erlaubt sind – erlauben. Danach aktualisiert sich die App selbst. (Alternativ: Web-App-Link in Chrome öffnen → Menü ⋮ → **App installieren**.)
- **iPhone/iPad:** Web-App-Link in **Safari** öffnen → Teilen-Symbol → **Zum Home-Bildschirm**. Fablecrown erscheint wie eine App und läuft auch offline. Nicht nur im Browser lassen, sonst kann iOS die Daten löschen.
- **Windows:** `Fablecrown-Setup.exe` starten. Meldet Windows «Der Computer wurde geschützt»: **Weitere Informationen → Trotzdem ausführen** (die App ist nicht kostenpflichtig signiert).
- **Mac:** `Fablecrown.dmg` öffnen, Fablecrown in **Programme** ziehen (eine ältere «Heldenbuch»-App danach löschen; die Helden bleiben erhalten). Beim ersten Start **Rechtsklick → Öffnen**.
- **Linux:** `Fablecrown.AppImage` ausführbar machen und starten.

---

## 3. Gemeinsam spielen

1. **Spielleitung:** unten auf **Tisch** → Name der Runde eingeben → **Raum erstellen**.
2. Auf **Per WhatsApp einladen** tippen. Die Nachricht enthält den **Raumcode** (und bei der Web-App einen Link, der direkt beitritt).
3. **Spieler:** **Tisch** → Raumcode eingeben → **Beitreten**. Den ganzen Einladungstext oder Link einfügen geht auch, die App nimmt den Code heraus.
4. Ab jetzt sehen alle die Würfe, die Gruppe, die Initiative und wer am Zug ist – egal ob Handy, Tablet oder PC.

Gut zu wissen:

- **Spielleitung ist, wer den Raum erstellt.** Spieler tippen nicht auf «übernehmen» neben «Spielleitung: …». Das ist nur für einen abgesprochenen SL-Wechsel gedacht, und die App fragt vorher nach.
- Es braucht **kein Konto** und **keinen eigenen Server**. Die Geräte verbinden sich über einen kostenlosen öffentlichen Vermittlungsserver (MQTT).
- Wer den Raumcode kennt, kann mitlesen. Teile ihn nur mit deiner Gruppe. Am Tisch gehen Name, Klasse, TP, RK, Zustände und Würfe mit, dazu für die Spielleitung die Geschichte (Vorgeschichte, Stärken, Schwächen, Aussehen) und eine Übersicht der Werte und Fähigkeiten – nicht der ganze Held.
- Der Online-Tisch ist für vertraute Runden gedacht: Wer im Raum ist, gilt als vertrauenswürdig. Eine absichtlich veränderte App könnte sich zum Beispiel als Spielleitung ausgeben. Für öffentliche Runden mit Unbekannten ist der Tisch nicht ausgelegt.
- **Nach einem längeren Funkloch kurz abgleichen.** Kurze Aussetzer holt die App von selbst nach. War ein Gerät länger als etwa eine Minute offline, kommt nicht immer alles an, was inzwischen am Tisch geschah. Die App zeigt dann «Wieder verbunden» – vergleicht in diesem Fall TP und Zustände kurz mit der Spielleitung. Die grüne Verbindungsanzeige allein heisst noch nicht, dass alles abgeglichen ist.
- **Vor einem Update laufende Kämpfe abschliessen.** Ältere App-Versionen haben entfernte Gegner nicht eindeutig vermerkt. Wird ein solcher Kampf nach dem Update weitergeführt und taucht ein Gegner mit derselben Kennung wieder auf, kann ein Gerät, das beim Entfernen offline war, falsche TP zeigen. Neu begonnene Kämpfe betrifft das nicht.
- Klappt die Verbindung nicht (z. B. Firmen-WLAN), wählt **alle** unter **Tisch → Verbindung** denselben anderen Server.
- **Helden aufs andere Gerät:** **Helden → Aktiven Helden senden** auf dem alten Gerät, auf dem neuen Gerät den Code bei **Empfangen** eingeben.
- **Verbindung weg?** Nach etwa zwei Sekunden ohne Verbindung erscheint oben «⚠ offline – antippen». Antippen verbindet sofort neu. Kommt das Netz zurück oder öffnest du die App wieder, verbindet sie von selbst.

### Regeln und Würfel am Tisch

- **Die App warnt, die Spielleitung entscheidet.** Zweite Bonusaktion, verbrauchte Reaktion, zweiter Zauberplatz im selben Zug: Die App zeigt einen Hinweis und führt die Aktion trotzdem aus.
- **Strenger Modus (freiwillig):** **Mehr → Hausregeln → Regeloptionen → Regeln streng durchsetzen.** Dann hält die App ungültige Aktionen im Kampf an. Mit **«Trotzdem (SL erlaubt)»** geht es weiter.
- **Die Spielleitung sieht jede Abweichung.** Im Kampf schreibt die App dazu einen verdeckten Eintrag in den Verlauf («⚠ SL-Ausnahme» oder «⚠ Regel locker»). Am Tisch sieht ihn nur die Spielleitung.
- **Eigene Würfel:** Ist das Feld **Wurf** eingeschaltet, trägst du deinen Würfelwert ein und tippst dann den Wurf an. Ist die Zahl ungültig (z. B. 25 bei einem W20), bricht die App ab und die Eingabe bleibt zum Korrigieren stehen. Nur wenn im selben Tipp schon etwas gebucht wurde, würfelt die App selbst und sagt das an.
- **Tippfehler beim Schaden:** Wäre eingetragener Schaden sofort tödlich (z. B. 200 statt 20), fragt die App nach. ↶ macht den letzten Schritt rückgängig, auch bei einem gefallenen Helden.
- **Lange Rast der ganzen Gruppe** fragt vorher nach. Offene Schadensabfragen verfallen am Kampfende oder bei einer langen Rast.

### Geschichte des Helden

- Im Bogen unter **Geschichte**: Vorgeschichte, kurze Haken für die Spielleitung (Wer lebt noch? Was willst du erreichen? …), Verbindung zur Gruppe, Stärken, Schwächen und Aussehen. Aus der Liste wählen, selbst schreiben oder **🎲 Würfeln**. Alles freiwillig.
- Die Spielleitung sieht die Geschichte am Tisch bei jedem Helden (**📜 Geschichte**). Mit **📜 Gruppe exportieren (für Claude)** – jederzeit, auch nach jedem Stufenaufstieg – lädt sie alle Helden (oder unter 📜 einen einzelnen) mit Geschichte und aktuellen Werten und Fähigkeiten als Textdatei herunter, zum Beispiel zum Hochladen bei Claude, um die Story oder die Gegner an die Gruppe anzupassen.

### Sicherungen laden

- Lädst du eine Sicherung, die älter ist als ein Held auf dem Gerät, kommt sie als Kopie mit Datum dazu («… (Sicherung vom 7.12. 21:30)»). Der neuere Held bleibt aktiv, überschrieben wird nichts.

---

## 4. Claude Desktop als Co-Spielleiter (PC-App)

Claude Desktop kann den Tisch direkt lesen und für die Spielleitung handeln: Lage abfragen, für Gegner würfeln, Personen und Aufträge eintragen, in die Chronik schreiben, Handouts schicken. Das läuft über dein Claude-Abo (auch Pro), ohne Zusatzkosten.

1. Claude Desktop installieren (claude.ai/download) und einmal starten.
2. In der Fablecrown-PC-App: **✦ Claude fragen › Claude Desktop › Mit Claude Desktop verbinden**. Die App trägt sich selbst in die Einstellungen von Claude Desktop ein (mit Sicherungskopie der alten Datei).
3. Claude Desktop ganz beenden (auch im Infobereich) und neu starten.
4. Im Chat zum Beispiel: «Wie ist die Lage am Tisch?», «Der Goblin-Krieger 1 greift Ilva an», «Trag Prunella als Verbündete ein, die Spieler wissen davon».

Die PC-App muss dabei offen sein. In Claude Desktop lässt sich pro Werkzeug einstellen, ob Claude vorher fragen muss.

**Nächster Abend:** Am Ende zu Claude «Abend abschliessen» sagen. Claude speichert die Zusammenfassung im Abenteuer (Reiter «Spielstand» im Chronik-Fenster). Beim nächsten Mal einen neuen Chat beginnen: «Wie ist die Lage?» bringt zuerst den Spielstand und dann nur Neues.

**Nutzung sparen:** Für den Spielabend Sonnet oder Haiku wählen statt Opus und den Denkaufwand niedrig stellen. Pro Abend einen neuen Chat beginnen. Claude ruft zuerst die kurze Lage ab und danach nur noch, was neu ist.

## Hinweise

- Die frühere Claude-Version (Artifact) wird nicht mehr weiterentwickelt. Helden von dort holst du mit **Exportieren** (in der alten Version) und **Laden** (in der App) herüber.
- Regeln nach dem SRD 5.2.1 in eigener deutscher Zusammenfassung. Mit ✦ markierte Inhalte sind eigene Erfindungen.
- This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
- Schriften: Cinzel, Alegreya Sans und Inter (SIL Open Font License). Inter steckt als variable Schrift lokal in der App (Schriftprofil «Royal»), Lizenz in `quelle/fonts/OFL-Inter.txt`.
