# Vault V3 – persistenter Kandidat (dev.41)

**Status: interner Prototyp, nicht öffentlich betreiben.** Bestehender V2-Client, SQLite-Dienst mit Transaktionen und HTTP-Adapter. Node 22.13+ mit `node:sqlite` (in der geprüften Version 22.16 experimentell). Keine Hosting-Kosten entstanden, kein Dienst veröffentlicht, `FC_VAULT_URL` bleibt leer. Spieler benötigen kein Konto; der Betreiber braucht einen dauerhaften Server und eine TLS-Adresse.

## Lokaler Test

```
cd quelle
node tests/dev41-vault.test.js
mkdir -m 700 vault-private
FC_VAULT_DB="$PWD/vault-private/vault.sqlite" FC_VAULT_ORIGINS="http://localhost:8080" PORT=8920 node tools/vault-server.js
```

Der Dienst bindet ausschliesslich an 127.0.0.1. Nur für eine isolierte lokale Test-App `hb_vault_dev` auf `http://127.0.0.1:8920` setzen. Browser-Origin der App muss exakt in der Allowlist stehen. Keine echten Spielstände vor Abnahme. Keine Freigabe von `null` oder `*` als Origin. Kein Netzwerkzugriff aus der ausgelieferten App solange kein Dienst konfiguriert ist.

## Architektur und Betriebsparameter

- SQLite WAL, foreign keys, FULL synchronous; Schreibvorgänge und bedingte Revisionen in einer Transaktion. Server hält verschlüsselte Nutzdaten, pseudonyme IDs, Revisionsnummern, Zeitpunkte und gehashte Zugangsberechtigungen. Der Wiederherstellungsschlüssel und die Entschlüsselungsschlüssel werden nicht an den Dienst übermittelt.
- Kopplungspakete einmal verwendbar, zehn Minuten gültig; max. drei aktive Pakete je Vault. Gerätewiderruf entwertet ausstehende Pakete. Recovery bleibt unabhängig möglich. Widerruf löscht keine bereits lokal kopierten Daten.
- Vorläufige konservative Grenzen: 20 Geräte, 2'000 Objekte und 20 MiB Objektversionen je Vault; 400'000 Bytes je verschlüsseltem Objekt inklusive JSON, zehn Revisionen pro Objekt, max. 1'000 Vaults je Datenbank. Diese Parameter sind Vorschläge und noch nicht betrieblich genehmigt. Kein automatisches Verwerfen von aktuellen Objekten bei Platzmangel. Historie ist begrenzt.
- HTTP: Origin-Allowlist, keine Cache-Antworten, Body-Limit, temporäres IP-Limit, keine Request-Payload-Protokollierung. Direkter Zugriff auf Loopback nur lokal. Proxy muss echte separate Client-Limits, DDoS-Schutz, TLS und grössere Uploadlimits passend zum Backend bereitstellen; der interne IP-Limiter sieht hinter Proxy ggf. alle Zugriffe als eine IP. Keine ungeprüften Forwarded-Header vertrauen.
- Lokal gespeicherte Geräteschlüssel bleiben bei kompromittiertem Browser/XSS angreifbar. Server kann Metadaten sehen. SQLite-Datei und WAL nicht ins Webroot legen. Server-Löschung entfernt aktive Datensätze; WAL, Backups, Snapshots und SSDs erfordern eine gesonderte Lösch- und Aufbewahrungsregel, keine Zusage physischer Sofortlöschung.

## Freigabegates vor V3

1. Betreiber, Hosting-Region, Kosten, Verfügbarkeit, Quoten und Datenschutzhinweis freigeben. Keine bestimmte Cloud ausgewählt. Produktions-Zugang nicht in die öffentliche HTML-Datei einbetten (nur freigegebene HTTPS-API-URL).
2. Sicherheitsreview des HTTP-/SQLite-Codes, Client-Race- und Multi-Tab-Review, Last-/Quotentest, Datenträgerfehler, Stromausfall, Backup-/Restore-Test. Ein einziger Prozess als erste Betriebsvariante; keine ungeprüften replizierten SQLite-Dateien. Monitoring ohne Zugangsdaten oder Nutzdaten. Betreiber braucht Sicherungen und definierte Aufbewahrung/Notfallwiederherstellung.
3. Testdienst hinter TLS mit strikter Origin-Allowlist und echten Endgeräten; Kopplung, Offline-Wiederaufnahme, zeitgleiche Änderungen, Konflikte, Entkoppeln, Recovery, Löschen und App-Neustart. Android-WebView, iOS/Safari, Desktop und PWA einzeln testen. Eigene Abenteuer, tischgebundene Bücher und Bilder noch nicht synchronisiert.
4. Erst nach Freigabe `FC_VAULT_URL` in vaultui.js konfigurieren, bauen und mit Testdaten prüfen. Bis dahin bleibt manueller Sicherungsexport der funktionierende Gerätewechsel.

## Nachweise dev.41

32/32 neuer Testfälle: echter lokaler HTTP-Adapter (Origin, Auth, Cache, Rate-Limit), SQLite-Datei schliessen/neu öffnen, Konflikte, Revisionen, Recovery, Kopplung, Gerätesperre, Löschung, Quoten und Client-Warteschlange. Simulierte Geräte mit echten kryptografischen Operationen, keine physische Mehrgeräte-Abnahme, kein Last- oder externer Sicherheitsnachweis. 42/42 Vault-Kern, 26/26 Buch-Vault und 22/22 UI/Lore (zusätzlich Standalone erneut) bestanden.

## Ergänzung dev.53 – Quoten und Wiederherstellung

- Zeitlimit von 20 Sekunden umfasst Kopfzeilen und Antwortkörper; lokale Wartezeit ist auch ohne AbortController begrenzt. Bei fehlender Abbruchunterstützung kann der Server die Anfrage trotzdem fertig verarbeiten. Der idempotente Revisionsmechanismus bleibt erforderlich.
- HTTP 413 (Objektgrösse) und 507 (Vault-Quote) sind definitive Ablehnungen: abgelehnte Chiffrate werden aus der Sendewarteschlange entfernt, lokale Änderungen bleiben vorgemerkt. HTTP 507 hat einen eigenen verständlichen Status. Kein automatisches Löschen von Spielständen zur Quotenfreigabe.
- Ein SQLite-Online-Snapshot mit `node:sqlite.backup()` wurde bei geöffneter Datenbank erstellt, in einer separaten Datei geöffnet und mit einem Recovery-Schlüssel entschlüsselt. Test: `node tests/dev53-vault.test.js`. Für den Produktivbetrieb fehlen noch ein automatisierter, geschützter Backup-Prozess, Aufbewahrungsregeln und Wiederherstellungsübungen. Niemals nur die laufende Hauptdatei ohne WAL konsistent voraussetzen.
- Browser-Speicherfehler und hängende Netzwerkantworten per gezielter Fehlerinjektion geprüft (`python3 tests/dev53.test.py`); kein echter Geräte- oder Netzwerkabnahmetest.
