# Fablecrown dev.191 – Produktbereinigung

HEAD: `fc4c1fe0c8b6b4d90171e8d96213126faf328857` (`gpt/dev58-fix`). Basis: dev.188 `7217564f32494a47e8f581161b2d5990fe4c5cd9`. A+ bleibt auf `archive/aplus-dev185` archiviert. Keine neuen Spielinhalte, keine Änderungen am Speicher- oder Synchronisationsprotokoll, keine Veröffentlichung.

## Korrekturen

- dev.189 / UX-CLEAN-01: Alte Klickaktionen der Würfelanzeige werden beim nächsten Wurf entfernt; ausgeblendete Würfelanzeigen und Reste der Würfelschale werden geleert. Ein alter Klick-Handler kann den neuen Wurf nicht mehr ausblenden und den Verlauf öffnen. Vorher 3/7, nachher 7/7 im Original-UI in Chromium.
- dev.190 / UX-CLEAN-02: Rückgängig-Hinweise werden bei Heldenwechsel, Wechsel zum Charakterbogen und Ablauf entfernt; beide Timer werden beendet, sodass der alte Ausblende-Timer keine neue Meldung mehr ausblendet. Vorher 4/8 (vor abschliessender Zeitsteuerungspräzisierung des Tests), nachher 8/8 im Original-UI in Chromium.
- dev.191 / UX-CLEAN-03: Syntaxprüfung vor dem Überschreiben eines vorhandenen Builds; temporäre Prüfdateien werden auch bei einem Syntaxfehler entfernt. Vorher 2/5, nachher 5/5. Alle drei neuen Suiten sind im bestehenden Gesamttest registriert.

## Ausgeführte Prüfungen auf dev.191

| Suite | Ergebnis |
|---|---:|
| Würfelanzeige | 7/7 |
| Rückgängig-Hinweise | 8/8 |
| Build-Bereinigung | 5/5 |
| Artefakt-Darstellungslogik | 9/9 |
| Effektdialog | 7/7 |
| Regeldaten und Lore-Konsistenz | 19/19 |
| Service Worker | 9/9 |
| Standalone, PWA und www-Build | 3/3 |
| Git-Integrität, Bundle-Verifikation und Wiederherstellung ab dev.70 | bestanden |

Summe der sieben gezielten Suiten: 64/64 Prüfungen. Der Gesamttest wurde nicht erneut ausgeführt; die früheren Befunde werden nicht als behoben ausgewiesen. Reale GPU-Darstellung, native Datenspeicherung und reale Mehrgeräte-Sitzung sind nicht abgenommen. D150-01 (konkurrierende generische Effekte) und der historische R108-05-Gegner-ID-Fall bleiben offen. Keine erneute A+-Integration. Die bestehende Spielhilfe, zugelassene Grafiken, Regeldaten und technische Kennungen bleiben erhalten. Mechanische Inhaltskonsistenz wurde mit dev58 geprüft. Historische Quellen und Tests bleiben in Git erhalten und sind nicht Teil des Einzeldatei-Testbuilds.

## Dateien

Testbuild enthält ausschliesslich die eigenständige App und eine kurze Leseanleitung. Kontrollpaket enthält diesen Bericht, inkrementelle Git-Bundles und Prüfprotokolle. Bundle dev.70 bis dev.191 benötigt das vollständige Basis-Bundle dev.70. Der zusätzliche kleine Delta-Bundle benötigt dev.188.
