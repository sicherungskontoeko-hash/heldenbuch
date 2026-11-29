# Fablecrown dev.183 – Originaloberfläche an A+ angebunden

HEAD: df3bbbaddb507dd9dc6ff539491558017558085e, Branch gpt/dev58-fix. Basis: dev.182 (1404fe09889826927e55f2a784de8ea12363db5c).

## Ergebnis
Der nächste Schritt aus dem Gesamtaudit dev.182 ist umgesetzt: Aus dem vollständigen normalen Produktbuild entsteht ein ausdrücklich separater Testbuild, der die originalen Kampfbuttons, Eingabefelder, Bestätigungsdialoge, den Begegnungsplaner und Effektformulare verwendet. Die unterstützten Aktionen werden über A+ verarbeitet, der alte Kampf-Writer wird in diesem Build gesperrt. Charakter-, Vault- und Netzwerk-Boot bleiben abgeschaltet. Der normale Standalone- und PWA-Build bleibt unverändert. Keine Veröffentlichung.

Unterstützte Schreibpfade: Kampfstart, Bestiarium-Gegneranlage, erster Zug, Gegner-TP Schaden/Heilung, generische Effekte anlegen/bearbeiten/entfernen, Zugwechsel, Reset, Kampfabschluss. Alte UI-Handler übernehmen ihre bisherigen Eingabeprüfungen. Der Adapter projiziert den bestätigten Zustand nach dem Commit; die Anfangs-/Endchronik liegt im selben Record. Die interne Status-/Chronikanzeige ist noch keine fertig integrierte Produktchronik. Nicht angebundene Aktionen sind im Testbuild gesperrt. Test-DB und Testursprung getrennt; keine echten Spielstände verwenden.

## Tests auf dev.183

| Prüfung | Ergebnis |
|---|---|
| A+-Kandidatensuiten | 28/28 bestanden |
| Historische Baseline | 1/1 bestanden (Fehlerreproduktion, nicht Produktfreigabe) |
| Standalone/PWA | 2/2 Builds bestanden |
| Ausgewählte Produktregressionen | 37/38 bestanden, R108-05 historischer Gegner-ID-Fall rot |
| Vollständige Originaloberfläche im Chromium, flüchtiges Backend | 16/16 Einzelprüfungen bestanden |
| Native Browser/IDB | 0/4 bestanden, 4 blockiert vor Prüfbeginn (ERR_BLOCKED_BY_ADMINISTRATOR, Exit 77) |
| Git fsck, Bundle verify, Wiederherstellung | bestanden, identischer HEAD |

Der zentrale Kontrolllauf wurde durch das Ausführungslimit nach den Produktregressionen beendet. Original-UI und vier native Tests wurden danach separat auf demselben HEAD und frisch gebauten Artefakten ausgeführt. Rohprotokolle beiliegend; kein behaupteter durchgehender Kontrollrunner-PASS.

## Abnahmegrenzen
Keine vollständige produktive A+-Integration. Ein lokaler künstlicher SL-Tisch, keine authentifizierte Sitzung, keine echten Helden oder private Ressourcen, keine Mehrgeräte-Konfliktabnahme, kein echter Datenbank-Neustart belegt. Die 16 Original-UI-Prüfungen laufen mit einem explizit flüchtigen Testbackend. Zwei sequenzielle Effekte belegen noch nicht D150-01 (konkurrierende Effekte); D150-02 (autoritative Kapazitätskonflikte) ebenfalls offen. Keine Änderung an Spielwerten, Datenformaten, Lore oder Bildern. Kein Push/Merge/Deployment.

## Reproduktion
`cd quelle && python build_app.py && python architektur/aplus-product-ui.test.py --offline`. Native Variante ohne --offline benötigt Playwright, Chromium und erlaubte Loopback-Navigation. Gesamtlauf `node architektur/run-control.cjs /pfad/logs`. Testbuild-Erstellung `node architektur/build-aplus-product.cjs /tmp/aplus-product-test.html`. Die native Variante prüft zusätzlich Reload und veralteten zweiten Tab. Den Testbuild nicht auf einer produktiven Origin öffnen.

## Nächster notwendiger Fortschritt
Original-UI auf echte Teilnehmerinitiative, Charakter-/Ressourcenaktionen und autoritative Sitzung erweitern; D150-01 und D150-02 als Mehrgeräte-End-to-End-Szenarien. Danach Migration und vollständige Produktabnahme. Keine weiteren isolierten Modelltests als Produktfortschritt ausgeben. Claude-Budget bis zu einem durchgängigen Produktpfad aufsparen.
