# ALLAPOT -- P-004-en-app
Utolsó frissítés: 2026-12-10 (átadás a Munkapultnak; eddig a chat-Claude fejlesztette)

## Hol tartunk (csak MÉRT tények)
- Az app ÉLES: https://bigitius.github.io/en-app/ (GitHub Pages, repo Bigitius/en-app -- NYILVÁNOS, mert a Pages így ingyenes; adat és titok soha nincs benne).
- Asztali indítás: az asztali „ÉN” ikon -> Chrome `--app=https://bigitius.github.io/en-app/` (2026-12-06 javítva; a régi claude.ai-os artifactra mutatott).
- Adatréteg: `endb.js` -- „ÉN adatok” Google-tábla Bigi saját Drive-ján (ÉN app mappa), Google Identity Services token, scope `drive.file`. A régi `claude.use("db")` felületet utánozza.
- Háttér: `backend/Code.js` (Apps Script, clasp) 5 percenként: `ÉN app/beerkezo/*.json` -> tábla; változásnál `ÉN app/export/<gyűjtemény>.json`.
- Kész szakaszok: 0 (B3 látványterv, sötét design), 1–2 (váz, tábla), 3 (vérnyomás, bevásárlás), 4 (hírek, portfólió, költségek, fodrász), 5 (alvás/mozgás az óráról; gyógyszerek, időpontok, leletek -- csak gépen), 6 (étrend, étrend-kiegészítők, testmérések; testmérés telefonon is).
- Utolsó commitok: 78c8d3d (5. szakasz), e00d978 (6. szakasz), 400f23f (.gitignore). Mind pusholva (origin/main = e00d978, mért 2026-12-06).
- Ütemezett feladatok (felhős, a beerkezo mappába írnak): reggeli gyűjtés 9:15 naponta (számlák, fodrász, egészség, EESZT-időpontok, új leletek, recept-jelzés); hírek 6:31; portfólió árfolyam H–P 18:00, napi hír H–P 22:30, heti szo 8:00; heti étrend cs 20:10 (a gépet igényli); mérés-emlékeztetők 7:15 és 20:05; havi jelentés-piszkozat 20:21.
- 2026-12-06 09:16 reggeli gyűjtés: hibák [] (mért, export/meta.json).
- Automatikus teszt: `teszt/szintaxis.test.js` (5/5: minden szkript lefordul, nincs titok-minta) -- `munkapult.json` szerint fut.

## Mi nyitott (mindegyiknek dátuma)
- (2026-12-10) BELÉPÉS: a Google-token óránként lejár, csak érintésre újítható; István panasza: nincs friss adat, kattintásra belépést kér. Két út Istvánnak felkínálva: A) indításkor egy „Belépés” gomb + óránként csak egy sáv; B) Apps Script webappra költözés, automatikus belépés. ISTVÁN DÖNTÉSÉRE VÁR.
- (2026-12-10) A Munkapult Beírója csak PRIVÁT repóba pushol, az en-app nyilvános -> a Munkapult munkája a helyi main-be kerül, de élesbe (Pages) nem. Megoldásra vár (lásd DONTESEK, ISTVÁN DÖNTÉSÉRE VÁR).
- (2026-12-10) Heti étrend-feladat első futása 12-10 20:10 -- ellenőrizni (bevasarlas új hét, vacsorak).
- (2026-12-04) Telefonos javítások (indító animáció 2 mp kitartás; telefonos Ma lap a B3 szerint) -- kód szerint megvannak, telefonon NEM igazolt.
- (2026-12-05) Orvosi teendők/kontrollok modul: későbbre halasztva (István döntése).
- (2026-12-06) Testmérés-kártya: első valódi bejegyzés után ellenőrizni a diagramot gépen és telefonon.

- (2026-12-10) FIGYELEM: a repó nyilvános -- ebbe a fájlba se kerüljön személyes vagy egészségadat.

## Következő lépés
- István dönt a belépésről (A vagy B) és a push-útról; utána az első Munkapult-megbízás a belépés javítása.
