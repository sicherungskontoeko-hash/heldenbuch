# Fablecrown – Produktdesign, Marketing und Usability
Basis: dev.198, HEAD 42d7d53a laut Übergabestand. Ergänzung zu CONTENT_DESIGN_FINAL_08 und UX07. Keine Programmänderungen, kein Redesign.

## Befundbasis
Erneute visuelle Begutachtung von acht Ansichten (Helden, Erschaffen, Bogen, Zauberbuch, Bestiarium, Tisch, Abenteuer, Hilfe) bei 390×844 und 768×1024 CSS-Pixeln. Die Screenshots stammen aus dem Offline-Test mit flüchtigem Speicher und ohne externe Webfonts. Die Messwerte aus UI_MESSWERTE_07.json wurden eingesehen. Keine echten Nutzer beobachtet, keine vollständige Touch-, Kontrast- oder Barrierefreiheitsmessung; keine empirische Marktstudie. Empfehlungen sind heuristisch.

## Produktstrategie
Fablecrown als Begleiter für den echten Spieltisch positionieren, nicht als Sammlung möglichst vieler Funktionen. Leitversprechen: «Weniger rechnen. Mehr spielen.» Nur belegbare Leistungsversprechen verwenden. Die dunkle, warme Fantasy-Bildwelt, Goldakzente, Karten, Illustrationen, die fünf stabilen Navigationsbereiche und die bereits vorhandenen Hilfestufen beibehalten. Keine zweite Navigation und keine neue Architektur.

## Priorisierte Umsetzung
| ID | Priorität | Beobachtung | Empfehlung und Abnahmekriterium |
|---|---|---|---|
| UX09-01 | P1 | Helden: Neues Erschaffen steht mobil vor vorhandenem aktivem Helden. Sicherungswarnung prominent. | Bei vorhandenem Helden «Spielen» als primäre Aktion prominent platzieren; Erschaffen bei leerem Bestand primär. Sicherung sichtbar und handlungsorientiert halten, nicht abschwächen oder verstecken. Transfer und Verwaltung nachrangig. Beide Zustände prüfen. |
| UX09-02 | P1 | Auf vier 390px-Screenshots ist eine leere Karte über dem unteren Inhalt sichtbar. Ursache unbestätigt, möglicherweise Testfixture. | Im offiziellen Build reproduzieren. Falls tatsächlich sichtbar: leere Meldungs-/Overlaycontainer dürfen keinen Inhalt überdecken oder Touch abfangen; keine Änderungen ohne Reproduktion. |
| UX09-03 | P1 | Bogen: TP, RK, Initiative, Bewegung, Aktionsökonomie gut gruppiert. «Neuer Zug» und Rast liegen nah an übrigen Aktionen. | Diese Kernwerte und Aktionen als primäre visuelle Ebene bewahren. Seltene Details nachrangig; aktive Zustände klar mit Text/Icon zusätzlich zur Farbe. Keine neuen Spielautomatismen. Test: Angriff, Schaden, Zauber, Zugwechsel und Rückgängig ohne unnötige Navigationswechsel. |
| UX09-04 | P1 | Gemessene Touchflächen z.B. 31,2px für Wurfmodus, 38px Kopfsymbole, kleine Hilfesymbole. | UX07-01 umsetzen: häufige Touchaktionen möglichst 44×44 CSS-Pixel wirksame Fläche, keine Überlappung. Sichtbares Icon kann klein bleiben. Keine pauschale Vergrösserung. |
| UX09-05 | P1 | Erschaffen: 7 Schritte, gute Bildkarten, aber dichte Kopfzone, abgeschnittene Suche und rote Zahl 9 im Beispiel. | Fortschritt, nächster Schritt und offene Pflichtentscheidungen eindeutig kommunizieren. Nicht erledigte normale Auswahl nicht als technischen Fehler darstellen, sofern tatsächlich nur Pflichtauswahl. Suche gemäss UX07-02 optimieren. Bilder beibehalten. |
| UX09-06 | P1 | «Tisch»: Rollen klar getrennt, mobil liegt Beitreten weiter unten. | Beide Rollenaktionen leicht auffindbar machen; Spieler nicht zum Lesen der SL-Anleitung zwingen. Bei Verbindungsproblemen bestätigten Stand und Verbindungsstatus verständlich anzeigen. Vorhandene Funktionen nutzen; kein neues Protokoll. |
| UX09-07 | P2 | Zauberbuch mobil Filter auf drei Zeilen; Bestiarium Fundorte horizontal; Bogen-Reiter teilweise abgeschnitten; «Mehr» fasst unterschiedliche Ziele zusammen. | UX07-03/04 umsetzen, vorhandene Ziele im Mehr-Menü eindeutig gruppieren (Nachschlagen/Leiten/Einstellungen), falls erforderlich; kein neuer Tab. Reiter nicht durch weitere Leisten ersetzen. |
| UX09-08 | P2 | Kleine gedämpfte Texte, Serifentitel und Goldrahmen konkurrieren teilweise mit wichtigen Informationen. | Display-Schrift für Überschriften/Marke, gut lesbare Schrift für Zahlen und Bedienung. Kontrast messen (WCAG AA 4,5:1 für normalen Text; 3:1 für grossen Text), v.a. sekundäre Angaben, Warnungen und Text auf Bildern. Gold für primäre Aktionen/aktiven Zustand, nicht für jeden Rahmen; Status nicht nur über Farbe vermitteln. |
| UX09-09 | P2 | Bestiarium und Abenteuer sind anschaulich, aber SL-Funktionen und Nachschlagen haben unterschiedliche Nutzungsfrequenz. Hilfe bietet bereits Einsteiger/Standard/Erfahren. | Bestehende Hilfestufen gezielt einsetzen, kontextbezogene Hilfe statt zusätzlicher globaler Einführungsdialoge. Spieler- und SL-relevante Aktionen im jeweiligen Kontext priorisieren, ohne Funktionen zu entfernen. |

## Abschlussprüfung mit echten Menschen
Empfohlene kleine formative Stichprobe: ein D&D-Neuling, ein erfahrener Spieler, eine SL. Auf realem Handy/Tablet ohne Erklärung typische Aufgaben durchführen: Held auswählen/erstellen, in Tisch eintreten, Angriff und Schaden, Zauber finden/verwenden, Zug beenden, nach Unterbruch fortsetzen, Sicherung/Transfer. Beobachten: erste richtige Aktion, Suchwege, Fehlbedienungen, Rückfragen, versehentlich ausgelöste Aktionen, wahrgenommene Sicherheit. Ziele: keine Hilfe bei häufigen Aufgaben, keine versehentliche Datenänderung, keine verdeckten Bedienelemente, kein unnötiger Ansichtswechsel. Keine behauptete Nutzerquote oder SUS-Bewertung ohne Test.

## Referenzen
- Nielsen Norman Group, 10 Usability Heuristics: https://www.nngroup.com/articles/ten-usability-heuristics/
- Nielsen Norman Group, Aesthetic and Minimalist Design: https://www.nngroup.com/articles/aesthetic-minimalist-design/
- W3C WCAG 2.2, Target Size Minimum: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
- W3C WCAG 2.2, Target Size Enhanced: https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced
- W3C WCAG 2.2, Contrast Minimum: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum

Claude: mit UX07 zusammenführen, keine doppelten Änderungen, P1 vor P2, nur reproduzierbare Fehler und kleine Verbesserungen. RC1 nicht durch allgemeines Redesign verzögern. Spielwerte, Regelmechanik, technische IDs und Speicherformat unverändert lassen.
