# Offene Pendenzen (priorisiert)

Legende: **[G]** genehmigt/beauftragt · **[Z]** braucht Zustimmung des Auftraggebers · **[I]** unverbindliche Idee.

## P0 – vor nächster Veröffentlichung
1. [G] Gesamttestlauf auf `audit-68`, Fehler der MA68-Änderungen beheben, Regressionstests für MA68-01…16 ergänzen.
2. [G] MA68-17 Gefahrengespür nur ohne Kampfunfähigkeit (`app.js` rollState, Zeile mit `Gefahrengespür`), MA68-18 Tollkühner Angriff: Entscheidung beim ersten Angriff im eigenen Zug, Vorteil für Stärke-Angriffe (auch Fern) bis Beginn des nächsten Zugs (`turn.js` FEAT_ACTIONS `reckless`, `turnReset`, `app.js` rollState).
3. [G] Textaudit P0 (12), Regeldaten **und** Text gemeinsam korrigieren:
- TXT-058 `quelle/spells.js:91` prayer-of-healing – Falscher Zusatz des Zauberattributs; kurze Rast, Wirkzeitvoraussetzung und Nutzungslimit fehlen. SPELL_DATA mod:1 ebenfalls korrigieren und 
- TXT-059 `quelle/spells.js:23` sacred-flame – Deckung schützt nicht erfasst fälschlich auch vollständige Deckung.
- TXT-060 `quelle/spells.js:55` identify – Wesentliche Nutzungsfälle fehlen, keine pauschale Flucherkennung behaupten.
- TXT-061 `quelle/spells.js:119` remove-curse – Satz eins widerspricht sonst der Ausnahme für Gegenstände.
- TXT-062 `quelle/spells2.js:38` ice-knife – Explosion bei Fehlschuss, getrennte Schadensarten und Steigerung klarstellen.
- TXT-063 `quelle/spells.js:107` counterspell – Auslöser, sichtbare Komponenten, Konsequenz für Aktion fehlen.
- TXT-114 `quelle/data.js:62` Tollkühner Angriff – 2024 gilt auch für Reaktionen bis zum nächsten Zug; Regelkern separat prüfen.
- TXT-115 `quelle/data.js:59` Ungerüstete Verteidigung – Attributswerte statt Modifikatoren suggeriert; bei 16/16 RK 42 statt 16.
- TXT-135 `quelle/vaultui.js:99` vSyncNow – Vault-Audit belegt, dass Sicherung nicht garantiert werden kann.
- TXT-136 `quelle/data.js:485` boon-recall – Die offizielle 2024-Mechanik hat kein tägliches Nutzungslimit und verwendet einen W4; Voraussetzungen im Talentfilter prüfen. Kein reiner St
- TXT-137 `quelle/data.js:486` boon-night – Resistenz nicht im hellen Licht, Ende der Unsichtbarkeit fehlt.
- TXT-138 `quelle/data.js:481` boon-combat – Einmal pro Zug erlaubt zusätzliche Nutzung in fremden Zügen.

## P1
4. [G] MA68-19 Service Worker: nur `r.ok` cachen, HTML-Fallback nur für Navigation (`build_app.py`).
5. [G] Textaudit P1 (45 Befunde, Liste in `audits/Textaudit_1.9.68.zip` → `02_Textbefunde.csv`, Filter `prioritaet=P1`).
6. [G] FC68-04 Quota-Folge dynamisch testen; FC68-10 Zeitlimit testen (vor V3).
7. [G] MA68-20: Altordner `www/` und `Heldenbuch.html` im Repo-Wurzelverzeichnis klären/entfernen [Z, da Pfade evtl. extern verlinkt].
8. [G] MA68-21 Befall: Hinweis klarstellen (bewusst manuell) – keine Neuentwicklung.
9. [G] Echte Gerätetests: Android, iPhone/Safari, PC; Mehrtab, Neustart, voller Speicher; Mehrclient-Tisch (5 Spieler + SL).
10. [G] GK-N04 (localStorage über file://) auf echtem PC prüfen (Auftraggeber testet Einzeldatei).

## P2 / später
11. [Z] Textaudit P2 (85) und P3 (1): nur als Entwürfe, je Freigabe.
12. [Z] Vault V3 (echter Dienst, Kosten, Anbieter) – **blockiert**; davor V2-Restpunkte: QR-Kopplung, weitere Datenarten (Monster, Begegnungen, SL-Notizen, Abenteuer, Bilder), Schlüsselrotation, native Schlüsselablage.
13. [Z] Untrusted-Online-Tisch (individuelle Identitäten, signierte Rollen) – nur falls öffentliche Runden gewünscht.
14. [I] Zauberliste bedarfsgesteuert rendern (5300 DOM-Knoten).
15. [I] Strukturierte Effektfelder statt Text-Parsing für alle 53 Optionen / 203 Aktionen (Master-Audit Roadmap).
16. [Z] Magische Gegenstände aus früheren Entwürfen (Wundenspiegel, Schicksalsknoten u. a.) – im Code nicht vorhanden, Beauftragung unklar: Auftraggeber fragen.
17. Branding: Übergangskopien alter Installer-Namen im Release später entfernen [Z].
