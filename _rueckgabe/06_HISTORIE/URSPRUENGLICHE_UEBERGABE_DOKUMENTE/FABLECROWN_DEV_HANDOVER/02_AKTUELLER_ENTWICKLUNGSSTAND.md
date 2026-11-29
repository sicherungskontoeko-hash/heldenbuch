# Aktueller Entwicklungsstand

## Veröffentlicht
- **Fablecrown 1.9.68** (GitHub-Release, 26.11.2026), `main` @ `32c2e30`. Enthält: GK-Korrekturen, Rebranding, Balance-Review, Pendenzen FC-11…FC-31, Vault V1/V2 (inaktiv, kein Dienst), Reparatur Release-Schritt.
- Repository: `github.com/sicherungskontoeko-hash/heldenbuch` (Name historisch). Download-Seite: `https://sicherungskontoeko-hash.github.io/heldenbuch/download.html`.

## Nicht veröffentlicht: Branch `audit-68` @ `9b4fdb6` (dieses Paket)
Umsetzung der drei Audits 1.9.68, **Work in Progress**:
- Technischer Audit FC68-01…10: umgesetzt; FC68-01/02/03/06/07/08/09 durch neue Tests belegt (`tests/audit68.test.js` 8/8, `tests/vault.test.js` 42/42). FC68-04/10 nur statisch. FC68-05 bewusst Architekturgrenze (dokumentiert).
- Master-Audit MA68-01…16: Code geändert, **noch nicht getestet** (kein Gesamtlauf nach diesen Änderungen). MA68-17…21 offen.
- Textaudit (143 Befunde): **nicht begonnen**.
- `tests/gk-zug.test.js`: feste 50-ms-Wartezeit durch Warten auf das Feld ersetzt (Ursache der WebKit-CI- und eines lokalen Fehlers), nicht erneut ausgeführt.
- Bericht: `projekt/berichte/AUDIT_1.9.68_UMSETZUNG.md` (Technischer Audit).

## Erste Schritte für ChatGPT (empfohlen)
1. `bash quelle/tests/run-all.sh` auf `audit-68` laufen lassen (≈45–90 min) und Fehler aus den MA68-Änderungen beheben.
2. Für MA68-01…16 gezielte Regressionstests ergänzen (Reproduktionen in `audits/Masteraudit_1.9.68.zip`, Ordner `tests/` und `messwerte/`).
3. MA68-17/18 (Barbar), 19 (Service-Worker-Cache), 21 (Befall, nur Hinweistext) abschliessen.
4. Textaudit P0, dann P1 (siehe 09/10). P2 nur nach Freigabe.
5. Erst nach Freigabe des Auftraggebers PR nach `main` mergen (= Release).
