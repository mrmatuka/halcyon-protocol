# Kalandpolc – Két új játéktípus: Nyomozás és Időhurok – Fejlesztési terv

Indítva: 2026-12-04, a projektgazda kérésére („két új játéktípus, mindkettő nagyon nehéz és hosszú; a történetet te találd ki”).
Előzmény: [PLAN_ENGINE.md](PLAN_ENGINE.md) (többmotoros alap, kész), [IDEAS.md](IDEAS.md) 2. pont (Nyomozós játék, Időhurkos kaland).

> A két történet teljes megoldása külön, spoileres dokumentumban van:
> [docs/story-design-uveghaz.md](docs/story-design-uveghaz.md) és [docs/story-design-feketeviz.md](docs/story-design-feketeviz.md).
> Ez a fájl csak a mechanikát, a szerkezetet és a lépéseket írja le.

## 0. Döntések egy táblázatban

| Kérdés           | Döntés                                                                                                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A két típus      | **Nyomozás** (új `deduction` fejezetmotor) és **Időhurok** (új `town` fejezetmotor + könyvszintű `loop` modul). Mindkettő a meglévő gazdára, órára, nyomokra és fejezetekre épül, és a meglévő story/exploration fejezetekkel kombinálható. |
| Miért ez a kettő | Ezek adnak valódi, gondolkodást igénylő nehézséget (következtetés, tervezés több hurkon át), nem csak hosszabb szöveget. Közös modult is kapnak (párbeszéd), így a második olcsóbb.                                                         |
| Könyvek          | 1. **Az üvegház** (nyomozás, 1937, Svábhegy). 2. **Feketevíz** (időhurok, 1911, kitalált bányászváros egy gát alatt).                                                                                                                       |
| Célhossz         | Üvegház: 5–8 óra első végigjátszás. Feketevíz: 8–12 óra, kb. 15–25 hurok.                                                                                                                                                                   |
| Nehézség         | Alapból **nincs ingyen súgó**, a teljes megoldáshoz minden kérdésre jó válasz kell. Fokozatos, pontlevonással járó Segítség-szint kapcsolható (a nehézség választható, de az alap a „nehéz”).                                               |
| Sorrend          | Előbb a Nyomozás (kisebb motor, rajta készül a közös párbeszédmodul), utána az Időhurok.                                                                                                                                                    |
| Kiadás           | Új motorok → `bookEngineVersion = 3`, ezek a könyvek `minEngineVersion: 3`. A régi appok nem látják őket; a meglévő könyvek és mentések változatlanok.                                                                                      |
| Képek            | A szöveg és a mechanika nem vár a képekre: helyőrzőkkel fejlesztünk, a képek külön lépés (ld. 9. nyitott kérdés).                                                                                                                           |

## 1. Mitől lesz „nagyon nehéz” – és mégis igazságos

A nehézség forrása a gondolkodás, nem a véletlen és nem az elrejtett gomb.

1. **Szűkös idő:** minden művelet időbe kerül; egy végigjátszásban nem lehet mindent megnézni. Tervezni kell, mire költöd a napot / a hurkot.
2. **Romló bizonyítékok:** a hó elolvad, a levél elég, a tanú elutazik – amit nem szerzel meg időben, az elvész (de mindig van egy későbbi, nehezebb út ugyanahhoz a következtetéshez).
3. **Többrétegű megoldás:** nem elég a tettes neve; a módszer, az indíték, a segítők és a vörös heringek is kérdések.
4. **Ellentmondások:** a hazugságot csak a megfelelő bizonyíték megfelelő állításhoz rendelésével lehet feltörni. Rossz próbálkozás időbe és bizalomba kerül.
5. **Tudás, nem tárgy (Időhurok):** a hurkok között csak az marad meg, amit megtudtál; a végső hurokban egy pontos, időzített tervet kell végrehajtani.
6. **Igazságosság-garancia:** minden kötelező következtetéshez legalább **két független bizonyítékút** létezik; a validátor ezt gépileg ellenőrzi (4. pont). Nincs „pixelvadászat”: a „Mit látok itt?” lista és a jegyzetfüzet mindig teljes.

## 2. Közös alap (mindkét típus)

### 2.1 Párbeszéd modul (`src/engine/core/dialogue.ts`)

Személyek, témák és állítások. Tisztán adat + feltételek, motorfüggetlen; a `deduction` és a `town` motor is ezt használja.

