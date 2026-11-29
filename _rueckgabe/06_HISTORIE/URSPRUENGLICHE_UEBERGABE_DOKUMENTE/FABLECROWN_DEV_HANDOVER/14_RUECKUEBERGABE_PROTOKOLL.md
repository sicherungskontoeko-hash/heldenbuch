# Rückübergabe ChatGPT → Claude

Jede Version liefert:
1. Git: `git bundle create fablecrown.bundle --all` (Branches nie umschreiben; Arbeit auf eigenem Branch, z. B. `gpt/<thema>`, Basis `audit-68` oder `main`).
2. Version `1.9.<n>` bzw. Branch + Commit; `VERSION.json` aktualisieren.
3. `CHANGELOG.md`-Eintrag: geänderte Dateien, Begründung von Architekturänderungen, behobene Befund-IDs, neue Funktionen/Inhalte, Regeländerungen, Datenstrukturänderungen + Migration.
4. Tests: neue Suiten, Ergebnis des Gesamtlaufs (Log), bekannte Fehler.
5. Aktualisierte `09_AUDIT_BEARBEITUNGSSTAND.json` und `10_OFFENE_PENDENZEN.md`.
6. Diff: `git diff <Ausgangscommit>..HEAD --stat` und vollständig als Patch.
Regeln: nichts auf `main` mergen ohne Freigabe (löst Release aus), keine technischen IDs umbenennen, keine Secrets/privaten Daten committen.
