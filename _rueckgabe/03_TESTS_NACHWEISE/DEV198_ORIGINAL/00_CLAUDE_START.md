# dev.198 – gezielte Endabnahme
HEAD `42d7d53a6d6e4a04197c64adbeab9db91c046e9a`. Lies Abnahmebericht.md, dann `python3 PRUEFEN.py`. Falls Abhängigkeiten fehlen: `cd quelle && npm ci --ignore-scripts && npx playwright install chromium && cd ..`.
Priorität: multi 3×18/18, gk-netz (GK01/GK07-T06), native Speicherprüfung. Modelltests und Offline-GK sind bereits grün. Keine Codeänderungen, keine Testerwartungen ändern, keine neuen Funktionen. Nur FAIL/OFFEN mit Soll/Ist, Ursache und Repro melden. Max. 200 Wörter.
