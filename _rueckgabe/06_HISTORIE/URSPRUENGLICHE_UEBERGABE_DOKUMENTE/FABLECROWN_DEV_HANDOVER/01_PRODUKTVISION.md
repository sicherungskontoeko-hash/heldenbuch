# Produktvision und verbindliche Designentscheidungen

## Vom Auftraggeber vorgegeben
- Fablecrown dient dem tatsächlichen Spielen von D&D am Tisch und unterstützt das Rollenspiel, ersetzt es nicht.
- Smartphones und Tablets stehen im Vordergrund; PC (Electron, Browser) ist weitere Geräteklasse.
- Möglichst offlinefähig, local-first. Kein obligatorisches Benutzerkonto.
- Geräteübergreifende Speicherung nur optional (Fablecrown Vault, E2E-verschlüsselt; V3 = echter Dienst braucht Freigabe).
- Die Spielleitung behält die Kontrolle über Regelentscheidungen (Regeln der Runde, SL-Bestätigungen, manuelle Übersteuerung).
- Eigene Klassen, Völker und Inhalte («✦ Fablecrown»/Erweiterung) sind ein wesentliches Alleinstellungsmerkmal.
- Eigenständige Fantasy-Identität «Fablecrown» (vorher «Heldenbuch»).
- Regelgrundlage: SRD 5.2.1 (D&D 2024), sofern keine bewusste Hausregel/Abweichung.
- Schweizer Rechtschreibung verbindlich.
- Nicht primäres Ziel: KI-Spielleitung, Kampagnen-/Story-/NSC-/Weltgeneratoren, umfangreiche Kampagnenverwaltung, umfangreiche Homebrew-Editoren, virtuelle Spielwelten, überdimensionierte VTT-Systeme.

## Weitere bekannte Entscheidungen aus der Entwicklung
- Leitsatz «Gespielt wird am Tisch»: Automatisierung nur, wo sie am Tisch Zeit spart; komplexe Fälle bleiben bewusst manuell mit klarem Hinweis (z. B. vorbereitete Handlung, Abfangen, Ziel-/Effektabwicklung bei Mitspielern).
- Online-Tisch: vertrauensbasiert für private Runden (gemeinsamer Raumschlüssel, MQTT über öffentliche Broker). Nicht für öffentliche Runden mit Unbekannten ausgelegt (Master/Tech-Audit FC68-05; in ANLEITUNG dokumentiert).
- Abwechselndes Spielen auf mehreren Geräten ist Normalfall des Vaults; kein gleichzeitiges kooperatives Bearbeiten.
- Rebranding: sichtbare Namen «Fablecrown», technische IDs bleiben (Kompatibilität). Übergangsweise liefert das Release Installer zusätzlich unter den alten Heldenbuch-Namen.
- Balance-Entscheidungen zu eigenen Klassen/Völkern: `projekt/berichte/BALANCE_DECISIONS.json` (78 Einträge, vom Auftraggeber freigegeben bzw. umgesetzt); Seidling «Flügelschlag» ab Stufe 5 ausdrücklich gewünscht.
- Der Auftraggeber testet am Tisch und meldet Probleme über «Stolperstein melden» (App-Menü).
