# Az üvegház – történetterv (Nyomozás)

> **SPOILER: a teljes megoldást tartalmazza.** Aki játszani akar vele, ne olvassa tovább.

> **A végleges tartalom forrása a generátor (`tools/content/uveghaz.py`).** A végleges könyvben: Gáspár az első nap 15:00-ig és a második nap 14–17 között nem beszélhető (nyugtató, alvás); Lenke az első nap 16:00-tól; Bence előtt Hanna szembesítés nélkül is megnyílik, Vera két plusz megfigyelést tesz (hullafoltok, rostok); az első éjjel Feketét követve a gyűszűvirág nyomainak eltüntetése bizonyíték lesz. A legjobb verdikthez mind a 8 kérdés kell; a megoldókulcs: `adventures/uveghaz/answers.json`.

## Alaphelyzet

1937. január 14–16., Budapest, Svábhegy. Hóvihar zárja el a fogaskerekűt és az utat; a Vértessy-villából három napig senki nem jut le a városba, telefon nincs (a vonal leszakadt).

**Áldozat:** Vértessy Ilona (52), botanikus, Európa-szerte ismert orchideagyűjtő. Január 14-én reggel holtan találják a fűtött üvegházban. Az ajtó belülről zárva, a kulcs a zárban, ráfagyva. A kazán éjjel leállt; az üvegházban fagypont alatti a hőmérséklet, a ritka _Dendrobium vertessyanum_ eltűnt a polcáról.

**A játékos:** Szalai Vera (31), a Pannonia Biztosító kárszakértője. Az orchidea (és Ilona élete) biztosítása miatt érkezett előző este, a vihar ott ragasztotta. A család „biztosítási ügyként” kezeli – rendőrség nincs, csak ő.

Választható hős (a karaktermodul szerint): **Szalai Vera** (Észrevétel, Tudás erős – több összevetés), **Kardos Bence**, Vera kollégája (Empátia erős – a szembesítések olcsóbbak, kevesebb bizalomvesztés).

## Szereplők (gyanúsítottak és tanúk)

| Név                   | Kapcsolat              | Amit mutat                      | Amit rejt                                                        |
| --------------------- | ---------------------- | ------------------------------- | ---------------------------------------------------------------- |
| Vértessy Gáspár (58)  | férj, bankár           | gyászoló, nyugodt               | a bank csőd szélén; ő rendezte meg a zárt üvegházat              |
| Vértessy Lenke (24)   | „unokahúg”, festő      | lázadó, örököl?                 | valójában Ilona lánya (titkos örökbeadás) – vörös hering-indíték |
| dr. Fekete Ármin (61) | háziorvos, régi barát  | segítőkész, kezeli a halottat   | **a gyilkos**                                                    |
| Marosi János (45)     | kertész                | ideges, mert a kazán az ő dolga | éjjel részegen aludt, nem nézett rá a kazánra                    |
| Pap Hanna (19)        | szobalány              | sokat látott                    | levelet kézbesített Ilonától, és megígérte, hogy elégeti         |
| Borbély Elek (40)     | vendég, rivális gyűjtő | kimért, kíváncsi                | **ő vitte el az orchideát** (lopás, nem gyilkosság)              |

## Az igazság (rétegenként)

1. **Ki ölt:** dr. Fekete Ármin.
2. **Hogyan:** gyűszűvirág-kivonat (digitalis) Ilona szívcseppjeiben – az üvegben kicserélte a tartalmat (az üveg címkéjén az ő kézírása, a dátum régebbi, mint a recept).
3. **Mikor és hol:** este 22:40 körül, Ilona hálószobájában (nem az üvegházban).
4. **Miért:** Ilona rájött, hogy Fekete 1919-ben hamisan „szívbénulást” írt be első férje, Halmi Kornél halotti bizonyítványába – valójában Fekete orvosi hibája ölte meg. Ilona levélben (Hanna kézbesítette) feljelentéssel fenyegette.
5. **Ki rendezte a tetthelyet:** Gáspár. Hajnali 1-kor halva találta Ilonát, és azt hitte, természetes halál.
6. **Miért rendezte:** az életbiztosítás új, kétszeres összegű kötvénye **14-én 0:00-kor** lépett hatályba. Az üvegházba vitte, bezárta, leállította a kazánt, hogy a hideg miatt a halál ideje ne legyen megállapítható → „éjfél után halt meg”.
7. **Hová lett az orchidea:** Borbély hajnalban, a nyitva hagyott kazánházi ajtón át ellopta, a bőröndje kettős fenekében van. Vörös hering: a lopás nem kapcsolódik a halálhoz.
8. **Lenke titka:** Ilona lánya; ez az örökség miatt indítéknak látszik, de alibije van (Hannával volt a műteremben 22–24 óra között).

