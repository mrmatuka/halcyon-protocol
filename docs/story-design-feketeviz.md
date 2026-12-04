# Feketevíz – történetterv (Időhurok)

> **SPOILER: a teljes megoldást tartalmazza.** Aki játszani akar vele, ne olvassa tovább.

> **A végleges tartalom forrása a generátor (`tools/content/feketeviz.py`).** A végleges könyvben 7 befejezés van: a fentiek mellett a „Csendes reggel” (a gát áll, Arató elengedi az órát, de a kiürítés vagy Szendrey leleplezése elmaradt). A távirat csak délig adható fel, a válasz 21:00-kor érkezik; Kovács 21:30 után részeg, ha nem öntöd ki a pálinkáját; Szendrey Hollósi semlegesítése nélkül négy órára bezárat. A teljes végigjátszás: `adventures/feketeviz/walkthrough.json`.

## Alaphelyzet

1911. október 9. Feketevíz kitalált felvidéki bányászváros egy völgyben, fölötte a nemrég épült Szent Borbála-gát. A játékos **Rozs Dániel** (27), vasúti távírász, a reggeli 6:10-es vonattal érkezik új állomáshelyére.

Aznap éjjel **23:59-kor átszakad a gát**, a víz elönti a várost. Dániel a távírdában a hullám hangjára… **újra a 6:10-es vonaton ébred.** A nap ismétlődik.

**Cél:** megakadályozni a gátszakadást, és kijutni a hurokból – ebben a sorrendben. Ha a hurkot előbb töröd meg, a nap utoljára, véglegesen lefut (rossz befejezés).

## A hurok szabályai (a játékos számára fokozatosan derülnek ki)

- Minden hurok 06:10-től 23:59-ig tart; halálkor is újraindul.
- Csak a **tudás** marad meg (nevek, kódok, menetrendek, titkok); a tárgyak és a világ visszaáll.
- A hurokszámláló látszik. 20 hurkon belül elérhető a legjobb befejezés („Feketevíz hajnala”), később már csak a jó.
- A tudás új témákat nyit: aki ismeri a jelszót, annak az idegen „régi ismerősként” felel.

## Helyszínek (8) és utazási idők

Állomás és távírda · Főtér és toronyóra · Fogadó (Hollós) · Templom · Bányatelep és igazgatóság · Kolónia (bányászházak) · Gátőrház · A gát koronája.
A gát koronája a várostól 45 perc gyalog; a toronyóra–gát út a legrövidebb ösvényen 30 perc (ezt meg kell találni).

## Szereplők (10, menetrenddel)

| Név             | Szerep                            | Titok                                                                                                                                                                                 |
| --------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arató Lőrinc    | órásmester, a toronyóra gondozója | **ő indította a hurkot** a toronyóra „örökmozgó” szerkezetével (a lánya a 1909-es tárnaomlásban halt meg; vissza akarta fordítani az időt) – szintén emlékszik a hurkokra, de tagadja |
| Szendrey Viktor | bányaigazgató                     | tudta, hogy a gát betonja silány (sikkasztás), elhallgatja                                                                                                                            |
| Kovács Imre     | gátőr                             | iszik; 21:30-kor elalszik a gátőrházban                                                                                                                                               |
| Balla Péter     | bányász, szakszervezeti szervező  | az egyik „összeesküvő”: robbantást tervez a **zsilip** ellen, hogy leleplezze a gátat – nem tudja, hogy ezzel az egészet döntené le                                                   |
| Mészáros Teréz  | fogadósné                         | Balla segítője, ő rejti a dinamitot a pincében                                                                                                                                        |
| Hollósi Bálint  | csendőr őrmester                  | Szendrey zsoldjában; letartóztatja, aki „zavart kelt”                                                                                                                                 |
| Szabó Anna      | postamesternő, Dániel főnöke      | tudja a távíró-kódkönyv titkos kódját a megyei mérnöki hivatalhoz                                                                                                                     |
| Vida plébános   | pap                               | a harangjelzéssel ki lehet üríteni a várost (de csak 22:00 után hiszi el)                                                                                                             |
| Nagy Jolán      | Arató lányának egykori barátnője  | a kulcs Arató megtöréséhez (a lány utolsó levele nála van)                                                                                                                            |
| Fodor Márk      | mérnök-segéd                      | a gát hibáinak tervrajza nála; 19:00-kor elutazik a vonattal                                                                                                                          |

