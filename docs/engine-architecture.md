# Motorarchitektúra specifikáció (E0.1)

Forrás: [PLAN_ENGINE.md](../PLAN_ENGINE.md) 0–4. pont és a jelenlegi kód (`src/engine/`, 93acd09). A kódhivatkozások a mai állapotra vonatkoznak. Ez a dokumentum **specifikáció, nem implementáció**: a döntéseit az E0.5 jóváhagyás után vezetjük át a kódba.

Jelölések: **[D]** = ebben a dokumentumban hozott tervezői döntés, a projektgazda módosíthatja. **[Nyitott]** = a projektgazdának kell döntenie, addig a megadott alapértelmezéssel dolgozunk.

## 1. Célok és nem-célok

**Célok**

1. Egy könyv több **fejezetből** áll, minden fejezetnek saját motorja van (`story`, `exploration`). A játékos állapota (tárgyak, flagek, számlálók, nyomok, hős) átível a fejezeteken.
2. A motorréteg **tiszta és determinisztikus** marad: azonos tartalom, azonos mentés, azonos seed és azonos akciósor mindig azonos eredményt ad.
3. A négy meglévő könyv **egyetlen sorában sem változik**, és a meglévő mentések tovább működnek.
4. Új motor hozzáadása ne igényeljen a magban változtatást (bővíthetőség a [IDEAS.md](../IDEAS.md) további típusaihoz), de a további motorokat most **nem** tervezzük meg.

**Nem-célok**

- Letöltött csomagból kód futtatása. A tartalom tisztán adat.
- A Stúdió-szerkesztő bővítése (lásd PLAN_ENGINE.md 8. pont).
- Többjátékos mód, szerveroldali mentés.

## 2. Rétegek

```
┌───────────────────────────────────────────────┐
│ UI-héj (React): HUD, karakterlap, tárgylista, │
│ napló, óra, mentés, befejezés                 │
│   ├─ StoryView          (story fejezet)       │
│   └─ ExplorationView    (exploration fejezet) │
├───────────────────────────────────────────────┤
│ Könyvszintű gazda  engine/book.ts             │
│ fejezetváltás · halál · óra-határidők ·       │
│ befejezés · útvonal · idővonal                │
├───────────────────────────────────────────────┤
│ Fejezetmotorok  engine/story/, engine/explore/│
│ (ChapterEngine interfész)                     │
├───────────────────────────────────────────────┤
│ Közös mag  engine/core/                       │
│ RNG · feltételek · hatások · próbák ·         │
│ tárgyak · flagek · számlálók · nyomok · óra   │
└───────────────────────────────────────────────┘
```

Szabály: a lefelé mutató függőség az egyetlen megengedett. A mag nem ismeri a fejezetmotorokat, a motorok nem ismerik egymást, és semmi az `engine/` alatt nem importál Reactet, böngészői API-t vagy `localStorage`-t. Ezt egy lint-szabály (`no-restricted-imports`) kényszeríti ki az E1-ben.

## 3. Közös mag

### 3.1 Elemek

