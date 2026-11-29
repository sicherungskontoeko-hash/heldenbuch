# Bekannte Risiken und Qualitätsstand

- **Ungetestet:** Master-Audit-Änderungen (MA68-01…16) auf `audit-68`; können Regressionen enthalten (insb. Klassenoptionen/Zugleiste, Treffer-Warteschlange, Heilung, Effekte).
- **Fehleranfällig:** Text-Parsing für Mechanik (`featureCost`, `optDice`, Zauber-Regex), Zustandsübergänge über mehrere Knöpfe, Mehrtab/Mehrgerät, Tisch-Synchronisation.
- **Bewusst manuell:** siehe 07. **Deaktiviert:** Vault (kein Dienst). **Experimentell:** Vault V2, Claude-Brücke (Electron/MCP).
- **Nicht produktiv verwenden:** Vault; Online-Tisch mit Unbekannten.
- **Sicherheit:** Online-Tisch vertrauensbasiert (FC68-05). Vault-Schlüssel im localStorage (XSS/Gerätezugriff). Keine unabhängige Kryptoprüfung.
- **Plattformen:** iPhone/Safari nur über CI-WebKit geprüft; echte Geräte offen. Service-Worker-Cache MA68-19.
- **Zuverlässig getestet (Entwicklertests):** Regelberechnung, Erschaffung, Import/Export, Sicherheit/Escaping, Tisch-Logik lokal, Vault-Kern gegen Prüfserver – Gesamtlauf aller 110 Suiten bestanden auf Stand vor den Audit-Änderungen.