```
person: { id, name, portrait?, topics[] }
topic:  { id, label, visible?: Condition, cost?: {minutes}, statements[] }
statement: { id, text, visible?: Condition, effects?: Effect[], lie?: true }
contradiction: { statement, evidence, reveals: statementId, effects?, trust?: -n }
```

- A `lie` jelölő **nem** kerül a játékos elé; csak a validátor és a megoldó használja.
- Rossz szembesítés: idő + bizalomvesztés (`counter: trust_<person>`). Nulla bizalomnál a személy egy ideig nem beszél.

### 2.2 Hatókör (scope) életre keltése

A `PLAN_ENGINE.md` horgát most valósítjuk meg: a flag, számláló és nyom kap `scope: run | knowledge` jelölőt (a `declarations.ts` már ismeri). A `knowledge` elemeket a hurok-újraindítás megtartja. A nyomozásban nincs szerepe, de a közös mag része.

### 2.3 Rejtett válaszok

A puzzle-hash elvét általánosítjuk: a Nyomozás táblájának helyes válaszai és az Időhurok kódjai is sózott hash-ként kerülnek a csomagba, hogy a JSON-ból ne legyen kiolvasható a megoldás. A szerzői `answers.json` (megoldókulcs) soha nem kerül a csomagba (ez ma is így van).

## 3. Nyomozás – `deduction` motor

### 3.1 Tartalommodell

```
deduction/<fejezet>.json
 ├─ persons[]            gyanúsítottak és tanúk (párbeszéd modul)
 ├─ evidence[]           bizonyíték: cím, leírás, kép?, kategória (tárgy | irat | vallomás | megfigyelés)
 ├─ syntheses[]          két bizonyíték összevetése → új következtetés-bizonyíték (pl. „a kazán 1:10-kor állt le”)
 ├─ contradictions[]     állítás × bizonyíték → feltárt új állítás
 ├─ schedule[]           ki hol van melyik napszakban (kihallgatható-e)
 ├─ board.questions[]    ügytábla: kérdés + választási lehetőségek (személyek, módszerek, indítékok, idősávok)
 ├─ board.solution       sózott hash a helyes válaszkombinációkra (kérdésenként)
 └─ verdicts[]           pontsávok → befejezés (pl. 8/8, 6–7, 4–5, rossz tettes)
```

A helyszínek átkutatása **exploration fejezet** marad (ezt már tudja a rendszer), a talált tárgyakból a gazda bizonyítékot ad (`addClue` → `evidence`). Így egy nyomozós könyv: story bevezető → exploration tetthely → deduction napok → story epilógus.

### 3.2 Akciók

| Akció                       | Hatás                                                                    |
| --------------------------- | ------------------------------------------------------------------------ |
| `ask(person, topic)`        | állítások megjelennek; idő telik                                         |
| `confront(statement, evid)` | helyes: rejtett állítás + esetleg új bizonyíték; hibás: idő + bizalom −1 |
| `synthesize(evidA, evidB)`  | ha van ilyen összevetés: új következtetés; ha nincs: kis időveszteség    |
| `setAnswer(question, opt)`  | ingyenes, bármikor módosítható                                           |
| `accuse()`                  | lezárja az ügyet: pontozás → verdikt-befejezés                           |
| `goTo(chapter)`             | vissza a tetthelyre / másik helyszínre (ha az óra engedi)                |

### 3.3 Napok és idő

A meglévő óramodul: 3 nap, napi 08:00–22:00. A határidők (már létező `deadline` mechanika) rontják a bizonyítékokat és mozgatják a személyeket. 22:00-kor a nap véget ér (story közjáték), a harmadik nap végén kötelező a vádemelés.

### 3.4 UI – Jegyzetfüzet

Három fül a közös héjban: **Személyek** (témák, állítások, szembesítés: állítás kijelölése → bizonyíték kijelölése), **Bizonyítékok** (két kártya kijelölése = összevetés), **Ügytábla** (kérdések, legördülő válaszok, Vádemelés gomb megerősítéssel). Mobilon egy oszlop, fekvő telefonon/tableten két oszlop (az E6.7 mintája).

## 4. Időhurok – `town` motor + `loop` modul

### 4.1 `loop` modul (könyvszintű, a gazdában)

```
manifest.loop: { start: "chapter#entry", resetAt: "23:59", keep: "knowledge", maxLoops?: n }
```

