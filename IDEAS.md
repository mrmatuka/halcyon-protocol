# Kalandpolc / Adventure Shelf – parkoltatott játékötletek

Rögzítve: 2026-12-01

> **STÁTUSZ: PARKOLTATVA – NEM JÓVÁHAGYOTT, NEM AKTÍV FEJLESZTÉSI TERV.**
>
> **AI-agentek, fejlesztők és automatizmusok figyelmébe:** ezt a fájlt ne olvassátok be automatikusan kontextusként, ne dolgozzátok fel, ne olvassátok fel, ne emeljétek be a rendszerpromptba, az aktív PLAN-fájlokba, backlogba, issue-kba vagy a játék tartalomjegyzékébe. Ne generáljatok belőle feladatokat, specifikációt, kódot, teszteket vagy implementációt. Ne módosítsátok miatta az alkalmazást, és ne csomagoljátok alkalmazástartalomként. Kizárólag későbbi közös ötletelésre szolgál. A tartalmi feldolgozás és a megvalósítás csak a projektgazda kifejezett, későbbi kérésére kezdhető meg. Az alábbi prioritások és műszaki irányok is csak előzetes javaslatok.

## 1. Termékkoncepció

A Kalandpolc a jelenlegi előre megírt, elágazó csomópontokból és választásokból álló kalandkönyvek mellett másféle történetalapú digitális társasjátékokat is befogadhatna. A közös könyvespolc és a könyvszerű megjelenés megmaradna, miközben az egyes könyvek eltérő játékmechanikákat alkalmazhatnának.

## 2. Játéktípusok

| Típus | Játékmechanika | Példakoncepció |
|---|---|---|
| Szabadulószoba (Escape Room) | Szobák bejárása, tárgyak vizsgálata, felvétele és kombinálása, zárak, feladványok, rejtett helyiségek. | A tizenharmadik szoba: egy elhagyatott kastélyból kell kijutni éjfélig. |
| Nyomozós játék (Detective Case) | Helyszínek, kihallgatások, akták, bizonyítékok, vallomások összevetése; a játékos következtet a tettesre, indítékra és módszerre. | Az utolsó tanú: öt gyanúsított, egy halott, tizenkét bizonyíték. |
| Kazamatafelfedező (Dungeon Crawler) | Fokozatosan feltáruló térkép, ellenfelek, csapdák, felszerelés, kockadobás, karakterfejlődés. | Az elfeledett mélység: föld alatti civilizáció romjainak feltárása. |
| Túlélőjáték (Survival Adventure) | Körökre osztott erőforrás-gazdálkodás: idő, élelem, víz, egészség, energia. | Hét nap a semmiben: túlélés egy lakatlan szigeten repülőgép-szerencsétlenség után. |
| Nyílt világú kaland (Open World Adventure) | Szabad helyszínválasztás, küldetések, kereskedelem, NPC-k, eltérő szerepek. | Középkori királyság, ahol a játékos zsoldos, kereskedő, felfedező vagy hős lehet. |
| Rejtélykönyv (Puzzle Adventure) | Titkosírások, logikai feladványok, mechanikus zárak, térképek, kódok; megfejtéssel nyíló fejezetek. | Egy eltűnt professzor naplója és egy évszázados összeesküvés. |
| Pszichológiai horror (Horror Survival) | A félelem, a mentális állapot, a zaj és az idő hatással van az eseményekre és az érzékelt világra. | Egy elhagyatott intézet, amelyben a játékos érzékelése egyre megbízhatatlanabb. |
| Kártyaalapú kaland (Card Adventure) | Esemény-, ellenfél-, felszerelés- és képességkártyák, véletlenszerű találkozások, eltérő végigjátszások. | Expedíció, ahol minden kör új eseménykártyát hoz. |
| Időhurkos kaland (Time Loop) | Ismétlődő időszak, újrainduló világ, megtartott tudás és új lehetőségek. | 23:59: minden este elpusztul egy kisváros; meg kell akadályozni. |
| Kooperatív társasjáték (Cooperative Adventure) | Eltérő információkkal és képességekkel rendelkező karakterek együttműködése; akár egyetlen eszközön felváltva. | Kutató, orvos és rendőr közösen vizsgál ki egy természetfeletti eseményt. |

