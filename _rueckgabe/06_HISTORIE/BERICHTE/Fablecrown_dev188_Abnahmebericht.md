# Fablecrown dev.188 – Würfel-UX im normalen Produkt

HEAD `7217564f32494a47e8f581161b2d5990fe4c5cd9`, Branch `gpt/dev58-fix`, Basis dev.187 `d50bebd6ae06ad546b555785740c6d7473a2a7d6`. A+ bleibt unverändert auf `archive/aplus-dev185`. Keine neuen Spielinhalte, Spielwerte, Datenformate oder Veröffentlichung.

## Korrektur UX-WUERFEL

- Die Artefakt-Unterstützung und das Animationsbudget werden getrennt. Bei zu langsamen Animationen (`slow >= 2`) bleiben Artefakt-Standbilder verfügbar; die WebGL-Animation pausiert für den Rest der Sitzung. Bei Mehrfachwürfen innerhalb der bestehenden Grenze von 12 Würfeln wird bei Überschreitung des Leistungsbudgets (2/4/6) direkt das Ergebnis als Standbild angezeigt. Über 12 bleibt der bisherige Renderer bewusst bestehen.
- Die Würfelhalter werden vor der Animation in die Originaloberfläche eingesetzt, sodass die reale Layoutgrösse verwendet werden kann. Reduzierte Bewegung respektiert die unmittelbare Ergebnisanzeige. Keine Änderung an Regel-Zufall, Würfelwerten oder Set-Auswahl.
- Bei nicht verfügbarem WebGL, Kontextverlust oder explizitem `hb_w3d=0` bleibt der bisherige Fallback vorgesehen. Die alte Testerwartung in `wuerfel3d.test.js` für langsame Geräte wurde absichtlich an die neue Darstellungsanforderung angepasst, nicht zur Beseitigung eines roten Tests. Sie fordert nun ein Artefakt-Standbild, identisches Ergebnis und keine aktive Animation.

## Ausgeführte Prüfung

- Neue Original-UI-Regression in Chromium (`tests/dice-artifact-policy.test.py`): vor 4/9, nach 9/9. Die Wahl des Renderers, die Canvas-Halter und der unveränderte Ergebniswert werden mit einem ausdrücklich ersetzten Artefakt-Renderer geprüft. Der letzte Fall prüft die reale SVG-Ausgabe bei fehlendem WebGL. Keine GPU-Bildqualitätsmessung.
- Acht vorhandene Offline-Browsersuiten: 151/151; zusätzlicher Effektdialog: 7/7. Native Speicherung wird im Offline-Modus nicht ausgeführt.
- 39/40 ausgewählte Produktregressionen. Der unveränderte R108-05-Altfall bleibt rot (erwartet 10 TP, tatsächlich 5).
- Standalone, PWA und www-Build erfolgreich. Generierte getrackte Dateien absichtlich nicht eingecheckt. `git fsck --full --strict`, `git bundle verify` und Wiederherstellung aus dev.70 plus kumulativem Bundle inklusive Archiv-Branch erfolgreich.
- Native Speicherprüfung auf lokalem HTTP-Ursprung erneut vor dem ersten Prüfschritt durch ERR_BLOCKED_BY_ADMINISTRATOR blockiert. Vollständige WebGL-Suite kann wegen fehlendem Node-Playwright nicht anlaufen; direkte Chromium-WebGL-Probe liefert keinen Kontext. Die reale WebGL-Ausgabe und ihr Leistungsbudget auf Mobilgeräten sind deshalb noch nicht abgenommen.

## Was noch wirklich notwendig ist

1. D150-01: allgemeine Effekte nach Ablauf des Pending-Fensters konvergieren weiterhin nicht. In `rules.js` akzeptiert `hpEffectValue` derzeit ausschliesslich NSC-Befall; `hpTrackedEffect`, `hpEffectDiff` und `hpTxProject` verwenden dieselbe Einschränkung. Ein einfaches Entfernen dieses Filters wäre falsch (Befall-spezifische Lebens-/Zielprüfung und Dauerprojektion). Empfohlen: kleinste ausdrücklich freigegebene Erweiterung des bestehenden Journals für generische Effekt-Ereignisse, mit Startbasis und eindeutigen Löschereignissen, kompatiblem Versionsschutz und Tests für Hinzufügen, Löschen, Dauer, Zielwechsel, Konzentration, Zustellreihenfolge und Verbindungsunterbruch. Keine Änderung des Protokolls ohne Freigabe. Keine A+-Reaktivierung.
2. Historischen R108-05-Fall nicht durch Änderung der Testerwartung schliessen. Relevanz im tatsächlichen Produktpfad prüfen; die vorhandenen Retirement-Tests bleiben gültig.
3. Native Speicherung, reale Mehrspielersitzung (ein SL, drei Spieler, Wiederverbindung), WebGL auf unterstütztem Browser und abwechselnder Gerätewechsel sind die wichtigsten ausstehenden Abnahmen. Danach einmaliges kleines Claude-Paket und realer Spieltest. Keine erneute Architekturentwicklung.
4. Lore-Einbau bleibt bis zur technischen Freigabe gesperrt. Grafik- und UX-Endkontrolle sind nicht mit dieser gezielten Würfelkorrektur abgeschlossen.

Keine Claude-Tokens verwendet. Testbuild zuerst mit Testcharakteren nutzen und bestehende Spielstände vorher separat exportieren.
