# ÉN app (P-004) – saját telefonos/asztali app

- **App:** GitHub Pages (Bigitius/en-app) – index.html, endb.js (adatréteg), config.js (nyilvános Google-ügyfélazonosító), sw.js (offline héj), manifest.
- **Adat:** „ÉN adatok” Google-tábla Bigi saját Drive-ján (ÉN app mappa). Az app csak a saját maga által létrehozott fájlt látja (drive.file).
- **Háttér:** backend/ – Google-szkript (clasp). 5 percenként: ÉN app/beerkezo/*.json → tábla; változásnál ÉN app/export/<gyűjtemény>.json.
- **Háttérfeladatok (Claude):** írás = JSON-fájl a beerkezo mappába; olvasás = export/*.json.
- **Titok a repóban: SOHA.** Adat a repóban: SOHA.
