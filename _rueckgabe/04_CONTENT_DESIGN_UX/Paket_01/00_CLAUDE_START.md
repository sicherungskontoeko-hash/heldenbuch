# Content-Übergabe – Fablecrown dev.198
Basis: HEAD 42d7d53a6d6e4a04197c64adbeab9db91c046e9a. Separat vom Programmierauftrag. **Nur nach Freigabe des PO übernehmen.**

1. `BILDERSATZ.json`: ersetze ausschliesslich den Wert `MOB_PIC.ankheg` in der ursprünglichen Asset-Quelldatei `quelle/mobpics.js` durch `bilder/ankheg.webp`. Vorher SHA-256 des dekodierten alten Bildes mit Manifest vergleichen. `u-mach-ankheg` und alle anderen Motive unverändert. Die reduzierte dev.198-ZIP enthält das Bild eingebettet im Build, aber die eigenständige Asset-Quelldatei fehlt; nicht blind im erzeugten HTML editieren. Falls die Quelldatei fehlt, aus dem Originalrepository beschaffen.
2. `TEXTKORREKTUREN.json`: nur ausdrücklich freigegebene Alt-/Neutextpaare im angegebenen Feld ersetzen; exakte Übereinstimmung mit Alttext verlangen. 14 Zauber-Flavourtexte und zwei Unterklassen-Beschreibungen. Keine Regeltexte, IDs, Spielwerte, Datenformate oder Logik ändern. Falls der Alttext abweicht, Eintrag melden statt überschreiben.
3. Vorher/Nachher mechanische Daten vergleichen (auch textabhängige Auswertungen). Offiziellen Build und relevante Tests ausführen, Bild in der tatsächlichen Karte ansehen. Keine Veröffentlichung ohne Freigabe.
4. Bericht nur: übernommen/übersprungen, Abweichungen, Tests. Keine neuen Bilder erfinden, keine weiteren Änderungen.

Für die Integration sind nur diese Datei, die zwei JSON-Dateien und die neue WebP nötig. Die übrigen Dateien dokumentieren die Prüfung. Kein vollständiger Quellcode und keine Git-Historie im Paket.