| Elem                                   | Mai hely                       | Változás                                                                                                                    |
| -------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| RNG (mulberry32, `createRng`)          | `rng.ts`                       | Változatlan, csak átköltözik a `core/`-ba. **A kimenetnek bitre azonosnak kell maradnia** (arany teszt, E1.1).              |
| Tárgyak (`items: Id[]`, `Item`)        | `schema.ts`, `effects.ts`      | Változatlan.                                                                                                                |
| Flagek (`flags: Record<Id, boolean>`)  | `schema.ts`                    | Változatlan. Új: `scope` jelölő a [3.4](#34-hatókör-scope) szerint.                                                         |
| **Számlálók** (`counters`)             | –                              | Új. `Record<Id, number>`, egész, alsó határ 0 [D], felső határ opcionális a deklarációban.                                  |
| **Nyomok** (`clues`)                   | a story node `evidence` mezője | Új, általánosított. A játékos által megszerzett nyomok azonosítói (`Id[]`), a tartalmuk a könyv `clues.json` fájljában van. |
| Óra (`clock`)                          | –                              | Új, opcionális modul, lásd [3.3](#33-óra-modul).                                                                            |
| Feltételek                             | `conditions.ts`                | Bővül: lásd [3.2](#32-feltételek-és-hatások).                                                                               |
| Hatások                                | `effects.ts`                   | Bővül: lásd [3.2](#32-feltételek-és-hatások).                                                                               |
| Próbák (2d6, kártya, Szerencse-fogyás) | `checks.ts`                    | **Karakter modul** része lesz, lásd [3.5](#35-karakter-modul).                                                              |

### 3.2 Feltételek és hatások

A mai `Condition` és `Effect` típusok szerződése megmarad (azonos `type` értékek, azonos viselkedés). Az új tagok kizárólag hozzáadódnak, így a meglévő JSON érvényes marad.

Új feltételek:

| `type`           | Mezők                       | Jelentés                                                            |
| ---------------- | --------------------------- | ------------------------------------------------------------------- |
| `counterAtLeast` | `counter: Id`, `value: int` | `counters[counter] >= value`                                        |
| `counterBelow`   | `counter: Id`, `value: int` | `counters[counter] < value`                                         |
| `hasClue`        | `clueId: Id`                | A nyom megszerzett.                                                 |
| `clockBefore`    | `time: ClockTime`           | Az óra aktuális értéke szigorúan kisebb. Óra modul kell hozzá.      |
| `chapterVisited` | `chapterId: Id`             | A fejezetet a játékos már legalább egyszer elhagyta vagy befejezte. |

Új hatások:

| `type`          | Mezők                           | Jelentés                                                                          |
| --------------- | ------------------------------- | --------------------------------------------------------------------------------- |
| `changeCounter` | `counter: Id`, `delta: int ≠ 0` | Hozzáad, majd a deklarált tartományra vágja.                                      |
| `setCounter`    | `counter: Id`, `value: int`     | Beállít, majd a deklarált tartományra vágja.                                      |
| `addClue`       | `clueId: Id`                    | Idempotens, mint az `addItem`.                                                    |
| `advanceClock`  | `minutes: int > 0`              | Előreléptet. A határidők kiértékelése a **gazdánál** történik (lásd 5. pont).     |
| `goToChapter`   | `chapterId: Id`, `entry?: Id`   | Fejezetváltást kér. Nem módosítja közvetlenül az állapotot, a gazda hajtja végre. |

Szabály: a hatások **sorrendben** futnak, és a `goToChapter` mindig az utolsó végrehajtandó hatás kell legyen egy hatáslistában (validátor-hiba, ha nem az), mert utána már nem a mostani fejezet a világ.

A `GameState`-et a mai `evaluateCondition(condition, state)` és `applyEffect(state, effect)` közvetlenül kapja. A v2-ben ezek a **`CoreState`**-et kapják (lásd [save-format-v2.md](save-format-v2.md)), a feltételekhez szükséges fejezet-információt pedig egy szűk `EvalContext` adja:

```ts
interface EvalContext {
  core: CoreState;
  visitedChapters: ReadonlySet<Id>;
  clock?: ClockTime;
}
```

### 3.3 Óra modul

- Deklaráció a manifestben: `clock: { start: ClockTime, display: 'hhmm' | 'minutes' | 'turns', deadlines: Deadline[] }`.
- Az óra állapota egyetlen nemnegatív egész (**abszolút percek**, a játék elején `start`) a `CoreState.clock`-ban; a határidők `at` értéke ugyanebben az egységben van. A megjelenítési forma csak kiírás, nem befolyásolja a számítást.
- `Deadline { id, at: ClockTime, effects: Effect[], exit?: goToChapter | ending, once: true }`: amikor az óra eléri vagy átlépi az `at` értéket, a gazda **pontosan egyszer** lefuttatja a hatásokat. A `goToChapter` és a befejezés-kiváltás itt is megengedett.
- Határidő-kiértékelés sorrendje [D]: az akció hatásai → óra előreléptetése → határidők (növekvő `at` szerint, azonos `at` esetén a deklaráció sorrendjében) → halál-ellenőrzés. Ez a sorrend teszi determinisztikussá, ha egyetlen akció több határidőt is átlép.
- Akcióköltség: a story választás és az exploration interakció opcionális `cost: { minutes }` mezőt kap. Alapértelmezés 0. [D] **A mozgás helyszínek között ne kerüljön automatikusan időbe**, csak ha a kijárat `cost`-ot ad meg.
- Ha a manifestben nincs `clock`, az `advanceClock`, a `clockBefore` és a `cost` validátor-hiba.

### 3.4 Hatókör (`scope`)

A flagek és számlálók deklarációja (lásd 4.2) kap egy `scope` mezőt:

- `run` (alapértelmezés): a játék újraindításakor törlődik. Ez a mai viselkedés.
- `persistent`: **fenntartott érték**, jelenleg a motor nem támogatja, a validátor elutasítja.

A mező most csak azért kerül be, hogy az időhurkos típus ismerethordozó elemei később ne igényeljenek formátumváltást. Az E2-ben csak a séma kapja meg, viselkedés nincs mögötte.

### 3.5 Karakter modul

Az alábbiak együtt alkotják, és **opcionálisak**: hős, tulajdonságok (`stats`, benne `eletero`), `maxHp`, Szerencse, képességkártya (`cardUsed`), 2d6-próba, nehézségi módosító, halál-befejezés.

- A manifestben `characterMode: "none"` kikapcsolja. Ilyenkor a `heroes.json` nem kötelező, a `CoreState`-ben nincs `hero`, `stats`, `maxHp`, `cardUsed`, a `statAtLeast`, `hero` feltétel és a `changeStat` hatás, valamint a `check` típusú választás validátor-hiba.
- A mai három érték (`preset`, `custom`, `both`) a hős _kiválasztásának módját_ adja, és nem változik. A `none` a negyedik érték.
- A `deathEndingId` csak akkor kötelező, ha van karakter modul **és** az életerő nullára eshet. Fejezetszinten nincs külön halál-befejezés: a halál könyvszintű esemény, a gazda a könyv egyetlen `deathEndingId`-jére irányít.
- **Próbamódosító hatóköre.** A mai `Modifier.nodeId` a `state.nodeId`-hoz kötött érvényességet jelent (`computeModifier`, `checks.ts`). Ez a fogalom exploration fejezetben értelmetlen. [D] A mező megmarad a régi neve alatt, és a story fejezetben ugyanúgy működik. Új, opcionális `at` mező jön mellé: `{ chapterId?: Id, locationId?: Id, nodeId?: Id }`. Ha a `nodeId` és az `at` is megvan, validátor-hiba. A `computeModifier` a futási környezetből kapja meg a „hol vagyunk” információt (`Place`), nem a `GameState.nodeId`-ból.

## 4. Könyv és fejezetek

### 4.1 Fájlszerkezet

```
manifest.json            könyv metaadat, motorok listája, modulok (clock, characterMode)
chapters.json            fejezetek és kezdőfejezet                       (új, opcionális)
story/<chapterId>.json   Story Engine fejezet (a mai nodes.json formátum)
explore/<chapterId>.json Exploration Engine fejezet
heroes.json  items.json  clues.json  illustrations.json  translations.json
images/
```

### 4.2 `chapters.json`

```json
{
  "start": "bevezeto",
  "chapters": [
    {
      "id": "bevezeto",
      "engine": "story",
      "file": "story/bevezeto.json",
      "title": { "hu": "Bevezető" }
    },
    {
      "id": "szoba",
      "engine": "exploration",
      "file": "explore/szoba.json",
      "entry": "dolgozoszoba"
    },
    { "id": "vege", "engine": "story", "file": "story/vege.json" }
  ],
  "counters": [{ "id": "gyanu", "min": 0, "max": 10, "start": 0, "scope": "run" }],
  "flags": [{ "id": "ajto_nyitva", "scope": "run" }]
}
```

- Az `engine` értéke a nyilvántartott motor azonosítója. Ismeretlen motor **betöltési hiba**, nem csendes kihagyás.
- A `counters` és `flags` deklaráció **opcionális a flagekre**, hogy a mai könyvek (amelyek deklaráció nélkül használnak flageket) érvényesek maradjanak. Számlálót csak deklarálva lehet használni, mert a tartomány és a kezdőérték nélkül a viselkedés nem határozható meg.
- A fejezetfájl formátumát a saját motorjának sémája adja.

### 4.3 A mai könyvek betöltése

Ha nincs `chapters.json`, a betöltő ezt képezi le (a lemezen lévő fájlok nem változnak):

```
chapters = [ { id: "main", engine: "story", file: "nodes.json" } ], start = "main"
```

A `Story.startNodeId` a fejezet belépési pontja marad. A `Story.deathEndingId` könyvszintű `deathEndingId` lesz. Ez a **normalizálás a betöltő feladata (`platform/adventure.ts`)**, a motorok és a gazda már csak a normalizált alakot látják, így belül egyféle modell létezik.

### 4.4 Fejezetváltás

- A story választás vagy kimenet `target` mezője kaphat fejezetre mutató értéket: `"chapter:szoba"` vagy `"chapter:szoba#dolgozoszoba"` (belépési pont). A `chapter:` előtag miatt nem ütközhet csomópont-azonosítóval, mert az azonosító regexe (`^[a-z][a-z0-9_]*$`) nem engedi a kettőspontot.
- Exploration fejezetben a kijárat, az interakció vagy a határidő hatása lehet `goToChapter`.
- A váltás a **gazdánál** történik, lépésenként ebben a sorrendben:
  1. a kilépő fejezet állapota bekerül a `chapterStates`-be (megőrzés),
  2. `visitedChapters` bővül,
  3. a belépő fejezet állapota vagy a mentett állapota betöltődik (`enter`, lásd 5. pont),
  4. az útvonal bővül.
- **Állapotmegőrzés [D]:** ha a játékos egy már járt fejezetbe visszatér, a fejezet a **mentett állapotából** folytatódik, a megadott belépési pontot csak a helyszínváltásra használjuk (exploration: a játékos az `entry` helyszínre kerül, az objektumállapotok megmaradnak). Story fejezetnél a visszatérés a megadott csomópontra (vagy a fejezet kezdőcsomópontjára) ugrik, a korábbi állapot nem számít.
- Fejezetváltás közben **nem** nyúlunk a közös magba (tárgyak, flagek, számlálók, nyomok, óra), kivéve a váltást kiváltó hatás saját hatásait.
- Ciklus: A→B→A váltás megengedett. Végtelen, akció nélküli váltási láncot (például egy `entry`, amely azonnal visszavált) a gazda **16 egymás utáni, játékosi akció nélküli váltás után hibával megszakít**. A validátor a statikusan kimutatható akciómentes ciklust is jelzi.

## 5. Motor-interfész

```ts
type Id = string;

interface StepResult<State> {
  core: CoreState; // a hatások utáni közös állapot
  state: State; // a fejezet új állapota
  rng: RngState;
  events: EngineEvent[]; // megjelenítéshez és naplóhoz (lásd 5.2)
  exit?: ChapterExit; // fejezetváltás, befejezés vagy halál kérése
}

type ChapterExit =
  { kind: 'goToChapter'; chapterId: Id; entry?: Id } | { kind: 'ending'; endingId: Id };

interface ChapterEngine<Def, State, Action> {
  readonly id: string; // 'story' | 'exploration'
  readonly version: number; // a motor szerződésének verziója, lásd 7. pont

  /** Nyers JSON → típusos definíció (zod). Hibát dob érvénytelen tartalomra. */
  parseDefinition(raw: unknown): Def;
  /** Mentett fejezetállapot érvényesítése (a mentés `chapters[...].state` mezője). Hibát dob, ha érvénytelen. */
  parseState(raw: unknown, savedVersion: number): State;
  /** Hivatkozás-ellenőrzés a könyv többi részével szemben. */
  validate(def: Def, book: BookContext): ContentError[];

  /** Belépés a fejezetbe. `saved` megléte esetén a mentett állapot folytatódik. */
  enter(def: Def, ctx: EnterContext, saved?: State): { state: State; core: CoreState };
  /** A jelenleg elérhető akciók. Tiszta, nem használ RNG-t. */
  getActions(def: Def, core: CoreState, state: State, view: BookView): Action[];
  /** Egy akció végrehajtása. Tiszta, a bemenetet nem módosítja. */
  applyAction(
    def: Def,
    core: CoreState,
    state: State,
    action: Action,
    rng: RngState,
    view: BookView,
  ): StepResult<State>;

  /** Mentés-metaadat és napló: cím és opcionális helyszín. */
  describe(def: Def, state: State): { title: string; place?: string };
}
```

### 5.1 Szabályok a motorokra

1. **Tisztaság.** Minden függvény tiszta. Az `applyAction` a bemeneti `core`-t és `state`-et nem módosíthatja. Tesztelés: a bemenet mély befagyasztva (`Object.freeze` rekurzívan) adjuk át.
2. **Determinizmus.** Véletlen **csak** a kapott `rng`-ből jöhet. `Date`, `Math.random`, `crypto.getRandomValues` tiltott az `engine/` alatt (lint-szabály).
3. **Szerializálhatóság.** A `State` JSON-ban visszaadható legyen (nincs `Map`, `Set`, függvény, `undefined` érték tömbben, ciklikus hivatkozás). Teszt: `JSON.parse(JSON.stringify(state))` mély egyenlő.
4. **Egy `applyAction` = egy játékosi döntés.** Egy hívás nem léphet át több játékosi döntésen. A fejezetváltás kérése `exit`-ben jön vissza, a belépést a gazda hívja.
5. **A motor nem ismeri a UI-t.** A megjelenítéshez szükséges adat az `Action`-ben és az `events`-ben van.

### 5.2 Események

```ts
type EngineEvent =
  | { type: 'check'; result: CheckResult } // a 2d6-próba teljes eredménye (megjelenítéshez)
  | { type: 'itemGained' | 'itemLost'; itemId: Id }
  | { type: 'clueGained'; clueId: Id }
  | { type: 'counterChanged'; counter: Id; from: number; to: number }
  | { type: 'clock'; from: ClockTime; to: ClockTime }
  | { type: 'deadline'; id: Id }
  | { type: 'unlocked'; target: string } // pl. exploration: kijárat, objektum
  | { type: 'puzzleAttempt'; puzzleId: Id; correct: boolean; attemptsLeft?: number };
```

Az események a mentésben **nem** szerepelnek, csak a UI fogyasztja őket. A mai `lastCheck` (`UiState`) ennek a `check` eseménynek az utódja.

### 5.3 Akciók

Az `Action` motoronként eltérő, de mind JSON-szerializálható és `type` mezős:

- Story: `{ type: 'choose', choiceId, useCard? }`, `{ type: 'useHealCard' }`, `{ type: 'rerollWithCard', index }`. Ezek a mai `CHOOSE`, `USE_HEAL_CARD`, `REROLL_WITH_CARD` UI-akciók motoros megfelelői.
- Exploration: lásd [exploration-spec.md](exploration-spec.md).

### 5.4 A könyvszintű gazda

```ts
interface BookHost {
  start(book: Book, heroId?: Id, seed: number | string): HostState;
  actions(book: Book, host: HostState): HostActions; // a UI ezt rajzolja ki
  dispatch(
    book: Book,
    host: HostState,
    action: HostAction,
  ): { host: HostState; events: EngineEvent[] };
}
```

A `HostAction` = a fejezetmotor akciója, becsomagolva a fejezet azonosítójával (`{ chapterId, action }`). A gazda ellenőrzi, hogy a `chapterId` az aktuális fejezet-e (elavult UI-ból érkező akciót elutasít, nem alkalmaz).

A gazda feladatai, **egy dispatch-en belül, ebben a sorrendben**:

1. akció átadása a fejezetmotornak (`applyAction`),
2. óra: előreléptetés és határidők (3.3), a határidők hatásai szintén a mag hatásai,
3. halál-ellenőrzés: ha van karakter modul és `eletero ≤ 0`, a gazda a `deathEndingId`-ra irányít. **A halál mindig felülír minden mást**, beleértve a fejezetváltási kérést, mint ahogy a mai `applyChoice` is (F3.7),
4. `exit` feldolgozása: fejezetváltás (4.4) vagy befejezés,
5. útvonal és idővonal rögzítése (lásd [save-format-v2.md](save-format-v2.md)),
6. `endingId` beállítása. Befejezés után minden további `dispatch` hibát dob (mai viselkedés: „A játék már befejeződött.”).

### 5.5 Motor-nyilvántartás

`engine/registry.ts`: `registerEngine(engine)` és `getEngine(id)`. Két motor van: `story` és `exploration`. A nyilvántartás **statikus** (importokból áll össze), nincs dinamikus betöltés. Ismeretlen azonosítóra a `getEngine` dob, a betöltő pedig ezt a könyv telepítésekor, nem játék közben fogja el (lásd [PLAN_ENGINE.md](../PLAN_ENGINE.md) E8.2).

## 6. Validálás

Három szint, mind a `npm run validate:adventure`-ben:

1. **Séma** (zod): fájlonként, a saját motor sémájával.
2. **Hivatkozások**: motoronként (`validate`) és fejezetek között (minden `goToChapter`, `chapter:` cél létezik, a `start` létezik, a tárgy, nyom, számláló és flag hivatkozások feloldhatók, a `hu` szöveg minden megjelenített mezőben megvan).
3. **Elérhetőség és megoldhatóság**: a mai gráfvalidátor a story fejezetekre; az explorationre az állapottér-kereső megoldó (E5). Fejezetek közötti elérhetőség: minden fejezet elérhető a `start`-ból, kivéve a kifejezetten `optional: true` jelöltet.

A validátor hibaüzenetei maradnak magyarok, az azonosítóval együtt, a mai `ContentError` formátumban (`path`, `message`).

## 7. Verziózás

| Verzió                  | Hol van                    | Mit jelent                                                                                                                                                                                                                                                          |
| ----------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bookEngineVersion`     | `bookRelease.ts`           | Az **alkalmazás** által ismert motorkészlet. Mai: 1. A terv szerint 2 lesz, amikor az exploration megjelenik.                                                                                                                                                       |
| `minEngineVersion`      | katalógus, a kiadás mezője | A könyv legkisebb szükséges motorkészlete. A `newestCompatibleBook()` ezzel szűr, és már mai állapotban is elrejti az újabb kiadást.                                                                                                                                |
| `ChapterEngine.version` | a motor                    | A motor tartalmi szerződésének verziója. Egy könyvfejezet csak a nála nem újabb motorverzióval töltődik be.                                                                                                                                                         |
| `SAVE_FORMAT_VERSION`   | `serialization.ts`         | A mentés alakja. Mai: 1, a terv szerint 2. Lásd [save-format-v2.md](save-format-v2.md).                                                                                                                                                                             |
| `manifest.version`      | `adventure.ts`             | A manifest alakja. Mai: `literal(1)`. [D] **Marad 1**, mert az új mezők (`engines`, `clock`, `characterMode: "none"`) mind opcionálisak vagy új értékek. Azt, hogy a könyv melyik motorokat igényli, a `minEngineVersion` és a fejezetek `engine` mezője fejezi ki. |

[D] Az `engines` lista a manifestben **nem kötelező**, a fejezetekből levezethető. Egyetlen oka lenne: az importnál az alkalmazás még a fejezetfájlok olvasása előtt érthető hibát adhasson. Ezt a ZIP-import úgyis a `chapters.json` olvasásával oldja meg, ezért az `engines` mezőt **nem vezetjük be**, és az E2.1-ből kikerül.

## 8. Teljesítmény és méret

- A mai legnagyobb könyv 206 csomópontot tartalmaz. A mag nem tesz a futási költségre számottevőt hozzá.
- **A `getNode` keresés lineáris** (`content.story.nodes.find`). Az E1-ben a story motor betöltéskor `Map<Id, Node>` indexet épít. Ez viselkedésváltozás nélküli optimalizálás, de az exploration motorral közös mintát ad (az `enter` építi az indexet).
- A nyomok és számlálók szerepe miatt a mentés mérete kis mértékben nő. A mai `timeline` legfeljebb 250 elemű. Lásd a [mentésformátum](save-format-v2.md) méretbecslését.

## 9. Tesztstratégia (az E1–E3 kapuja)

1. **Arany teszt (E1.1).** A négy könyvre, rögzített seedekkel és mohó/véletlen botokkal lefuttatott végigjátszások (útvonal, befejezés, próbák eredménye, a végső állapot) pillanatképe. A refaktor akkor jó, ha a pillanatkép **bitre azonos**. Ezt az E1 _előtt_ kell elkészíteni és a mai kódon rögzíteni.
2. **Motor-szerződés teszt.** Minden `ChapterEngine`-t ugyanaz a tesztcsomag fut át: tisztaság (befagyasztott bemenet), szerializálhatóság, determinizmus (kétszer futtatva azonos), `getActions` ↔ `applyAction` egyezés (minden felajánlott akció alkalmazható, egy fel nem ajánlott hibát dob).
3. **Gazda teszt.** Fejezetváltás, állapotmegőrzés visszatéréskor, a halál elsőbbsége, óra-határidők sorrendje, akciómentes váltási lánc megszakítása, a befejezés utáni dispatch hibája.
4. **Kompatibilitási teszt.** A négy könyv a normalizált (egyfejezetes) alakban ugyanazt adja, mint a mai betöltő.

## 10. Nyitott kérdések erre a dokumentumra

1. **[Nyitott]** A `goToChapter` kerüljön-e `Effect`-be, vagy csak a `target` mezőben engedjük? Az előbbi az explorationnek kell (kijárat hatása), ezért a spec a `Effect`-be teszi, és a story `target: "chapter:…"` ennek szintaktikus rövidítése.
2. **[Nyitott]** Az óra egysége: percek. Ha a túlélő típus _napokat_ igényel, a `display: 'turns'` elég, vagy kell külön „nap” fogalom? Egyelőre a percek és a `display` elég.
3. **[Nyitott]** A `persistent` hatókör most csak fenntartott. Elég így, vagy tegyük ki a sémából is, amíg nincs mögötte viselkedés? A spec a kitettség mellett érvel (olcsó, és később nem kell sémaváltás).