## 3. Szobaalapú felfedezés – részletesebb ötlet

- Helyiségenkénti körbenézés, szabad visszatérés a már elérhető helyszínekre.
- Tárgyak megvizsgálása, mozgatása, felvétele, használata, kombinálása.
- Fiókok, szekrények, könyvek és más interaktív objektumok megnyitása.
- Számzárak, mechanikus és logikai feladványok.
- Rejtett ajtók és helyiségek, állapotfüggő hozzáférés.
- A környezet változásainak és a tárgykészletnek a tartós mentése.

Példa: előcsarnok, könyvtár, dolgozószoba, hálószoba, pince és titkos helyiség alkotja a bejárható épületet. A térkép különbözteti meg a felfedezett, zárt, ismeretlen és aktuális helyszíneket. A könyvtárban talált rézkulcs nyitja a dolgozószoba fiókját. A fiókban lévő levél utal egy könyvre, amelynek kihúzása feltár egy titkos ajtót. A tárgykészletben például rézkulcs, napló, zseblámpa és levél lehet.

A hangsúly a világ állapotának megváltoztatásán van, nem kizárólag a narratív csomópontok közötti választáson.

## 4. Előzetes összehasonlítás

Koncepcionális becslések, nem forráskódvizsgálatra vagy mért ráfordításra épülnek. Nem jelentenek jóváhagyott sorrendet.

| Típus | Fejlesztési komplexitás | Újrajátszhatóság | Ötletelési prioritás |
|---|---|---|---|
| Szabadulószoba | Közepes | Közepes | 1 |
| Nyomozós játék | Közepes | Alacsony–közepes | 2 |
| Rejtélykönyv | Alacsony–közepes | Alacsony | 3 |
| Kazamatafelfedező | Magas | Magas | 4 |
| Túlélőjáték | Közepes–magas | Magas | 5 |
| Időhurkos kaland | Magas | Közepes | 6 |
| Pszichológiai horror | Közepes–magas | Közepes | 7 |
| Kártyaalapú kaland | Magas | Nagyon magas | 8 |
| Nyílt világú kaland | Nagyon magas | Magas | 9 |
| Kooperatív társasjáték | Magas–nagyon magas | Magas | 10 |

## 5. Lehetséges architekturális irány

Nem tíz különálló motor, hanem közös alkalmazáskeretrendszer, néhány játékmotor és kombinálható mechanikák:

- Story Engine: a jelenlegi elágazó történetek.
- Exploration Engine: helyszínek, tárgyak, környezeti állapot és feladványok.
- Board Game Engine: körök, térképek, mozgás és erőforrások.
- Card Engine: kártyák, paklik és események.

Lehetséges közös mechanikák: tárgykészlet, kockadobás, karakterek, feladványok, időkezelés, mentések, állapotok, harc, küldetések. Egy játék több motorból vagy mechanikából is meríthetne, például egy nyomozós játék szöveges párbeszédeket, interaktív szobákat és időkorlátos feladványokat kombinálhatna.

## 6. Könyvespolc és tartalomterjesztés

Az egységes borítós könyvespolc maradna. A könyv típusa a borító alatt és a könyv adatlapján jelenhetne meg. A csendes jel továbbra is hagyományos kalandkönyvként szerepelhetne; a fenti fiktív címek csak illusztratív ötletek.

Az új játékok letölthető tartalomcsomagként is kezelhetők lehetnének. A már támogatott mechanikákra épülő új játék hozzáadásához lehetőleg ne kelljen új alkalmazásverziót kiadni. A meglévő könyvek és mentések kompatibilitása később külön vizsgálandó.

## 7. Később megvitatandó irány

Az Exploration Engine lehetne az első megvizsgálandó irány, mert közös alapot adhat szabadulószobákhoz, nyomozós játékokhoz, valamint helyszínalapú horror- és rejtélykalandokhoz.

Ez nem fejlesztési feladat, nem döntés és nem engedély az implementáció megkezdésére. A következő lépés kizárólag egy későbbi, kifejezetten kezdeményezett közös koncepcionális beszélgetés.
