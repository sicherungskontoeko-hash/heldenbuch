# Content-Integration (Kurzanleitung mit Fundstellen)

Vorgehen immer: vorhandenes ähnliches Element suchen (`grep -n "id-des-beispiels" quelle/*.js`), Struktur kopieren, ID neu und stabil wählen, `bash build.sh`, passende Tests (`daten`, `erweiterung`, `combos`, `ressourcen`, `pruefbericht`) laufen lassen.

| Inhalt | Ort | Hinweise |
|---|---|---|
| Klassen (SRD) | `data.js` `CLASSES` | hd, prim, Stufenmerkmale, Ressourcen in `calc.js` |
| Eigene Klassen | `hbclasses.js` (Einträge mit `table`, `res:(l,c)=>[{k,n,max,reset}]`, `feats:[[stufe,name,text]]`, Optionslisten wie `RUNES`) | `home:true` = Erweiterung; Aktive Fähigkeiten in `turn.js` `FEAT_ACTIONS` (`when`, `cost` a/b/r/f, `res`, `run`) |
| Unterklassen | `subs.js`, `subs2.js` | Bilder `subpics.js` |
| Völker | `data.js` `SPECIES` (+ `SPECIES_FLAVOR`) | Bewegung/RK in `derive` |
| Hintergründe, Talente | `data.js` `BACKGROUNDS`, `FEATS` | Talente mit `uses` werden Ressourcen `ft_…` |
| Zauber | `spells.js`/`spells2.js` `SPELLS` (Text), `spelldata.js` `SPELL_DATA` (n,s,up,save,half,atk,heal,type), `spellflav.js` | Rechnung nach `SPELL_DATA`, sonst Text-Regex (fehleranfällig); Folgeschaden `rules.js` `FOLLOW`; Zustände `SPELL_COND` |
| Waffen/Rüstungen | `data.js` `WEAPONS`, `ARMOR` | |
| Magische Gegenstände | `items2.js`/`extra.js` `MAGIC_ITEMS` (`drink`, `cons`, `att`, `wpn`, `extra`, Ladungen) | Verfluchte/mitwachsende Gegenstände, experimentelle Tränke, Körpermodifikationen, Artefakte: **nicht umgesetzt** (keine Beauftragung im Paket belegt) |
| Monster | `monsters2.js` `BESTIARY` | Bilder `mobpics.js`, Rettungswürfe `mobsaves.js` |
| Begleiter | `COMPANIONS` (`grep`) | |
| Ressourcen/Rast | `res[]` mit `reset:'short'|'long'`, `build:true` = Aufbauressource; `doRest` in `extra.js` | |
| Aktionen/Kosten | `tSpend(ch, 'a'|'b'|'r'|'f', label)` | Reaktion `r`, frei `f` |
| Zustände | `data.js` `COND` (`adds`), Herkunft `P.effOwn` | |
| Effekte/Konzentration | `effects.js`, `P.conc`, `endConc` | |
| Resistenz/Schaden | `hitExtras`, `savedmg.js` | |
| Speicherung | automatisch über `persist`; neue Felder in `play` validieren (`charShapeErrors`) | |
| Multiplayer | Tisch-Payload nur Name/Klasse/TP/RK/Zustände/Würfe | keine Geheimnisse übertragen |
