# Mentésformátum v2 specifikáció (E0.3)

Forrás: [PLAN_ENGINE.md](../PLAN_ENGINE.md) E2 és a mai kód (`src/engine/serialization.ts`, `src/engine/schema.ts` `gameStateSchema`, `src/persistence/`, `src/platform/playerBackup.ts`, `src/platform/discoveries.ts`, `src/ui/gameReducer.ts`). **Specifikáció, nem implementáció.**

Jelölések: **[D]** = tervezői döntés, a projektgazda módosíthatja. **[Nyitott]** = a projektgazdának kell döntenie.

## 1. A mai állapot (v1)

- **Játékállapot** (`gameStateSchema`): lapos objektum: `heroId`, `customHero?`, `difficultyModifier?`, `nodeId`, `stats`, `maxHp`, `items`, `flags`, `cardUsed`, `endingId`, `route?: { nodeIds, partial }`, `runId?`, `timeline?` (legfeljebb 250 lépés; minden lépés `before` ellenőrzőponttal, `rng`-vel, `routeLength`-tel, `choiceId`-vel, `target`-tel, `outcome`-mal).
- **Szerializálás:** `{ version: 1, state, rng }` JSON-szöveg (`SAVE_FORMAT_VERSION = 1`).
- **Tárolás:** minden slotban egy boríték: `{ metadata: { savedAt, nodeTitle, heroName }, payload: <a fenti JSON-szöveg> }`, a kulcs `kalandjatek:adventure:<könyv>:[edition:<kiadás>:]<slot>`. Slotok: `autosave`, `slot1`–`slot3`.
- **Visszalépés (rewind):** a `timeline` egy bejegyzéséhez vissza lehet ugrani (`REWIND`, `forkRun`), ilyenkor a `before` ellenőrzőpont és az `rng` áll vissza, az idővonal a bejegyzésig csonkul.
- **Felfedezések:** külön tároló (`kalandjatek:discoveries:<könyv>`), legfeljebb 36 futás, mindegyikben `route: Id[]` és `ending`.
- **Backup:** `{ version: 1, profiles, adventures: { <könyv>: { saves: [...], runs: [...] } } }`. A mentés bejegyzései a `state`-et **objektumként** (nem szövegként) tartalmazzák, a `gameStateSchema` szerint.
- **Hibakezelés:** ismeretlen `version` → `UNSUPPORTED_VERSION`, érvénytelen JSON vagy szerkezet → `CORRUPTED`, megtelt tár → `QUOTA_EXCEEDED`. A slot-lista sérült slotot `corrupted` állapotban mutat, **nem töröl** semmit.

## 2. Döntések

| #   | Döntés                                                                                                                                                                                                                                                                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | **[D]** **Lusta migráció.** A v1 mentés a lemezen **változatlan marad**, amíg a slotot legközelebb nem írják. Olvasáskor memóriában alakul át v2-vé. Az első mentés v2-ben írja felül. Ez védi a játékost, ha visszalép egy régebbi alkalmazásverzióra, amíg nem mentett.                                  |
| S2  | **[D]** Az új formátum mindig v2, **minden könyvre** (a régi egyfejezetes könyvekre is). Nincs „kétféle író”.                                                                                                                                                                                              |
| S3  | **[D]** A v2 mentést a régi alkalmazás nem olvassa (a mai kód `UNSUPPORTED_VERSION`-nel elutasítja, és a slotot sérültnek jelzi, nem törli). **Nincs v2→v1 visszakonvertálás.** Ez a mai kód viselkedése, nem új kockázat, de kommunikálni kell (Súgó, kiadási jegyzet).                                   |
| S4  | **[D]** A backup formátum `version: 2`. Az új alkalmazás a v1 backupot is beolvassa (migrációval), a régi alkalmazás a v2 backupot a mai `z.literal(1)` miatt elutasítja, érthető hibával.                                                                                                                 |
| S5  | **[D]** A rewind csak **story** választásokra rögzít időpontot. Exploration akciók nem visszaléphetők (a feladvány-próbálkozás és a tárgyhasználat visszavonása elrontaná a játékélményt és a megoldhatósági garanciákat). A story választásra való visszalépés a **teljes** könyvállapotot visszaállítja. |
| S6  | **[D]** A tárolási kulcsok és a kiadás-/slotszerkezet **változatlan**.                                                                                                                                                                                                                                     |

## 3. Állapotburok (v2)