- `resetAt`-kor (vagy halálkor, vagy `resetLoop` hatásra) a gazda **újraindítja a világot**: a mag a kezdőállapotra áll vissza, **kivéve** a `knowledge` hatókörű flageket/számlálókat/nyomokat; a `loopCount` nő.
- A mentés (v2) kap egy `book.loop: { count, knowledge }` mezőt (szabadon bővíthető a sémában, migráció nem kell, mert hiányzása = nincs hurok).
- Az idővonal (timeline) hurkonként indul újra; a hurkok listája a naplóban visszanézhető.
- `maxLoops` csak a „legjobb befejezés” feltétele (pl. 20 hurkon belül), nem kötelező korlát.

### 4.2 `town` motor (fejezet)

Az exploration modelljét bővíti (helyszínek, objektumok, feladványok – kódújrahasznosítás), plusz:

```
travel[]     helyszínpárok közötti út ideje percben (térképen látszik)
npcs[]       párbeszéd-személyek + menetrend: [{ from, to, at: location, activity }]
events[]     időzített világesemények: { at, where?, unless?: Condition, effects, text }
interventions  az események a játékos tettei alapján elmaradnak / megváltoznak
wait(minutes)  várakozás akció
```

A menetrend miatt minden NPC-t csak adott helyen és időben lehet elérni; a játékos tudása (`knowledge`) új témákat nyit („tudom, hogy 14:20-kor a gátházban leszel”).

### 4.3 UI

Városi térkép (az E6.5 minitérképe nagyobban): helyszínek, utazási idők, az aktuális idő és a **hurokszámláló**. Új napló fül: **Amit tudok** (knowledge-nyomok hurkokon át), **Menetrend** (az eddig megfigyelt NPC-mozgások – a játékos maga építi fel).

## 5. Validálás és megoldó (a nehéz könyvek gerince)

| Ellenőrzés                                    | Nyomozás                                                                                  | Időhurok                                                                             |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Szerkezeti (motorvalidátor)                   | hivatkozások, minden ellentmondás bizonyítéka megszerezhető, verdiktek lefedik a pontokat | menetrendek nem ütköznek, utazási gráf összefüggő, események hivatkozásai            |
| **Két független út** minden kötelező lépéshez | bizonyítékgráf: minden táblaválaszhoz ≥ 2 diszjunkt bizonyítékút                          | tudásgráf: minden kötelező tudáselemhez ≥ 2 út vagy egy biztos út                    |
| Időkeret                                      | a legrövidebb teljes megoldás belefér a 3 napba (tartalék ≥ 20%)                          | a végső hurok terve belefér 06:00–23:59-be, tartalékkal                              |
| Végigjátszás (arany)                          | `answers.json` lépéssorozat → 8/8 verdikt; + 3 rossz út → a várt rossz befejezések        | `answers.json` hurkonkénti terv → legjobb befejezés; + „gyors” és „lassú” utak       |
| Elakadás                                      | nincs olyan állapot, ahol a 3. nap vége előtt minden út bezárul                           | hurok-újraindítás mindig elérhető → csak a tudáslánc teljességét kell bizonyítani    |
| Megoldó                                       | a meglévő BFS a bizonyítékhalmaz-absztrakción (idő nélkül), külön időbudget-ellenőrzés    | hurkonkénti BFS a tudáshalmaz mint kulcs; a hurkon belüli keresés óra-absztrakcióval |

Új CLI-funkciók: `simulate-book --walkthrough`, `validate-adventure --fairness` (két út), és egy **nehézségi riport** (hány akció, mennyi elveszíthető bizonyíték, átlagos tartalék).

## 6. Mentés, kompatibilitás, kiadás

- v2 mentés bővül: `book.loop?` (Időhurok), a deduction motorállapot fejezetállapotként (meglévő szerkezet).
- `bookEngineVersion = 3`; a publikáló a `deduction`/`town` fejezetes könyvre `minEngineVersion: 3`-at ír. ZIP-import: ismeretlen motornál a már meglévő „frissítsd az alkalmazást” üzenet.
- Polc: típuscímkék („Nyomozás”, „Időhurok”), Súgó-témák HU+EN.
- Az arany tesztek (4 könyv × 81 futás) nem változhatnak; a belépő csomag < 130 KB gzip marad (az új motorok lusta betöltéssel).

## 7. Lépések

### N0 – Specifikáció

