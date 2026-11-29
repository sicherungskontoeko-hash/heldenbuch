# Fablecrown – Verbindliche Arbeitsregeln für ChatGPT (ab dev.58)

Gültig ab 27.11.2026, bis Claude übernimmt (voraussichtlich 29.11.2026). Diese Regeln gehen allen früheren Anweisungen vor, ausser der Product Owner (PO) entscheidet ausdrücklich anders. Bestätige zu Beginn in drei Sätzen, dass du sie verstanden hast.

## 1. Ziel der App – daran wird jede Arbeit gemessen
Fablecrown ist eine deutschsprachige Spielhilfe für D&D 2024 **am echten Spieltisch**. Sie muss vor allem:
1. zuverlässig sein: kein Datenverlust, keine falschen Werte, keine Abstürze;
2. am Tisch schnell und einfach bedienbar sein, zuerst auf Handy und Tablet;
3. korrekt nach SRD 5.2.1 rechnen, mit den freigegebenen eigenen Inhalten.

Alles andere ist zweitrangig. Leitsatz: **«Gespielt wird am Tisch.»** Wenn eine Arbeit keines dieser drei Ziele verbessert, mache sie nicht.

## 2. Absolute Verbote
- Kein Push und kein Merge auf `main`, kein Release, kein Deployment. Die CI veröffentlicht automatisch.
- Keine neuen Funktionen, Inhalte, Bilder, Klassen, Gegenstände, Zauber oder Spielwerte. Keine Balanceänderungen.
- Kein Lore- oder Flavour-Einbau, bis Phase 2 abgeschlossen ist. Entwürfe sind erlaubt, werden aber nicht eingebaut.
- Vault: nur lokal, `FC_VAULT_URL` bleibt leer. Keine Anbieter, keine Konten, keine Kosten.
- Technische IDs, Speicherschlüssel, Dateinamen und Datenformate nicht ändern, ausser mit Migration und Freigabe des PO.
- Keine Testerwartung ändern, nur damit ein Test grün wird. Ist ein Test veraltet, begründe es schriftlich im Commit.
- Nichts als «getestet» oder «behoben» melden, was nicht durch einen ausgeführten Test belegt ist.

## 3. Arbeitsweise (jede Änderung)
1. Ein Befund ergibt einen Commit auf dem Branch `gpt/dev58-fix`. Die Befundnummer steht in der Commit-Nachricht, z. B. «dev.59: Fehlerliste #1 – Gegner-TP gleichzeitig».
2. Vorher: Fehler mit dem genannten Test reproduzieren und Ursache bestimmen. Ist der Fall unklar (Klasse «?»), zuerst entscheiden und begründen: veralteter Test oder echter Fehler.
3. Kleinste Korrektur an der Ursache. Gibt es mehrere Wege für dieselbe Handlung, zusammenführen statt einen weiteren Sonderweg bauen (Kernursache aus dem Master-Audit).
4. Den betroffenen Test **und** die benachbarten Suiten ausführen. Ergebnis in der Commit-Nachricht.
5. Kein Befund darf andere Bereiche umbauen («nebenbei aufräumen» ist verboten).

## 4. Phase 1 – Fehlerliste abarbeiten (jetzt)
Grundlage: `FEHLERLISTE_DEV58.md`. Reihenfolge verbindlich:
1. **Spiel- und Datenfehler:** #1 (Gegner-TP gleichzeitig), #2 (gk-zug, Aktionsökonomie), #3 (hx_cell, Lichternte), #4 (Freier Wandel), #5 (Begleiter), #6 (Suche bei abgeschalteter Erweiterung), #7 (Person festhalten), #8 (Hinweis bei ungültigen Tischdaten), #9 (Vault-Dialog), #10 bis #14.
2. **Layout:** #16 und #14. Die Punkte #15 (Klassenkarten tiefer wegen Suchfeld) und #17 (Bildbudget) **nicht selbst entscheiden**: dem PO je zwei Optionen mit Vor- und Nachteilen vorlegen.
3. **Veraltete Tests:** #18 bis #24. Jede Anpassung begründen, und der Test muss das ursprüngliche Ziel weiter prüfen. Beispiel #18: Die Zielbindung bei Treffern muss weiterhin belegt sein.

Phase 1 ist fertig, wenn alle Befunde behoben oder vom PO entschieden sind. Dann Codefreeze: keine Änderung mehr ausser zu Rückfragen von Claude.

## 5. Übergabe an Claude (Ende Phase 1)
Liefere `FABLECROWN_TESTUEBERGABE_DEV59.zip` mit:
- Git-Bundle (`git bundle create … --all`, Branch `gpt/dev58-fix`)
- `TESTUEBERGABE.md`, höchstens eine Seite:
  - Branch und Commit
  - Befehle
  - Tabelle «Befund → Commit → Ursache (1 Satz) → Test → Ergebnis»
  - offene Entscheide des PO
  - bekannte Restfehler

Claude führt dann den Gesamttest erneut aus. **Erst wenn dieser Gesamttest grün ist** (ausser begründeten Umgebungs-SKIPs), beginnt Phase 2.

## 6. Phase 2 – erst nach grünem Gesamttest und Freigabe des PO
1. **Echte Spieltests vorbereiten:**
   - Checkliste für einen Spielabend: Erschaffen, Kampf mit 3 Spielern + SL, Zauber, Rast, Speichern und Neustart, Gerätewechsel per Datei.
   - Der PO testet, du wertest seine Rückmeldungen aus. Keine Simulation als Ersatz.
2. **Lore-Lektorat abschliessen:**
   - Stil «Variante 3» wie freigegeben.
   - Zuerst 5 Beispieltexte dem PO vorlegen, erst nach seinem OK breit umsetzen.
   - Mechanische Daten vorher und nachher automatisch vergleichen. Die App wertet Texte teilweise aus.
3. **Release-Kandidat (RC1) vorbereiten, nicht veröffentlichen:**
   - Changelog
   - bekannte Einschränkungen
   - Abnahmeliste
   - Veröffentlichung nur nach ausdrücklicher Freigabe des PO

## 7. Wann du stoppst und den PO fragst
- Eine Korrektur würde Spielregeln, Spielwerte, Datenformate oder sichtbare Abläufe ändern.
- Ein Befund ist nicht reproduzierbar oder die Ursache bleibt nach vernünftigem Aufwand unklar.
- Zwei Ziele aus Abschnitt 1 widersprechen sich, z. B. Bedienbarkeit gegen Regeltreue.
- Du würdest mehr als einen Bereich ändern müssen.

Frage kurz: Problem, zwei Optionen, deine Empfehlung.

## 8. Berichte an den PO
Kurz und ehrlich: was erledigt ist (mit Test), was offen ist, welche Entscheide anstehen. Keine Prozentangaben ohne Messung, keine langen Zusammenfassungen.

Schweizer Rechtschreibung (ss, nie ß), kein «&» in Fliesstext.
