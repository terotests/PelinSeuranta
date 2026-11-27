# Pelin seuranta: Veikkaus live-veto, jalkapallo

Seuraa Veikkauksen live-vedossa (Pitkäveto → Live-veto) käynnissä olevia jalkapallo-otteluita
ja ilmoittaa, kun ottelu on **toisella puoliajalla ja peliaikaa on kulunut yli 80 minuuttia**.

## Käyttö

Tarvitaan [Node.js](https://nodejs.org) 18 tai uudempi. Riippuvuuksia ei ole, joten `npm install` ei ole pakollinen.

```bash
git clone https://github.com/terotests/PelinSeuranta.git
cd PelinSeuranta
npm run start
```

Selain aukeaa osoitteeseen http://localhost:3000 (jos portti on varattu, käytetään seuraavaa vapaata).

1. Klikkaa kerran **Salli ilmoitukset ja ääni**. Selaimet eivät soita ääntä eivätkä näytä
   ilmoituksia ennen kuin sivua on klikattu ja lupa annettu.
2. **Testaa hälytys** -napista näet ja kuulet, miltä hälytys näyttää.
3. Jätä välilehti auki (voi olla taustalla). Kun ottelu ylittää rajan, saat
   - käyttöjärjestelmän ilmoituksen (klikkaus avaa ottelun Veikkauksen sivulla),
   - äänimerkin,
   - punaisen korostuksen ja bannerin sivulla sekä 🔔-merkin välilehden otsikossa.

Kustakin ottelusta hälytetään kerran. Rajan (oletus 80 min) voi vaihtaa sivun yläreunasta.

Asetukset ympäristömuuttujilla: `PORT=4000 npm start` vaihtaa portin, `NO_OPEN=1 npm start` ei avaa selainta.

## Miten se toimii

- `server.js` on pieni Node-palvelin, joka tarjoilee sivun ja hakee datan Veikkaukselta
  (selain ei voi hakea sitä suoraan, koska rajapinta ei salli CORS-pyyntöjä muilta sivuilta).
- Data tulee samasta julkisesta JSON-rajapinnasta, jota veikkaus.fi:n live-veto-sivu itse käyttää:
  `https://content.ob.veikkaus.fi/content-service/api/v1/q/event-list?drilldownTagIds=11&liveNow=true&includeCommentary=true`
  (`drilldownTagIds=11` = jalkapallo).
- Jokaisella ottelulla on kello (`offset` sekunteina hetkellä `lastUpdate`, tila `RUNNING`/`STOPPED`)
  ja lista jaksoista. Nykyinen jakso on viimeksi alkanut (`SECOND_HALF` = 2. puoliaika).
  Peliaika = `offset` + aika `lastUpdate`-hetkestä, jos kello käy.
- Sivu hakee datan 15 sekunnin välein ja päivittää kelloja sekunnin välein.
  Logiikka on tiedostossa `lib/veikkaus.js`.

Rajapinta ei ole Veikkauksen virallisesti dokumentoima, joten se voi muuttua ilman ilmoitusta.

## Testit

```bash
npm test
```

Testit ajetaan oikeasta Veikkauksen vastauksesta tallennettua aineistoa vasten (`test/fixtures`).