- [x] **N0.1** `docs/deduction-spec.md`: tartalommodell, akciók, pontozás, UI-vázlat.
- [x] **N0.2** `docs/timeloop-spec.md`: `loop` modul, `town` motor, mentésbővítés.
- [x] **N0.3** (a doksik a végleges eltérésekkel; a megoldókulcsok a könyvek `answers.json`/`walkthrough.json` fájljaiban) Történettervek véglegesítése (a két spoileres doksi) és a megoldáskulcsok vázlata.

### N1 – Közös mag

- [x] **N1.1** Párbeszéd modul (`src/engine/core/dialogue.ts`), tesztek.
- [x] **N1.2** `scope: knowledge` a deklarációkban + `resetKeepingKnowledge` (`src/engine/core/knowledge.ts`), tesztek.
- [x] **N1.3** Általános sózott válasz-hash (`src/engine/core/answers.ts`).

### N2 – `deduction` motor

- [x] **N2.1** Séma + `ChapterEngine` (ask, confront, synthesize, setAnswer, accuse, goTo, hint), tiszta és determinisztikus (`src/engine/deduction/`), JSON Schema.
- [x] **N2.2** (hivatkozások + szigorú „két út” ellenőrzés; az időbudget a végigjátszás-tesztben, N2.3/N4.5) Validátor + „két út” ellenőrzés + időbudget-ellenőrzés.
- [x] **N2.3** (`adventures/_proba-ugy`: story → tetthely → nyomozás → epilógus; megoldó + végigjátszás-teszt; a megoldó a táblát `board.<kérdés>` kulccsal az `answers.json`-ból tölti ki) Fejlesztői próbaügy (`adventures/_proba-ugy`): 3 személy, 8 bizonyíték, 3 kérdés, végigjátszás-teszt.

### N3 – Nyomozás UI

- [x] **N3.1** (`src/ui/deduction/DeductionNotebook.tsx`) Jegyzetfüzet (Személyek, Bizonyítékok, Ügytábla), szembesítés- és összevetés-folyamat.
- [x] **N3.2** (napváltás: óra-határidő → story közjáték → `#napN` belépés; verdikt-befejezés; Segítség megerősítéssel, időköltséggel) Napváltás-közjáték, verdikt-befejezés pontszámmal, Segítség-szintek.
- [x] **N3.3** (`tests/e2e/deduction.spec.ts`; Súgó: „Nyomozás” téma HU+EN; polccímke „Nyomozás”) e2e a próbaügyre; mobil / fekvő / tablet.

### N4 – „Az üvegház” (tartalom, fejezetenként külön PR)

- [x] **N4.1** (`adventures/_uveghaz`, generátor: `tools/content/uveghaz.py`; a villa 10 helyszíne, 31 objektum, számzár) Bevezető + tetthely (exploration: üvegház, kazánház, könyvtár, dolgozószoba).
- [x] **N4.2** 1. nap: hat személy, alaptémák, első ellentmondások.
- [x] **N4.3** (hónyomok délig, Hanna 2. nap 21:00-kor elégeti a levelet, Fekete az első éjjel eltünteti a vágásokat, Gáspár menetrendje) 2. nap: romló bizonyítékok, éjszakai esemény, második tetthely.
- [x] **N4.4** (Borbély a 3. nap 14:00-kor elmegy a bőrönddel, ha nem tartod fel; a 3. nap végén kötelező vádemelés; 6 befejezés) 3. nap: végső szembesítések, ügytábla (8 kérdés), 5 verdikt-befejezés + epilógus.
- [x] **N4.5** (`tests/unit/uveghaz.test.ts`: mindkét hős, a mindent tudó út a 2. nap délutánján végez; rossz utak; romló bizonyítékok; `validate-adventure` nehézségi riport) Megoldókulcs + arany végigjátszások + nehézségi riport; finomhangolás.

### N5 – `loop` modul

- [x] **N5.1** (a `loop` a `chapters.json`-ban; `resetLoop` határidő-kilépés; motor-hook `onLoopReset`) Gazda: újraindítás `resetAt`/halál/hatás esetén, tudásmegőrzés, `loopCount`.
- [x] **N5.2** Mentésbővítés (`game.loop.origin`; a hurokszámláló `knowledge` számláló), séma + tesztek; az idővonal hurkonként törlődik.

### N6 – `town` motor

