#!/usr/bin/env bash
# Baut index.html aus den Quelldateien. Läuft aus jedem Verzeichnis (Pfade relativ zum Skript).
set -euo pipefail
cd "$(dirname "$0")"
FILES=(data.js spells.js spells2.js spelldata.js calc.js hbclasses.js gaben.js subs.js subs2.js flavor.js pics.js subpics.js assets.js crests.js extra.js vfx.js vfxspiel.js items2.js scenes.js theme.js theme-fx.js turn.js effects.js rules.js search.js encounter.js monsters2.js randenc.js mobfx.js mobedit.js loot.js explain.js ux.js help.js hilfe.js verlauf.js spellflav.js info.js dice3d.js wuerfel3d.js vfxton.js vfxui.js levelup.js savedmg.js mechanics.js welcome.js mobsaves.js mobpics.js initcall.js adv-machtader.js adv-krug.js adventure.js slhelfer.js chronik.js kbuch.js claudebr.js stand.js pflege.js geschichte.js ddbimport.js vault.js vaultui.js atomicstore.js app.js)
missing=0
[ -f shell.html ] || { echo "FEHLT: shell.html" >&2; missing=1; }
for f in "${FILES[@]}"; do [ -f "$f" ] || { echo "FEHLT: $f" >&2; missing=1; }; done
[ $missing -eq 0 ] || { echo "Build abgebrochen: Quelldateien fehlen (assets.js/scenes.js enthalten nur Bilder und liegen dem Quellcode-ZIP ggf. separat bei)." >&2; exit 1; }
TMPD="$(mktemp -d)"; TMP="$TMPD/all.js"; trap 'rm -rf "$TMPD"' EXIT
cat "${FILES[@]}" > "$TMP"
if command -v node >/dev/null; then node --check "$TMP" || { echo "Build abgebrochen: Syntaxfehler" >&2; exit 1; }; echo SYNTAX_OK; else echo "Hinweis: node nicht gefunden, Syntaxprüfung übersprungen" >&2; fi
# Die reinen Bilddateien kommen als eigene <script>-Blöcke zuerst: sie enthalten nur Latin-1-Zeichen, der Browser kann sie
# dann platzsparend (1 Byte pro Zeichen) lesen, und der eigentliche Programmcode wird schneller übersetzt.
ASSETS=(scenes.js pics.js subpics.js assets.js mobpics.js)
CODE="$TMPD/code.js"; for f in "${FILES[@]}"; do case " ${ASSETS[*]} " in *" $f "*) ;; *) cat "$f" >> "$CODE";; esac; done
if command -v node >/dev/null; then node --check "$CODE" || { echo "Build abgebrochen: Syntaxfehler im Programmcode" >&2; exit 1; }; fi
# Inter (Schriftprofil «Royal») steckt auch in der Browserfassung lokal: Bedienung und Zahlen sehen überall gleich aus,
# ohne Netz und ohne Ersatzschrift (Designauftrag 4.12.: keine externen Schriftabhängigkeiten für die Grundschrift).
INTER="$(base64 < fonts/inter/files/inter-latin-wght-normal.woff2 | tr -d '\n\r')"
{ cat shell.html; echo "<style>@font-face{font-family:'Inter';font-style:normal;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,$INTER) format('woff2')}</style>"; for f in "${ASSETS[@]}"; do echo '<script>'; cat "$f"; echo '</script>'; done; echo '<script>'; cat "$CODE"; echo '</script>'; } > index.html
wc -c index.html