**Ügytábla – 8 kérdés:** tettes · módszer · halál helye · halál ideje (sáv) · indíték · a tetthely rendezője · a rendezés oka · az orchidea sorsa.

## Kulcsbizonyítékok (mindegyikhez két út)

| Következtetés                 | 1. út                                                                                   | 2. út                                                                                                       |
| ----------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| nem az üvegházban halt meg    | hálóköntösén üvegházban nem létező virágpor (mimóza a hálószobai vázából)               | a hóban a kazánháztól húzott nyomok (1. nap délig – **elolvad**)                                            |
| a kazánt kézzel állították le | a szelep állása + Marosi vallomása, hogy este ő maga feltöltötte                        | a kazánnapló 1:10-es bejegyzése Gáspár kézírásával                                                          |
| digitalis                     | a cseppes üveg címkéje (Fekete kézírása, régi dátum)                                    | a gyűszűvirág-ágyás friss vágásai az üvegházban × Fekete bekötött ujja                                      |
| Fekete indítéka               | Ilona levele (Hanna: 2. nap 21:00-kor **elégeti**, ha nem állítod meg / nem győzöd meg) | a könyvtárban Halmi Kornél boncolási jegyzetének másolata + Lenke festményének hátoldalán Ilona feljegyzése |
| Gáspár időzítése              | a kötvény a dolgozószobában (hatálybalépés 0:00)                                        | Gáspár hazugsága („egész éjjel aludtam”) × a kazánnapló                                                     |
| Borbély és az orchidea        | a bőrönd kettős feneke (csak szembesítés után engedi megnézni)                          | tőzeg a cipőjén × a kazánházi ajtó                                                                          |

## Időkeret

3 nap, napi 08:00–22:00. Egy kérdés-téma 10–20 perc, átkutatás 15–40 perc, rossz szembesítés +20 perc és bizalom −1. A teljes 8/8 megoldás legrövidebb útja kb. 2,2 napnyi idő – a tartalék kicsi, kísérletezni alig lehet.

**Romló bizonyítékok:** hónyomok (1. nap 12:00), Hanna elégeti a levelet (2. nap 21:00), Borbély 3. nap 14:00-kor megpróbál lejutni a faluba a bőrönddel (feltartóztatható, ha addigra van ellene bizonyíték).

## Befejezések (verdiktek)

| Pont                 | Befejezés                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------- |
| 8/8                  | **Az igazság:** Fekete beismer; Gáspár csalását is feltárod; Borbély visszaadja az orchideát. |
| 6–7                  | **Félig tiszta ügy:** a tettes jó, de valaki megússza (Gáspár vagy Borbély).                  |
| 4–5                  | **Gyanú árnyéka:** a tettes jó, a bizonyítás gyenge – Fekete felmentése valószínű.            |
| rossz tettes: Gáspár | **A kényelmes bűnös:** a férjet vádolod – a valódi gyilkos szabadon marad.                    |
| rossz tettes: más    | **Vakvágány:** ártatlant vádolsz; az epilógus megmutatja, mi történt valójában.               |

## Szerkezet (fejezetek)

1. `bevezeto` (story): érkezés, a vacsora előző este (minden szereplő bemutatása, apró nyomok – ki mit ivott, ki hová ment).
2. `tetthely` (exploration): üvegház, kazánház, hálószoba, könyvtár, dolgozószoba, műterem, vendégszobák.
3. `nap1`, `nap2`, `nap3` (deduction): kihallgatások, szembesítések, összevetések; a helyszínek visszalátogathatók.
4. `ejszaka1`, `ejszaka2` (story közjáték): egy-egy esemény (lépések a folyosón; Hanna a kandallónál).
5. `vademeles` (deduction ügytábla) → `epilogus` (story, verdikttől függő).