```ts
interface GameStateV2 {
  core: CoreState;
  book: BookState;
  runId?: string;
  timeline?: TimelineStep[]; // legfeljebb 250 lépés és 256 KB, lásd 7. pont
}

interface CoreState {
  // karakter modul (opcionális, csak ha characterMode != 'none')
  heroId?: Id;
  customHero?: Hero;
  difficultyModifier?: number; // egész, −4..4
  stats?: Stats; // tartalmaz: eletero
  maxHp?: number;
  cardUsed?: boolean;

  // mindig megvan
  items: Id[]; // egyedi
  flags: Record<Id, boolean>;
  counters: Record<Id, number>; // egész
  clues: Id[]; // egyedi, a megszerzés sorrendjében

  // óra modul (opcionális)
  clock?: number; // a manifest `start`-jától eltelt percek, egész ≥ 0
}

interface BookState {
  chapterId: Id; // az aktuális fejezet
  chapters: Record<Id, ChapterEnvelope>; // minden már érintett fejezet mentett állapota (az aktuálisé is)
  visited: Id[]; // elhagyott vagy befejezett fejezetek (a `chapterVisited` feltételhez)
  endingId: Id | null;
  route?: { segments: RouteSegment[]; partial: boolean };
}

interface ChapterEnvelope {
  engine: string; // 'story' | 'exploration'
  v: number; // a motor `version`-je, amikor az állapot készült
  state: unknown; // a motor sémája szerint, lásd 4. pont
}

interface RouteSegment {
  chapterId: Id;
  ids: Id[];
} // egymást követő belépések azonos fejezeten belül
```

- `core` mezői közül a karakter modul mezői **mind együtt vannak, vagy mind hiányoznak** (`characterMode: "none"` → egyik sincs). A séma ezt `refine`-nal ellenőrzi.
- A `chapters` az **egyetlen** hely, ahol fejezetállapot van. Az aktuális fejezet állapota is itt van (a `chapterId` kulccsal), nincs külön „aktív állapot” másolat.
- A `customHero` a hős portréjával együtt a mai szabály szerint max. 100 000 karakter. Ez nem változik.

### 3.1 Fejezetállapotok sémája (`state`)

- **Story:** `{ nodeId: Id }`. A `route` a `BookState`-ben van (az utolsó szegmens vége mutatja az utolsó csomópontot), így az állapot kicsi.
- **Exploration:** az [exploration-spec.md](exploration-spec.md) 3. pontja szerinti `ExplorationState`.

Az érvényesítés két lépcsős: a `gameStateSchema` v2 a `state`-et `unknown`-nak veszi, utána a gazda a fejezet motorjának **`parseState`** függvényével érvényesíti (lásd [engine-architecture.md](engine-architecture.md) 5. pont). Érvénytelen fejezetállapot esetén `CORRUPTED`.

### 3.2 Invariánsok (a séma és a gazda együtt ellenőrzi)

1. `book.chapters[book.chapterId]` létezik.
2. Minden `chapters` kulcs a könyv fejezetlistájában szerepel (ismeretlen fejezet egy másik kiadásból → lásd 8. pont).
3. `endingId !== null` esetén a mentés **véget ért játék**: a betöltés megengedett (a befejezés-képernyő miatt), az akció nem.
4. `visited` ⊇ azon fejezetek halmaza, amelyek a `route.segments`-ben nem az utolsó szegmensben szerepelnek.
5. `route.segments` egyik `ids` tömbje sem üres.
6. A `core.items`, `core.clues` egyedi elemű.
7. `core.counters` értékei egészek, és a könyv deklarációja szerinti `min`–`max` tartományban vannak (a tartomány-ellenőrzést a gazda végzi, mert a séma nem ismeri a deklarációt).

## 4. Idővonal (rewind)

```ts
interface TimelineStep {
  before: Snapshot;
  rng: RngState;
  routeLength: number; // a teljes útvonal hossza (a szegmensek `ids` összege) a lépés előtt
  choiceId: Id;
  target: string; // csomópont-azonosító vagy `chapter:<id>[#<entry>]`
  outcome: 'chosen' | 'success' | 'failure';
}

