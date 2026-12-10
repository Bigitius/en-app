# ÉN app (P-004) – saját telefonos/asztali app

- **App:** GitHub Pages (Bigitius/en-app) – index.html, endb.js (adatréteg), config.js (nyilvános Google-ügyfélazonosító), sw.js (offline héj), manifest.
- **Adat:** „ÉN adatok” Google-tábla Bigi saját Drive-ján (ÉN app mappa). Az app csak a saját maga által létrehozott fájlt látja (drive.file).
- **Háttér:** backend/ – Google-szkript (clasp). 5 percenként: ÉN app/beerkezo/*.json → tábla; változásnál ÉN app/export/<gyűjtemény>.json.
- **Háttérfeladatok (Claude):** írás = JSON-fájl a beerkezo mappába; olvasás = export/*.json.
- **Titok a repóban: SOHA.** Adat a repóban: SOHA.

## Munkapult-szabályok (2026-12-10 óta a Munkapult fejleszti)
- **Egészségadat SOHA** a repóba, commit-üzenetbe, ALLAPOT/DONTESEK-be vagy tesztbe (a repó nyilvános!). Tesztadatnál csak kitalált, nyilvánvalóan hamis értékek.
- **Élesítés = push a main-re** (GitHub Pages ~1 perc). A `sw.js` hálózat-előbb, így frissítés után Ctrl+F5 elég.
- **Teszt:** `munkapult.json` -> `node --test teszt/szintaxis.test.js` (minden szkript lefordul). Felületi próbához ál-adatbázis kell: az `endb.js` helyére egy `window.claude.use("db")`-t utánzó mock (collection().onSnapshot, doc().set/delete).
- **Adatírás a háttérből:** JSON az `ÉN app/beerkezo` mappába (`{"forras","ops":[{op:set|merge|delete,coll,id,data}]}`), olvasás az `ÉN app/export` mappából. A táblát kézzel ne szerkeszd.
- **Új gyűjtemény:** a COLLS listába (index.html) is fel kell venni.
- Gépen és telefonon is nézd meg (1440 px és 400 px széles nézet).