## A katasztrófa valódi oka

Három szál fut össze 23:59-kor:

1. **Silány gát** (Szendrey sikkasztása) – önmagában is gyenge.
2. **Balla robbantása** a zsilipnél 23:50-kor – ez indítja el a szakadást.
3. **A toronyóra** a hurkot tartja fenn; ha a végső hurokban a gát megmarad, de az óra fut tovább, a hurok másnap is ismétlődne (Arató nem engedi el).

## Ívek (tudáselemek, mindegyik több hurkot igényel)

| Ív               | Megszerzendő tudás                                                                         | Két út                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| A robbantás      | ki, hol, mikor robbant                                                                     | Balla követése a kolóniából (menetrend) · Teréz pincéje (kulcs a fogadóban)                                    |
| Balla meggyőzése | Fodor tervrajza vagy a gátőr vallomása → Balla megérti, hogy a robbantás a várost ölné meg | Fodor elkapása 19:00 előtt · Kovács józanon tartása 21:00-ig                                                   |
| Szendrey         | sikkasztás bizonyítéka → leleplezés/kényszerítés                                           | igazgatósági pénztárkönyv (kód: a hurkokban kitalálandó) · Hollósi lefizetésének tanúja                        |
| A távirat        | kód a megyei mérnöki hivatalhoz → 22:00-ra zsilipnyitó parancs (a víz leeresztése)         | Anna bizalma (3 téma, több hurok) · a kódkönyv titkos lapja (a templom kórusán)                                |
| A kiürítés       | harangjelzés + a plébános meggyőzése                                                       | Arató lányának sírja (a plébános tud a hurokról-szerű álmokról) · Hollósi semlegesítése                        |
| Arató            | rájönni, hogy ő is emlékszik; megtörni                                                     | Jolán levele · Arató műhelyében a hurok-szerkezet rajza; a toronyóra leállítása **csak a gát megmentése után** |

## A végső hurok (példaterv – a megoldó ezt ellenőrzi)

06:10 érkezés → 06:40 Anna (kód) → 07:30 távirat a mérnöki hivatalnak → 09:00 igazgatóság (pénztárkönyv) → 11:20 Hollósi semlegesítése → 13:00 Jolán levele → 16:45 Fodor a tervrajzzal → 18:30 Balla a kolóniában (meggyőzés) → 20:00 Teréz pincéje (dinamit elvétele) → 21:00 Kovács a gátőrházban → 22:00 zsilipnyitás → 22:15 harang, kiürítés → 23:30 toronyóra: Arató és az óra leállítása.

Ez szándékosan szoros: a tartalék kb. 40 perc; a rövidebb ösvény ismerete nélkül nem fér bele.

## Befejezések (6)

| Befejezés                           | Feltétel                                                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------------------------- |
| **Feketevíz hajnala** (legjobb)     | gát megmentve, város kiürítve, Szendrey leleplezve, Arató elengedi az órát – ≤ 20 hurok             |
| **Reggel**                          | ugyanez, > 20 hurok                                                                                 |
| **Megmentett város, megtört ember** | a gát megmarad, de Arató nem engedi el – az órát erővel állítod le, Arató a toronyból… (keserű vég) |
| **Kiürített völgy**                 | a gát átszakad, de mindenki kijutott – a hurok megszakad                                            |
| **Örök október**                    | a gátat megmented, de az óra fut: a hurok marad, más mintázattal (titkos, rejtett vég)              |
| **Az utolsó éjszaka**               | a hurkot a gát megmentése előtt töröd meg (rossz vég)                                               |

## Szerkezet

1. `prologus` (story): érkezés, az első nap gyorsított, „normál” lefutása, a katasztrófa, az ébredés.
2. `varos` (town): a fő játéktér, hurkokkal.
3. Rövid story-betétek bizonyos tudáselemeknél (Arató emlékezése, Jolán levele).
4. `epilogus` (story, a befejezéstől függően).