- [x] **N6.1** (`src/engine/town/`: az exploration bővítése; események = óra-határidők `text`-tel; beavatkozás = flag + feltétel) Utazás, várakozás, NPC-menetrend, időzített események, beavatkozások.
- [x] **N6.2** Validátor (menetrend, gráf) + hurok-megoldó (tudáshalmaz-kulcs).
- [x] **N6.3** (`adventures/_proba-varos`, generátor: `tools/content/proba_varos.py`) Fejlesztői próbaváros (`adventures/_proba-varos`): 3 helyszín, 2 NPC, 3 hurkos megoldás.

### N7 – Időhurok UI

- [x] **N7.1** Várostérkép utazási időkkel, óra, hurokszámláló, hurok-újraindulás animáció/átvezetés.
- [x] **N7.2** Napló: Amit tudok, Menetrend (játékos-építette), korábbi hurkok.
- [x] **N7.3** (`tests/e2e/timeloop.spec.ts`; Súgó „Időhurok” téma HU+EN; polccímke; `bookEngineVersion = 4`) e2e a próbavárosra; mobil / fekvő / tablet.

### N8 – „Feketevíz” (tartalom, ívenként külön PR)

- [x] **N8.1** (`adventures/_feketeviz`, generátor: `tools/content/feketeviz.py`; 9 helyszín, 10 személy menetrenddel) Prológus, a város (8 helyszín), 10 NPC menetrenddel, az első hurok.
- [x] **N8.2** Ívek: a gátőr, a bányaigazgató, a három összeesküvő, a templomtorony órája, a postai távírda, a kolónia.
- [x] **N8.3** (a toronyóránál feltételes döntés; 7 befejezés, köztük a rejtett „Örök október”) A végső hurok és a 6 befejezés (köztük a „hurok megtörése a város megmentése nélkül” rossz vég).
- [x] **N8.4** (`walkthrough.json` + `tests/unit/feketeviz.test.ts`: a mindent tudó végső hurok 23:00 után végez; minden befejezés és csapda tesztelve) Megoldókulcs, arany végigjátszások (gyors / átlagos), nehézségi riport, finomhangolás.

### N9 – Kiadás

- [x] **N9.1** (`bookEngineVersion = 4`; a `deduction` könyv `minEngineVersion: 3`, a `town` könyv 4, a ZIP-import lejátssza; minden új motor saját verziót kap, így a katalógus a `minEngineVersion`-ből a típust is tudja – a `town` 4 lesz) `bookEngineVersion = 3`, publikáló és ZIP-import a két új motorral.
- [x] **N9.2** (a két könyv a kiadási polcon: `adventures/uveghaz`, `adventures/feketeviz`; generált tipografikus borító és helyszínképek – azóta kóddal rajzolt SVG-k, lásd PLAN_VISUAL.md; a `answers.json`/`walkthrough.json` a buildből és a csomagból is kizárva) Polc-címkék, Súgó (HU + EN), a fejlesztői próbakönyvek kizárása a kiadásból (a meglévő `_` szabály).
- [x] **N9.3** Teljes regresszió (arany, unit, e2e, bundle-limit), majd a két könyv kiadása.

## 8. Kockázatok

| Kockázat                                  | Kezelés                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| „Nehéz” átcsúszik „igazságtalanba”        | két-út szabály gépi ellenőrzése, Segítség-szintek, nehézségi riport                              |
| Állapottér-robbanás a megoldóban          | absztrakciók (bizonyítékhalmaz, tudáshalmaz), végigjátszás-alapú ellenőrzés, időkorlátos keresés |
| A tartalom mennyisége (két hosszú könyv)  | fejezetenkénti / ívenkénti PR-ok, mindegyik végigjátszás-teszttel                                |
| Bundle-limit                              | lusta motorbetöltés (ma is így van az exploration-nel)                                           |
| Mobilon túl sok információ (jegyzetfüzet) | fülek, kártyák, keresés a bizonyítékok közt; fekvő/tablet két oszlop                             |

## 9. Nyitott kérdések a projektgazdának

Állapot (2026-12-04): a terv minden lépése kész; mindkét könyv a polcon és a katalógusban. Az alábbiakra alapértékekkel mentünk tovább.

1. **Típusválasztás:** Nyomozás + Időhurok jó így? (Alternatíva az `IDEAS.md`-ből: Kazamatafelfedező vagy Túlélőjáték.)
2. **Képek:** a borítókhoz és illusztrációkhoz te adsz képeket, vagy egyelőre helyőrzőkkel menjenek ki? (Addig: generált tipografikus borítók és helyszínképek.)
3. **Nehézség:** maradhat-e az alapértelmezés „nehéz, súgó nélkül”, kapcsolható Segítséggel?
