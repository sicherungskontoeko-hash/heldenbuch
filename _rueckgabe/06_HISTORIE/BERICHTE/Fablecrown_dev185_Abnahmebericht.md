# Fablecrown dev.185 – Abnahmebericht

HEAD: 12ddc3e6dbabf69944d0f1ec4f4f354fe6bacc24
Basis: 1437966c604b71cd999cccee448b064593fe00a0
Branch: gpt/dev58-fix

# dev.185 – Lokaler atomarer Zugreset und Original-Aktionsschalter

Nur interner Original-UI-Testbuild: lokale SL und Beispielheld auf demselben Speicher. `E2.commitLocalTurn` verwendet die bereits vorhandene `mutateMany`-Schnittstelle; gemeinsame Raumrevision und private Heldenrevision werden im selben Schreibvorgang geprüft. Beim bestätigten neuen Zug des lokalen Helden werden der Original-Zugreset auf einer abgetrennten Kopie und die Raumtransaktion gemeinsam gespeichert. Bei gegnerischem Zug keine private Mutation. Doppelte/veraltete Aufträge werden abgewiesen, ohne erneut zurückzusetzen. Kein neues persistentes Feld und keine Änderung am normalen App-Build.

Originale manuelle Aktion-/Bonusaktion-/Reaktion-Schalter im Charakterbogen nutzen die private CAS-Transaktion. In der Original-UI wurden drei verbrauchte Aktionen im nächsten Zug zurückgesetzt, auch bei zwei unmittelbar aufeinanderfolgenden eigenen Zügen; ein injizierter Speicherfehler liess beide Records unverändert. Die Originalfunktion `startOfTurn` wird ausgeführt; die internen Test-Hooks verhindern verschluckte Fehler, alte Writer und zeitverzögerte Undo-Aufrufe. Fälle mit Zugbeginn-Protokollierung, Konzentrationsende oder ausstehendem Todesrettungswurf werden ausdrücklich vor Commit blockiert, nicht als gelöst behandelt. Keine automatische Aktion, Zauber- oder Fähigkeitsausführung, keine zweite Teilnehmeridentität. Die native IDB-Abnahme und remote idempotente Zugverarbeitung bleiben offen.

Nachweise: 24/24 Original-Helden-UI-Prüfungen (flüchtiger Speicher in Chromium), 16/16 Kampf-UI-Prüfungen, 18/18 E2 SQLite-Testgruppen (inkl. zusätzlicher Gruppe mit Fehler nach jedem der beiden PUTs, Restart, stale CAS, fremdem Actor und gegnerischem Zug), 28/28 A+-Suiten, historische Baseline reproduziert, 37/38 ausgewählte Produktregressionen (bekannter R108-05 rot), Standalone/PWA-Build bestanden. Alle fünf nativen Prüfungen Exit 77 vor Prüfbeginn (ERR_BLOCKED_BY_ADMINISTRATOR). Keine Produktfreigabe.

Git-Integrität und Wiederherstellung aus dev.70: erfolgreich, identischer HEAD. Die Testgruppen wurden separat ausgeführt. Keine Claude-Tokens benötigt.
