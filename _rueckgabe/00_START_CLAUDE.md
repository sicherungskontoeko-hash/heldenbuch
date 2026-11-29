# FABLECROWN – MASTER-HANDOVER / Claude
Stand 29.11.2026 | Produkt dev.198 | HEAD `42d7d53a6d6e4a04197c64adbeab9db91c046e9a` | Branch `gpt/dev198-fix`.

## Auftrag (zuerst lesen; tokenökonomisch)
Du übernimmst die technische Fertigstellung einer deutschsprachigen D&D-2024-Spielhilfe für den echten Spieltisch. **Keine neue Architektur, keine Features, keine pauschale Optimierung.** Stabilität, Datensicherheit, Regeltreue, schnelle mobile Bedienung und saubere Umsetzung vorhandener Inhalte sind das Ziel. Vollständiger Quellstand, offizieller Build, komplette verfügbare Git-Historie, Tests und Nachweise liegen in diesem Archiv. Lies als Nächstes nur `CLAUDE.md`, `STATUS.json` und `ARBEITSPLAN.md`. Weitere Dateien gezielt nach Befund öffnen. Keine Base64-Bildquellen oder ganzen Build-HTMLs in den Kontext laden; per Skript vergleichen. 

## Navigationsindex
| Pfad | Zweck |
|---|---|
| `01_PROJEKT/` | Vollständiger dev.198-Quellbaum; offizielle frisch gebaute Standalone-Datei `Heldenbuch.html`, PWA `www/`; `quelle/tests/` alle Tests und Fixtures, Buildskripte, Originalassets, Paket-Lock, Plattformquellen. |
| `02_GIT/` | Selbständiges Vollbundle, inkl. Archivzweig A+; kein früheres Bundle nötig. Delta 197→198 nur Referenz. |
| `03_TESTS_NACHWEISE/` | Original dev.198 Prüfarchiv, Rohprotokolle, fünf erneut ausgeführte Modelltests, Git-/Buildnachweise, separater D150-Reproducer. |
| `04_CONTENT_DESIGN_UX/` | Autoritatives finales Content-/UX-Paket 10: 118 Vorschläge, 2 Ersatzbilder, Befunde, Entwürfe, Messungen. UX10 hat Vorrang vor UX09. |
| `05_VISUELLE_REFERENZEN/` | Kontaktbögen, UI-Ansichten, Vergleich und Bildoriginale. Nur bei Bedarf öffnen. |
| `06_HISTORIE/` | Frühere Kontrollpakete, Rohlogs, Abnahmeberichte, Arbeitsregeln, ursprüngliche Übergabedokumente/Audits. Nur Archiv, kein aktiver Auftrag. |
| `CLAUDE_ABNAHME_DEV198.md` | Vom PO zitierter unabhängiger Testbericht; nicht mit neuen eigenen Rohlogs verwechseln. |
| `SHA256.json`, `VERIFY.py` | Vollständige Dateiliste und Integritätsprüfung des Master-Archivs. |
| `PRUEFEN_MASTER.py` | Fokusprüfungen am ausgecheckten Projekt, echte Abhängigkeiten; kein Ersatz für vollständige Regression. |

## Sofortstart
```sh
python3 VERIFY.py
git clone -b gpt/dev198-fix 02_GIT/Fablecrown_dev198_Vollstaendig.bundle Fablecrown
cd Fablecrown
git rev-parse HEAD
git fsck --full --strict
# lokaler Build; keine CI / kein Deployment
HB_VERSION=1.9.68-dev.198 bash quelle/build_www.sh
```
Der separate Ordner `01_PROJEKT` enthält bereits frische Builds zum Lesen/Testen. Entwickle im Git-Klon, nicht im generierten HTML. Der historische Git-Stand kann ältere generierte HTML-Dateien enthalten; stets offiziell neu bauen. Der Vollbundle ist unabhängig wiederhergestellt und geprüft worden. 

**Stoppkriterium:** R108-Restbefund korrekt geräteübergreifend repariert, freigegebene Inhalte/UX integriert, relevante Regression auf *einem* finalen HEAD, reale Geräte-/Spielprobe offen oder bestanden transparent ausweisen. Kein Release ohne PO.