interface Snapshot {
  core: Omit<CoreState, 'customHero'>; // mint a mai `before`: a customHero a futás tulajdona, nem a lépésé
  chapterId: Id;
  chapters: Record<Id, ChapterEnvelope>;
  visited: Id[];
}
```

- A `Snapshot` a **teljes** világot rögzíti (minden fejezet állapota), mert egy későbbi fejezetből egy korábbi story-döntésre visszalépés a közbeeső exploration állapotot is vissza kell hogy állítsa.
- A `target` mező mostantól `string`, mert fejezetváltás célja is lehet.
- `forkRun` (a rewind) az `endingId`-t `null`-ra állítja, a `customHero`-t a jelenlegi állapotból veszi át, az idővonalat a lépésig csonkolja, a `routeLength`-nél levágja az útvonalat (a szegmenseken át).

## 5. Migráció v1 → v2

Tiszta függvény: `migrateV1(state1: GameStateV1, rng): { state: GameStateV2; rng }`. Nincs RNG- vagy időfüggés. A hely: `src/engine/migrations/v1ToV2.ts` (E2.3).

| v1 mező                                                                    | v2 hely                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `heroId`, `customHero`, `difficultyModifier`, `stats`, `maxHp`, `cardUsed` | `core.*` ugyanazon a néven                                                                                                                                                                                                                                                                                                                                      |
| `items`, `flags`                                                           | `core.items`, `core.flags`                                                                                                                                                                                                                                                                                                                                      |
| –                                                                          | `core.counters = {}`, `core.clues = []`, `core.clock` nincs                                                                                                                                                                                                                                                                                                     |
| `nodeId`                                                                   | `book.chapters.main = { engine: 'story', v: 1, state: { nodeId } }`, `book.chapterId = 'main'`                                                                                                                                                                                                                                                                  |
| `endingId`                                                                 | `book.endingId`                                                                                                                                                                                                                                                                                                                                                 |
| –                                                                          | `book.visited = []`. **[D]** A `main` fejezetet elhagyottnak csak a jövőbeli váltás jelöli.                                                                                                                                                                                                                                                                     |
| `route` (`nodeIds`, `partial`)                                             | `book.route = { segments: [{ chapterId: 'main', ids: nodeIds }], partial }`. Ha nincs `route`: nincs `book.route`.                                                                                                                                                                                                                                              |
| `runId`                                                                    | `runId`                                                                                                                                                                                                                                                                                                                                                         |
| `timeline[i].before`                                                       | `timeline[i].before = Snapshot`: `core` = a `before` mezői (a `customHero` nélkül, a fenti leképezéssel), `chapterId: 'main'`, `chapters.main = { engine: 'story', v: 1, state: { nodeId: before.nodeId } }`, `visited: []`. A `before.endingId` a `Snapshot`-ból **kimarad**: a `Snapshot` nem tartalmaz `endingId`-t, a visszalépés mindig `null`-ra állítja. |
| `timeline[i].rng`, `routeLength`, `choiceId`, `target`, `outcome`          | változatlan                                                                                                                                                                                                                                                                                                                                                     |

A `chapterId` neve (`main`) **fix**, mert a [könyvbetöltő normalizálása](engine-architecture.md#43-a-mai-könyvek-betöltése) ugyanezt használja a `chapters.json` nélküli könyvekhez. Ez a két helyen kötött kapcsolat, amit a kompatibilitási teszt őriz.

**Az `rng` állapot változatlanul átvihető**, mert az RNG algoritmusa (mulberry32) és az állapota (`uint32`) nem változik. **Ezért a migráció után a következő dobás ugyanaz, mint migráció nélkül volna.**

### 5.1 Határesetek

| Eset                                                         | Viselkedés                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1 mentés, de a könyv már v2 fejezetekkel bővült (új kiadás) | A mentés a **kiadáshoz kötött kulcs** alatt van, ezért ugyanazt a kiadást tölti be. Kiadásváltáskor a mai `migrateBundledBookSaves` másolja a mentést, a v2 migráció ez után fut. Ha a mentett `nodeId` az új kiadásban nincs meg, a mai viselkedés marad (betöltési hiba, nem csendes ugrás). |
| `route` hiányzik                                             | Lásd fent. A UI a mai tartalékot használja (`[nodeId]`).                                                                                                                                                                                                                                       |
| `timeline` hiányzik vagy üres                                | Változatlan.                                                                                                                                                                                                                                                                                   |
| `timeline` eleme érvénytelen a v1 sémán (sérült)             | **A mentés egésze `CORRUPTED`**, mint ma. A migráció nem javít.                                                                                                                                                                                                                                |
| `customHero` jelen van                                       | Átkerül a `core.customHero`-ba. A `timeline[i].before` mint ma, nem tartalmazza.                                                                                                                                                                                                               |
| `endingId` nem `null`                                        | `book.endingId` megmarad, a betöltés ugyanúgy a befejezés-képernyőre visz.                                                                                                                                                                                                                     |
| `stats` a hős kezdő `stats`-ánál több kulcsot tartalmaz      | Változatlanul átkerül (a `statsSchema` `catchall`).                                                                                                                                                                                                                                            |
| Ismeretlen `version` (≠ 1, ≠ 2)                              | `UNSUPPORTED_VERSION`, a slot változatlan, mint ma.                                                                                                                                                                                                                                            |
| Migráció közbeni kivétel                                     | `CORRUPTED`, a lemezen a v1 mentés **érintetlen** (a lusta migráció miatt).                                                                                                                                                                                                                    |

## 6. Boríték, slot és metaadat

```ts
// tárolt boríték (slotonként), a mai alak kibővítve
{
  metadata: { savedAt: string; nodeTitle: string; heroName?: string; chapterTitle?: string; place?: string },
  payload: string   // JSON: { version: 2, state: GameStateV2, rng: RngState }
}
```

- A `nodeTitle` és `heroName` mezőnevek **maradnak** (S6 szellemében, a UI és a tesztek ugyanezt olvassák). A v2 ezekhez bővít: `heroName` **opcionális** (karakter modul nélkül nincs hős), új opcionális `chapterTitle` és `place`.
- A `nodeTitle` értéke a `ChapterEngine.describe().title`, a `place` a `describe().place` (exploration: a helyszín neve).
- `SaveSlotSummary` (`ok` állapot): a mai `nodeId?` mező **`where?: { chapterId: Id; nodeId?: Id; locationId?: Id }`-re cserélődik**. Ennek fogyasztója: `SaveLoadModal.tsx` (a bélyegkép: `thumbnail(slot.nodeId)`). A bélyegkép forrása exploration fejezetben a helyszín képe lesz.
- A `deserializeGame` a **verziót** olvassa, a v1-et a `migrateV1`-en át v2-re alakítja, a v2-t a séma és a fejezetmotorok szerint érvényesíti. Nem ismert verzió: `UNSUPPORTED_VERSION`.
- `parseSlot` mai két lépcsős verzióellenőrzése (`payloadObj.version !== SAVE_FORMAT_VERSION`) a v1–v2 tartományra szélesedik.

## 7. Méret

A mai mentés mérete 3–8 KB közötti (a `timeline` 250 lépéssel akár 100 KB). A böngésző `localStorage` korlátja jellemzően 5 MB origin-enként, és az összes könyv összes slotja (4 slot × könyvenként × kiadásonként) ezen osztozik.

A v2 `Snapshot` a mainál nagyobb (teljes `chapters`). Becslés exploration fejezetnél: a `ExplorationState` néhány száz bájt (csak a kezdőtől eltérő objektumállapotok), így lépésenként ~0,5–1,5 KB, 250 lépésnél 125–375 KB slotonként.

- **[D]** Az idővonal két korláttal él: legfeljebb 250 lépés **és** legfeljebb 256 KB szerializált méret. Ha a méret túllépődik, a **legrégebbi** lépések esnek ki (a rewind legkorábbi pontjai tűnnek el, a játék nem sérül).
- Az E2.3 teszt méri a v2 méretet a négy könyv leghosszabb szimulált végigjátszásán és a próbaszobán, és a teszt **bukik**, ha egy slot a 400 KB-ot meghaladja.
- A `QUOTA_EXCEEDED` kezelés változatlan.

## 8. Kiadások, ismeretlen fejezetek

- A mentés a **kiadásához kötött kulcs** alatt van. Egy kiadás tartalma nem változik (a `contentVersion` tartalom-lenyomat), ezért a mentett fejezetazonosítók mindig megvannak benne.
- Ha mégis hiányzik egy mentett fejezet (kézzel módosított csomag, ZIP-import ugyanazzal az azonosítóval és más tartalommal), a betöltés `CORRUPTED` hibát ad, a slot érintetlen marad.
- A mentés `chapters[...].v` mezője a mentés időpontjában használt **motorverzió**. Ha nagyobb, mint az alkalmazás motorverziója, `UNSUPPORTED_VERSION`. Ha kisebb, a motor `parseState`-je felel a régi állapotok olvasásáért (jelenleg nincs ilyen eset).

## 9. Felfedezések (`discoveries`) és backup

**Felfedezések.** A `route: Id[]` mező `route: RouteSegment[]`-re vált. Migráció **olvasáskor**: ha a tárolt `route` string-tömb, egyetlen szegmenssé csomagoljuk (`[{ chapterId: 'main', ids: route }]`). Az írás mindig az új alakban történik. A 36 futásos korlát és a befejezések megőrzése (`recordDiscovery`) változatlan. A `readDiscoveries` hibatűrése (sérült → `[]`) megmarad.

**Backup (S4).**

- `version: 2`; a `saves[].state` a `GameStateV2` objektum.
- Az új alkalmazás a `version: 1` backupot is elfogadja, és a beolvasáskor a minden mentési bejegyzésre és `runs`-bejegyzésre lefuttatja a migrációt. A visszaállítás ezután a mai logika (`restoreBackup`: egyesítés vagy felülírás) szerint folytatódik.
- A backup méretkorlát (16 MB) és a slot-ismétlődés ellenőrzése változatlan.

## 10. Érintett kód (az E2.2–E2.4 munkalistája)

| Hely                                                                                                          | Teendő                                                                                                |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `src/engine/schema.ts` (`gameStateSchema`)                                                                    | v1 séma átnevezve `gameStateV1Schema`-ra, új `gameStateSchema` a v2.                                  |
| `src/engine/serialization.ts`                                                                                 | `SAVE_FORMAT_VERSION = 2`, v1 olvasás migrációval.                                                    |
| `src/engine/migrations/v1ToV2.ts`                                                                             | Új, tiszta migráció.                                                                                  |
| `src/persistence/localStorageSaveRepository.ts`, `saveRepository.ts`                                          | Boríték-bővítés, `SaveSlotSummary.where`, verzióellenőrzés.                                           |
| `src/platform/playerBackup.ts`                                                                                | Backup v2, v1 beolvasás.                                                                              |
| `src/platform/discoveries.ts`                                                                                 | `route` szegmensek, olvasáskori migráció.                                                             |
| `src/platform/useAdventureProgress.ts`                                                                        | `route`/`nodeId` használat átállítása.                                                                |
| `src/ui/App.tsx`, `gameReducer.ts`, `components/AdventureProgress.tsx`, `RunJournal.tsx`, `SaveLoadModal.tsx` | `nodeId`, `route.nodeIds`, `timeline[].before.nodeId` átállítása a gazda nézetére (E6.1-gyel együtt). |
| `tests/unit/serialization.test.ts`, `saveRepository.test.ts`                                                  | Meglévő tesztek v2-re, új migrációs tesztek.                                                          |

## 11. Tesztek (E2.3 kapuja)

1. **Valódi v1 mentések mind a négy könyvből.** Szimulátorral készített, több ponton (kezdet, közép, befejezés előtt, befejezés után, kártyahasználat után, `customHero`-val, `difficultyModifier`-rel) mentett v1 payloadok, **a repóban rögzítve** (`tests/fixtures/saves/v1/`). Mindegyikre: betölthető, a migráció után a `getActions` ugyanazt adja, mint a v1 motor, és a következő 20 véletlen választás (azonos seeddel) **bitre azonos** állapotsort ad.
2. **Kerek út.** v1 → migráció → v2 mentés → betöltés → azonos állapot.
3. **Rewind.** Migrált mentés idővonalának minden lépésére visszalépve a v1 `forkRun` eredményével azonos állapot jön.
4. **Backup.** v1 backup beolvasása és visszaállítása; v2 backup kerek út; v2 backup elutasítása a régi sémán (kompatibilitási dokumentációs teszt).
5. **Felfedezések.** String-tömb `route` olvasáskori átalakítása.
6. **Hibák.** Sérült JSON, ismeretlen verzió, hiányzó fejezet, érvénytelen fejezetállapot: a slot a lemezen érintetlen marad.
7. **Méret.** Lásd 7. pont.

## 12. Nyitott kérdések erre a dokumentumra

1. **[Nyitott]** A rewind exploration akciókra nem terjed ki (S5). Ha a próbaszoba játékosai mégis igényelnék, az akciónkénti snapshot a méretet többszörözné. Javaslat: ne vezessünk be, amíg valódi könyvnél nem merül fel igény.
2. **[Nyitott]** A lusta migráció (S1) azt jelenti, hogy egy v1 mentés a lemezen maradhat örökre, ha a játékos soha nem ment újra. Ez elfogadható, és a v1 olvasó kód **soha nem törölhető** a kódbázisból. Elfogadható-e ez a hosszú távú karbantartási teher, vagy legyen egy határidő (pl. egy év után egyszeri, eszköz-szintű migráció az alkalmazás indításakor)?
3. **[Nyitott]** `heroName` opcionálissá válik (karakter modul nélkül). A Mentések ablak ilyenkor a könyv címét vagy a fejezet címét mutassa? Javaslat: a `chapterTitle`-t, ha nincs, a `nodeTitle`-t.
