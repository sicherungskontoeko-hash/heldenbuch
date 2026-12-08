# Fablecrown als App – Anleitung

Fablecrown (bisher «Heldenbuch») gibt es in drei Formen. Alle drei können miteinander spielen, sobald sie im selben **Raum** sind.

| Form | Für wen | Aufwand |
|---|---|---|
| **Heldenbuch.html** (Fablecrown als Einzeldatei) | PC und Mac, sofort | Doppelklick |
| **Web-App** (Link) | iPhone, iPad, Android, PC – „Zum Home-Bildschirm“ | einmal GitHub einrichten |
| **Android-App (APK)** und **PC-Programme** (Windows, Mac, Linux) | wer eine echte App installieren möchte | einmal GitHub einrichten |

---

**Download für alle Geräte (ein Link zum Weitergeben):** https://sicherungskontoeko-hash.github.io/heldenbuch/download.html

## 1. Sofort loslegen (PC/Mac)

1. `Heldenbuch.html` auf den Computer kopieren.
2. Doppelklick – es öffnet sich im Browser (Chrome, Edge, Firefox oder Safari).
3. Fertig. Deine Helden werden in diesem Browser gespeichert. Der Online-Tisch funktioniert auch hier.

> Tipp: Exportiere deine Helden ab und zu (Bogen → **Exportieren**). So hast du eine Sicherung.

> Helden aus **D&D Beyond**: dort beim Charakter «Export PDF» wählen, dann in Fablecrown unter **Helden → Helden aus Datei laden** das PDF öffnen. Vor dem Anlegen siehst du, was übernommen wird. Inhalte ausserhalb des freien SRD (z. B. Oath of Vengeance) legt die App als Hausregel nur auf deinem Gerät an.

---

## 2. Echte Apps bauen lassen (kostenlos, ca. 10 Minuten, nur einmal)

GitHub baut aus dem Ordner `projekt` automatisch alle Apps und stellt eine Download-Seite bereit.

1. Auf **github.com** ein kostenloses Konto erstellen.
2. Oben rechts **+ → New repository**: Name `heldenbuch`, **Public** wählen, **Create repository**.
3. Auf der neuen Seite **uploading an existing file** anklicken.
4. Den **Inhalt** des Ordners `projekt` (nicht den Ordner selbst) ins Browserfenster ziehen und **Commit changes** klicken.
   - Wichtig: Der versteckte Ordner `.github` muss mit. Auf dem Mac versteckte Dateien mit `Cmd + Shift + .` einblenden.
   - Falls er fehlt: **Add file → Create new file**, als Name `.github/workflows/build.yml` eintippen und den Inhalt aus `WORKFLOW-KOPIE.yml` hineinkopieren.
5. **Settings → Pages → Source: GitHub Actions** auswählen.
6. Oben auf **Actions** klicken. Der Bau startet von selbst und dauert etwa 10–15 Minuten. Falls „Web-App“ beim ersten Mal rot ist: Schritt 5 prüfen und **Re-run jobs** klicken.

Danach findest du:

- **Downloads:** rechts auf der Repository-Seite unter **Releases** → neueste Version:
  - `Heldenbuch.apk` – Android
  - `Heldenbuch-Setup-….exe` (Installer) und `Heldenbuch-Portable-….exe` – Windows
  - `Heldenbuch-….dmg` – Mac
  - `Heldenbuch-….AppImage` – Linux
- **Web-App-Link:** `https://DEIN-NAME.github.io/heldenbuch/`

### Installieren

- **Android:** `Heldenbuch.apk` auf dem Handy herunterladen und öffnen. Beim ersten Mal fragt Android, ob Installationen aus dieser Quelle erlaubt sind – erlauben. (Alternativ: Web-App-Link in Chrome öffnen → Menü ⋮ → **App installieren**.)
- **iPhone/iPad:** Web-App-Link in **Safari** öffnen → Teilen-Symbol → **Zum Home-Bildschirm**. Fablecrown erscheint wie eine App und läuft auch offline.
- **Windows:** Setup-Datei starten. Meldet Windows „Der Computer wurde geschützt“: **Weitere Informationen → Trotzdem ausführen** (die App ist nicht kostenpflichtig signiert).
- **Mac:** DMG öffnen, Fablecrown in **Programme** ziehen (eine ältere «Heldenbuch»-App danach löschen; die Helden bleiben erhalten). Beim ersten Start **Rechtsklick → Öffnen**.

Neue Version? Einfach geänderte Dateien wieder hochladen – GitHub baut alles neu.

---

## 3. Gemeinsam spielen

1. **Spielleitung:** unten auf **Tisch** → Name der Runde eingeben → **Raum erstellen**.
2. Auf **Per WhatsApp einladen** tippen. Die Nachricht enthält den **Raumcode** (und bei der Web-App einen Link, der direkt beitritt).
3. **Spieler:** **Tisch** → Raumcode eingeben → **Beitreten**.
4. Ab jetzt sehen alle die Würfe, die Gruppe, die Initiative und wer am Zug ist – egal ob Handy, Tablet oder PC.

Gut zu wissen:

- Es braucht **kein Konto** und **keinen eigenen Server**. Die Geräte verbinden sich über einen kostenlosen öffentlichen Vermittlungsserver (MQTT).
- Wer den Raumcode kennt, kann mitlesen. Teile ihn nur mit deiner Gruppe. Gespeichert werden am Tisch nur Name, Klasse, TP, RK, Zustände und Würfe – nicht deine ganzen Helden.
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
