# Entwicklungskonventionen

- **Sprache:** UI und Kommentare Deutsch, Schweizer Rechtschreibung (ss), Anrede «du», Guillemets «» in neuer UI-Prosa, kein «&». Regelbegriffe nach SRD 5.2.1 deutsch (TP, RK, SG, ÜB, Rettungswurf, Bonusaktion, Reaktion, Magieaktion), englischer Name nur als Zusatz/Suche.
- **Würfel/Masse:** W20, 2W6+3, Meter (1,5 m), «1× pro langer Rast».
- **Code:** Vanilla JS, globale Funktionen, kurze Namen; neue Logik bevorzugt als kleine Funktion mit Kopfkommentar (Warum, Befund-ID). Keine neuen Abhängigkeiten ohne Grund. Kein Framework-Umbau.
- **Aktionen:** `data-act` + `XA`; zustandsändernde Regeln über **einen** validierten Weg (z. B. `tSpend`, `optUse`, `itDrink`), nie Button-spezifische Sonderpfade (Master-Audit-Kernursache).
- **HTML:** jede dynamische Zeichenkette mit `esc()`.
- **Fehler:** nie still verschlucken, wo Datenverlust möglich ist; dem Nutzer Ergebnis und nächsten Schritt nennen (`bannerToast`, `pushLog`). Speichern nur als Erfolg melden, wenn verifiziert.
- **IDs:** Helden `c…` (zufällig, `freshId`), Hausregeln `h…`, Klassen/Zauber/Gegenstände sprechende Kebab-/Kurz-IDs. Eigene Klassen `hx*`. **Nie ändern:** Speicherschlüssel `heldenbuch`, `heldenbuch_*`, `hb_*`, `hbdb:*`; Ressourcen-Schlüssel; Klassen-/Zauber-/Gegenstands-IDs; appId `ch.heldenbuch.app`; MQTT-Präfix/Salz; SW-Cache `heldenbuch-`; MCP-Name `heldenbuch`; Exportformat `{heldenbuch:1, chars, hb, extra}`.
- **Datenmigration:** in `migrateChar`/`normChar`, rückwärtskompatibel, alte Felder tolerieren; vor Formatwechsel automatische Sicherung (`backupOnce`).
- **Tests:** jede Änderung mit Test, der den tatsächlichen Folgezustand prüft (Speicher, Werte), nicht nur Meldungen. Keine festen Wartezeiten, wo auf Elemente gewartet werden kann.
- **Git:** Feature-Branch, PR, Merge nur nach Freigabe. Commit-Nachricht Deutsch.
- **Design:** dunkles Fantasy-Thema mit Stimmungen (`theme.js`), Goldakzente; Illustrationen gemalt-fantastisch; Bilder als WebP-Base64. Mobile zuerst (390 px Breite ohne Querüberlauf).
- **Leistung:** keine Netzanfrage pro Klick/Würfel; teure Ansichten (Zauberliste) sparsam rendern; Messwerkzeug `tools/messung.js`.
