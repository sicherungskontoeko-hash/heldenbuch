# Fablecrown dev.179 – Zwischenabnahme (keine Releasefreigabe)

Branch `gpt/dev58-fix`, HEAD `75e6d1de3d5399910a3b27d7b31a29f8e4f2a6bf`.

## Produktänderungen
- dev.178 (`fe4bcd4`): D150-02, Kapazitätsprüfung vor lokalem Commit und bei Projektion. Bei konkurrierendem Überlauf bleibt der letzte akzeptierte Zustand erhalten; widersprüchliche Journalbuchungen bleiben für die Auflösung gespeichert. Weitere konfliktbehaftete Strukturänderungen werden abgelehnt. 9/9 Modellprüfungen, Fehler vor Änderung reproduziert. Keine garantierte Konvergenz zwischen Geräten.
- dev.179 (`75e6d1d`): Bestiariumsuche prüft Kontext, Rolle, gültige ID und Kapazität vor der Aufnahme. Erfolgsmeldung erst nach lokaler Übernahme, keine Bestätigung einer abgewiesenen Aktion. 7/7 Modellprüfungen, Fehler vor Änderung reproduziert.

## Tests und Nachweise
- dev.179: 28/28 A+-Kandidatenskripte, eingefrorene Baseline-Reproduktion 1/1, Standalone-Build erfolgreich, ausgewählte Produktregressionen 35/36. R108-05 (historischer Fall wiederverwendeter Gegner-ID ohne eindeutigen Retirement-Marker) weiterhin rot; explizite Entfernung und Reservewechsel bestehen. Test nicht abgeschwächt.
- dev.178: acht Offline-Chromium-Suiten dev49/50/51/52/53/54/55/58, sequenziell auf frisch erzeugtem Standalone-Build 151/151 Einzelprüfungen. Erste parallele Ausführung instabil; sequenzieller Wiederholungslauf erfolgreich. Offline-Fixture mit simuliertem Speicher; kein Nachweis echter IndexedDB oder Mehrgerätesynchronisation.
- dev.178: drei native Browserprüfungen durch ERR_BLOCKED_BY_ADMINISTRATOR blockiert. dev.179: zentraler Kontrolllauf nach Abschluss der Produktprüfungen beim nativen Abschnitt durch Ausführungslimit beendet; keine neue native Abnahme. Keine vollständige PWA-Neuabnahme für dev.179.
- WebGL in verfügbarer Chromium-Umgebung nicht verfügbar; echter Artefaktwürfel-Renderer nicht abgenommen und nicht geändert.
- Git fsck --full --strict, beide git bundle verify sowie Wiederherstellung aus dev.70-Basis und kumulativem Bundle mit identischem HEAD erfolgreich.

## Offene Freigabegates
D150-01 (gleichzeitige generische Effekte), D150-02 (autoritative Konfliktauflösung), R108-05 historischer Test. Vollständige produktive A+-Integration aller Schreibpfade (insbesondere Charaktere, Ressourcen, Effekte), native IndexedDB, E3 Netz/Authentifizierung, E4 vollständige Übergabe-/Wiederherstellungssicherheit, E5 Cutover/Rollback/Rückbau der alten Writer. Unabhängige Gesamtabnahme, echte Geräte-/Spieltests, anschliessend Performance/UX/Würfel/Grafik/Lore gemäss Arbeitsregeln. Keine Releasefreigabe, kein Deployment, keine neuen Spielwerte. Claude-Restbudget nicht als verbraucht oder Abnahme als bestanden behandeln.

## Wiederherstellung
Vorhandene dev.70-Sicherung als Basis klonen, kumulatives Bundle fetch-en; alternativ ab exakt dev.177 das kleine Delta verwenden. Bundle ist inkrementell, nicht allein klonbar. Rohprotokolle im Kontrollpaket nach Stand getrennt. Der zentrale Kontrolllauf: `cd quelle && node architektur/run-control.cjs /pfad/zu/logs` (aktuell erwarteter roter R108-Test bzw. mögliche Browserblockade).
