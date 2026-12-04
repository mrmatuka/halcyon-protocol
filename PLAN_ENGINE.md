# Kalandpolc – Többmotoros alap és Exploration Engine – Fejlesztési terv

Rögzítve: 2026-12-03. Státusz: **tervezet, a projektgazda jóváhagyására vár.**

> Előzmény: [IDEAS.md](IDEAS.md) 7. pontja (az Exploration Engine mint első irány). Ezt az irányt a projektgazda 2026-12-03-án kifejezetten megnyitotta. Az IDEAS.md többi része továbbra is parkoltatott.
>
> Módszertan: mint a [PLAN.md](PLAN.md)-ben: **spec → bukó teszt (RED) → minimális implementáció (GREEN) → refaktor**. Feladat csak zöld tesztekkel kész.

## 0. Rögzített döntések

| Téma                  | Döntés                                                                                                                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Első szállítandó      | A motorréteg átalakítása **és** egy apró, fejlesztői próbaszoba, amely végigjátszhatóan bizonyítja az új motort.                                                                                       |
| Új motor              | Teljesen új **Exploration Engine**, nem a Story Engine bővítése. Ha ehhez az egész alkalmazást át kell alakítani, vállaljuk.                                                                           |
| Könyvszerkezet        | **Kombinált könyv:** egy könyv fejezetekből áll, és minden fejezetnek saját motorja van (pl. történet → szabadulószoba → történet). A közös állapot (tárgyak, flagek, hős) átível a fejezeteken.       |
| Interakció            | **Vizuális:** kattintható pontok (hotspotok) a helyszín képén. Akadálymentes listás nézet mellette.                                                                                                    |
| Feladványok           | **Szabad bevitel** (szám, szó, sorrend). A választ nem kínáljuk fel, és a csomagban sem szerepel olvasható formában.                                                                                   |
| Közös mag (4. kérdés) | Lásd [2. pont](#2-közös-mag-4-kérdés--javaslat).                                                                                                                                                       |
| Kompatibilitás (7.)   | Lásd [8. pont](#8-kompatibilitás-és-eszközök-7-kérdés--javaslat).                                                                                                                                      |
| Súgó                  | Az [AGENTS.md](AGENTS.md) szerint minden játékos által látható változás ugyanabban a PR-ben frissíti a `helpContent.ts` magyar és angol szövegét. A csak fejlesztőknek látható próbaszobához nem kell. |

## 1. Kiinduló állapot (a 265cefb commit alapján)

**Ami megmarad és újrahasznosul:**

- `src/engine/`: tiszta, determinisztikus függvények, seedelhető RNG (`rng.ts`), feltételek (`conditions.ts`), hatások (`effects.ts`), 2d6-próba és képességkártya (`checks.ts`).
- Platformréteg: polc, profilok, ZIP-import (`packages.ts`), távoli katalógus (`remoteBooks.ts`), kiadásonkénti mentéskulcs (`saves.ts`), mentés-backup.
- A katalógusban már van `minEngineVersion`, és a `bookEngineVersion = 1` (`bookRelease.ts`). A `newestCompatibleBook()` már most elrejti a régi app elől az újabb motort igénylő kiadást.

**Ami a lapozgatós formához van kötve, ezért át kell alakítani:**

| Hely                                     | Kötés                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------ |
| `schema.ts` – `GameState`                | `nodeId`, `route`, `endingId`, `timeline.choiceId`, kötelező `eletero`.        |
| `schema.ts` – `Story`, `validate.ts`     | A `Content` = hősök + tárgyak + egyetlen `story` kötelező `deathEndingId`-val. |
| `engine.ts`                              | Egyetlen akció: `applyChoice`.                                                 |
| `adventure.ts` – manifest                | `version: literal(1)`, nincs fejezet és nincs motortípus.                      |
| `serialization.ts`, `saveRepository.ts`  | `SAVE_FORMAT_VERSION = 1`, a metaadatban `nodeTitle`.                          |
| `discoveries.ts`, `AdventureProgress`    | Az útvonal csomópont-azonosítók listája.                                       |
| `ui/App.tsx` (727 sor), `gameReducer.ts` | A játékképernyő a választásokra épül (`CHOOSE`, `REROLL_WITH_CARD`).           |
| `tools/` – `graphValidator`, `simulator` | Csak a történetgráfot ismerik.                                                 |
| `AdventureEditor.tsx`, `EditorPlaytest`  | Csak a történetgráfot tudják szerkeszteni.                                     |

A nyomozós könyvek (`place`, `evidence`, `hints` a jelenetekben) eddig a Story Engine-en belül utánozták a felfedezést. Ezek a mezők a Story Engine-ben maradnak.

## 2. Közös mag (4. kérdés) – javaslat

Elv: **a mag csak azt tartalmazza, ami minden jövőbeli típusnak kell. Amit csak néhány típus használ, az ki-bekapcsolható modul lesz.**

| Elem                                                              | Hova kerül                      | Indoklás                                                                                                                                                                                                                          |
| ----------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Determinisztikus RNG                                              | mag, kötelező                   | Minden típus (kocka, kártya, véletlen esemény) erre épül, és a tesztelhetőség feltétele.                                                                                                                                          |
| Tárgylista                                                        | mag, kötelező                   | Mindegyik típus használja.                                                                                                                                                                                                        |
| Flagek                                                            | mag, kötelező                   | A fejezetek közötti kommunikáció fő eszköze.                                                                                                                                                                                      |
| **Számlálók** (új)                                                | mag, kötelező                   | Általános egész értékű változók. Ezekre épül az óra, és később a túlélő erőforrásai (étel, víz), a horror „idegállapota” és a nyomozós gyanúpontok.                                                                               |
| **Napló/nyomok** (általánosítás)                                  | mag, kötelező                   | A mostani `evidence` kiemelve: megtalált dokumentumok, vallomások, feljegyzések. A nyomozós és a rejtélykönyv alapja.                                                                                                             |
| Befejezések                                                       | mag, kötelező                   | Minden fejezetmotor kiválthat befejezést.                                                                                                                                                                                         |
| Hős, tulajdonságok, életerő, Szerencse, képességkártya, 2d6-próba | **opcionális „karakter” modul** | Egy szabadulószobának vagy rejtélykönyvnek nem kell életerő. A manifestben `characterMode: "none"` kapcsolja ki. A `deathEndingId` csak életerővel kötelező.                                                                      |
| **Óra**                                                           | **opcionális modul**            | Egy kitüntetett számláló megjelenítési formával (pl. `22:00`-tól percben) és határidőkkel („éjfélkor” → befejezés vagy esemény). Akciók és választások kerülhetnek időbe. A szabadulószoba, a túlélő és az időhurok is erre épít. |

**Előre beépített horog (most nem valósítjuk meg):** a flagek és számlálók kapnak egy `scope` jelölőt (`run` alapértelmezés). Az időhurkos típusnál a `knowledge` hatókörű elemek túlélnék a világ újraindítását. A jelölőt olcsó most bevezetni, később drága lenne.

A meglévő feltételek és hatások bővülnek: `counterAtLeast`, `changeCounter`, `setCounter`, `clockBefore`, `advanceClock`, `addClue`, `hasClue`, `chapterVisited`.

## 3. Kombinált könyv – modell

```
Könyv
 ├─ manifest.json          motorok listája, karakter- és óramodul
 ├─ chapters.json          fejezetek sorrend nélkül, kezdőfejezet
 ├─ story/<fejezet>.json   Story Engine fejezet (a mai nodes.json formátum)
 ├─ explore/<fejezet>.json Exploration Engine fejezet
 ├─ heroes.json, items.json, clues.json, illustrations.json, translations.json
 └─ images/
```

- Fejezetváltás: a story választás `target` mezője mutathat fejezetre is (`"chapter:pince"`). Az exploration fejezetben egy kijárat vagy interakció hatása lehet `goToChapter`.
- Minden fejezet **megtartja a saját állapotát**. Ha a játékos visszatér egy szobába, a nyitott fiók nyitva marad.
- **Régi könyvek:** a `chapters.json` nélküli könyvet a betöltő egyetlen story fejezetként értelmezi (`nodes.json` → `story/main`). Belül egyféle modell létezik, a régi formátumot csak a betöltéskor alakítjuk át.

## 4. Motor-interfész

Minden fejezetmotor ugyanazt a tiszta, Reacttől független szerződést valósítja meg:

```ts
interface ChapterEngine<Def, State, Action> {
  id: 'story' | 'exploration';
  version: number;
  parseDefinition(raw: unknown): Def; // zod
  validate(def: Def, book: BookContext): ContentError[]; // hivatkozások
  enter(def: Def, core: CoreState, saved?: State): State;
  getActions(def: Def, core: CoreState, state: State): Action[];
  applyAction(def, core, state, action, rng): StepResult; // új core, state, rng, esemény, kilépés
  describe(def, state): { title: string; place?: string }; // mentés-metaadat, napló
}
```

A **könyvszintű gazda** (`engine/book.ts`) kezeli a fejezetváltást, a halált, az óra határidőit és az útvonalat. A UI csak a gazdával beszél.

## 5. Exploration Engine – tartalommodell

```
helyszín (location)
 ├─ kép + opcionális állapotváltozatok (feltételhez kötött kép)
 ├─ térkép-pozíció (x, y %), állapot: ismeretlen / felfedezett / zárt / aktuális
 ├─ kijáratok → helyszín, feltétel (zárt), láthatósági feltétel (rejtett ajtó)
 └─ hotspotok (téglalap vagy sokszög %-ban) → objektum, láthatósági feltétel
objektum (object)
 ├─ állapotok (pl. zárt / nyitott / üres), állapotonként leírás
 └─ interakciók: megvizsgál · felvesz · kinyit · használ <tárgy> · bevitel <feladvány>
      feltétel → hatások (mag + állapotváltás + helyszínváltás + fejezetváltás) + szöveg
tárgykombináció: A + B → C (feltétellel, szöveggel)
feladvány (puzzle)
 ├─ bevitel típusa: számok / szöveg / sorrend (pl. szimbólumok)
 ├─ válasz: normalizált (kis-nagybetű, ékezet, szóköz) és sózott SHA-256 lenyomat
 ├─ súgólétra (mint a mai `hints`: súgás 1…n, végül megoldás)
 └─ hibás próbálkozás hatása (opcionális: óra előre, számláló)
```

**A válasz védelméről őszintén:** a csomag a játékos eszközén van, ezért teljes védelem nincs. Egy négyjegyű kód lenyomatát gépi úton pár pillanat alatt vissza lehet fejteni. A lenyomat arra jó, hogy a válasz ne legyen olvasható a JSON-ban, a szerkesztőben vagy a súgón kívül. Ez elég a „ne adjuk a kezébe” célhoz.

## 6. Exploration UI

- **Helyszín nézet:** a kép teljes szélességben, rajta a hotspotok. Az érintési célterület legalább 44 × 44 CSS-pixel, akkor is, ha a rajzolt terület kisebb. Kis képernyőn csípéses nagyítás és húzás.
- **Felfedezés-segítő:** egy gombnyomásra rövid időre felvillannak a hotspotok. Ez elkerüli a „pixelvadászatot”, és beállítható, hogy a könyv engedi-e.
- **Akadálymentes lista:** a „Mit látok itt?” panel a hotspotokat gombokként is felsorolja. A képernyőolvasó és a billentyűzet ezt használja, és ezzel az e2e tesztek is stabilak.
- **Interakciós menü:** a hotspotra koppintva alulról felcsúszó panel nyílik, benne a lehetséges igék. Ez illeszkedik a [PLAN_UI.md](PLAN_UI.md) kockapaneljéhez.
- **Tárgy használata:** a tárgylistából kiválasztott tárgy „kézbe” kerül, a következő koppintás a hotspotra a `használ` interakció.
- **Feladványpanel:** számzár, szövegmező vagy szimbólumsor. Az Android vissza gomb előbb a panelt zárja.
- **Minitérkép:** felfedezett, zárt, ismeretlen és aktuális helyszínek.
- **Közös héj:** a HUD, a karakterlap (ha van karaktermodul), a tárgylista, a napló, az óra, a mentés és a befejezés közös. A motor csak a középső nézetet adja (`StoryView` vagy `ExplorationView`).
- **Képarány:** a mai képek 16:9-esek (1376 × 768). Álló telefonon ez kicsi, ezért a helyszínképekhez [javasolt kérdés](#10-nyitott-kérdések) egy álló vagy négyzetes formátum.

## 7. Próbaszoba

Csak fejlesztői build és tesztek érik el, a polcon és a katalógusban nem jelenik meg.

- Könyv: `adventures/_proba-szoba/` (a `_` előtag kizárja a katalógusból és az Android-csomagból).
- Szerkezet, hogy a fejezetváltást is bizonyítsa: **story bevezető (1–2 jelenet) → exploration: dolgozószoba + titkos kamra → story befejezés.**
- Tartalom (minimális, de minden mechanikát érint):
  - könyvespolc: egy könyv kihúzása feltár egy rejtett ajtót (láthatósági feltétel, állapotváltás);
  - íróasztal-fiók: kulccsal nyílik (tárgy használata), benne levél (nyom a naplóba);
  - két tárgy kombinálása (pl. elem + zseblámpa → működő zseblámpa); a sötét kamra csak ezzel járható;
  - számzáras széf: a levél alapján kitalálható kód (szabad bevitel, súgólétra, hibás próbálkozás → óra +5 perc);
  - beragadt ajtó: 2d6-próba (a karaktermodul és az exploration együttműködése);
  - „éjfélig” határidő az órával, lejártakor külön befejezés.
- Képek: helyőrző képek elegendők, a cél a mechanika igazolása.

## 8. Kompatibilitás és eszközök (7. kérdés) – javaslat

| Kérdés                  | Javaslat                                                                                                                                                                                                                                                           | Miért                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Régi mentések           | **Automatikus, veszteségmentes migráció** v1 → v2: a régi állapot egyetlen story fejezet állapota lesz. A backup-visszaállítás is migrál. Hibás vagy ismeretlen mentésnél a mai hibakezelés marad.                                                                 | A játékosoknak élő mentéseik vannak. A v1 állapot pontosan leképezhető, így a migráció olcsó és tesztelhető. |
| Régi könyvek            | Változtatás nélkül működnek: a betöltő egyfejezetes könyvvé alakítja őket. A beépített könyvek fájljait nem kell átírni.                                                                                                                                           | Négy kész könyv van, összesen 427 csomóponttal. Az átírás kockázat, haszon nélkül.                           |
| Tartalomcsomag          | **Tisztán adat** (JSON + képek). Új mechanika csak appfrissítéssel érkezik. Új könyv a már támogatott motorokkal appfrissítés nélkül.                                                                                                                              | Letöltött csomagból kódot futtatni biztonsági kockázat. Az IDEAS.md 6. pontjának célja így teljesül.         |
| Régi appok              | Az exploration fejezetet tartalmazó kiadás `minEngineVersion: 2`. A `bookEngineVersion` 2-re nő. A katalógus a régi app elől már most elrejti. ZIP-importnál a manifest `engines` listája alapján érthető hibaüzenet: „Ehhez a könyvhöz frissítsd az alkalmazást”. | A szűrés nagy része már kész. Csak az importnál hiányzik.                                                    |
| Stúdió-szerkesztő       | Az első körben **nem** támogatja az exploration fejezetet. Kombinált könyvet csak olvasásra nyit meg, jelzéssel. Hotspot-szerkesztő egy későbbi, külön fázisban.                                                                                                   | A vizuális hotspot-szerkesztő önmagában nagy munka. Előbb a modellnek kell stabilizálódnia a próbaszobán.    |
| Szerzői munka addig     | Kézzel írt JSON + validátor + fejlesztői **hotspot-fedvény** a játékban (a területek körvonala és koordinátája látszik).                                                                                                                                           | Így a próbaszoba és az első valódi szoba elkészíthető szerkesztő nélkül.                                     |
| Validálás és szimuláció | Motoronkénti validátor. Az explorationhöz **állapottér-kereső megoldó**: bizonyítja, hogy a szoba megoldható, és jelzi az elakadási helyzeteket (pl. elhasznált kulcs, amely nélkül nincs kiút).                                                                   | A szabadulószobák legnagyobb kockázata az elakadás. Ezt gép tudja megbízhatóan kiszűrni, ember nem.          |

## 9. Fázisok

| Fázis | Tartalom                                                    | Kockázat | Javasolt PR-ek |
| ----- | ----------------------------------------------------------- | -------- | -------------- |
| E0    | Specifikáció és jóváhagyás                                  | alacsony | 1              |
| E1    | Mag kiemelése, viselkedésváltozás nélkül                    | közepes  | 2              |
| E2    | Könyv- és állapotmodell v2, mentésmigráció                  | magas    | 2–3            |
| E3    | Motor-interfész, könyvszintű gazda, Story Engine átültetése | közepes  | 2              |
| E4    | Exploration Engine (tiszta motor)                           | közepes  | 2–3            |
| E5    | Validátor, megoldó, szimulátor                              | közepes  | 2              |
| E6    | UI-héj szétválasztása és Exploration nézet                  | magas    | 3–4            |
| E7    | Próbaszoba és e2e                                           | alacsony | 1–2            |
| E8    | Terjesztés, kompatibilitás, Stúdió-védelem                  | alacsony | 1–2            |

Sorrend: E0 → E1 → E2 → E3 → (E4 ∥ E6 eleje) → E5 → E6 → E7 → E8. Az E1–E3 végén a játékos semmilyen változást nem lát.

### E0 – Specifikáció

- [x] **E0.1** `docs/engine-architecture.md`: mag, modulok, motor-interfész, könyvszintű gazda, fejezetváltás.
- [x] **E0.2** `docs/exploration-spec.md`: helyszín, hotspot, objektum, interakció, kombináció, feladvány, óra; JSON-példák.
- [x] **E0.3** `docs/save-format-v2.md`: állapotburok, migrációs szabályok, határesetek.
- [x] **E0.4** A próbaszoba vázlata: [docs/exploration-test-room.md](docs/exploration-test-room.md) (helyszínek, tárgyak, megoldási út, elakadási csapdák).
- [x] **E0.5** Projektgazdai jóváhagyás (2026-12-03: a #71 mergelése és a folytatás kifejezett kérése). A specifikációkban jelölt **[Nyitott]** pontok a megadott alapértelmezéssel érvényesek, amíg a projektgazda át nem írja őket.

### E1 – Mag kiemelése (refaktor, viselkedésváltozás nélkül)

- [x] **E1.1** Biztonsági háló előbb: **arany teszt** (`tests/unit/golden.test.ts`, `tools/lib/goldenTrace.ts`, `npm run golden:record`). Mind a négy könyvre 81 rögzített végigjátszás (útvonal, dobások, tulajdonságok, tárgyak, flagek, RNG) lenyomata. A saját botja a motor nyilvános függvényeit hívja, nem a `simulator.ts`-t.
- [x] **E1.2** `src/engine/core/` (`rng`, `conditions`, `effects`, `checks`) és `src/engine/story/` (`engine`, `validate`): a fájlok átköltöztek, az importok átíródtak. A rétegszabályokat lint kényszeríti ki (`eslint.config.js`: a motorréteg nem importálhat UI-t, platformot, tárolást, Reactet; nincs `Math.random`, `Date`, böngészői API; a mag nem importálhat fejezetmotort). **A `schema.ts` egyelőre egyben marad** (51 importer, a mag- és story-típusokat együtt tartalmazza), szétbontása az E2 állapotmodell-váltásával együtt történik.
- [x] **E1.3** Számlálók, nyomok és a `scope` jelölő a magban (a story könyvek még nem használják). Megjegyzés: az új állapotmezők opcionálisak (a golden digest változatlan); a story-validátor átmenetileg elutasítja a használatukat (E2-ig); a `persistent` hatókör fenntartott.
- [x] **E1.4** → áthelyezve az E2.2-be (a felhasználó jóváhagyta, 2026-12-03): a karaktermodul opcionálissá tétele (`characterMode: "none"`, feltételes `deathEndingId`).

**Kész, ha:** minden meglévő unit-, RTL- és e2e-teszt zöld, és az arany teszt bitre azonos.

### E2 – Könyv- és állapotmodell v2

- [x] **E2.1** (séma és normalizáló kész: `src/engine/chapters.ts`; a betöltő bekötése a `chapters.json` fájlolvasással az E3-ban, amikor a gazda használja) Manifest: `clock` (óramodul) és `characterMode: "none"`; `chapters.json` (opcionális) a fejezetekkel. Az `engines` lista **nem** kerül be a manifestbe: a motorkészletet a fejezetek `engine` mezője és a `minEngineVersion` adja ([docs/engine-architecture.md](docs/engine-architecture.md) 7. pont). A `chapters.json` nélküli könyv egyfejezetes könyvvé normalizálódik.
- [x] **E2.2** (**adapter kész**: a `chapters.json`-os könyv `Adventure.combined`-ként a katalógusban él, a `CombinedGame` a gazdán futtatja v2 mentéssel (`kalandjatek:combined:<id>`, egy automatikus hely); a csak story könyvek változatlanul a v1 `App` úton maradnak. A story fejezet a valódi `SceneView`-val jelenik meg (illusztráció, próbaesély, kártya, újradobás `rerollWithCard`-dal, gyógyító kártya, zárolt választások). Főmenü + Folytatás-lista, automatikus és 2 kézi mentési hely (`combinedSaves.ts`, `describe()`-alapú cím). Haladás-panel (`CombinedProgress`), a profil hordozható karaktere („Saját karakter”, `initialBookCore(…, customHero)`) és a Karakter és felszerelés panel is bekötve. 1/2 kész: `src/engine/state/gameStateV2.ts` séma és `src/engine/migrations/v1ToV2.ts` tiszta migráció, tesztelve mind a négy könyv valódi állapotaival; hátra: az alkalmazás (reducer, UI, mentés) átállítása v2-re és az opcionális karaktermodul bekötése) (ide került az E1.4: `characterMode: "none"`, feltételes `deathEndingId`) `GameState` v2: közös mag + `chapterId` + fejezetenkénti motorállapot + fejezetfüggő útvonal és idővonal.
- [x] **E2.3** (író/olvasó kész és tesztelt: `serializeGameV2`, `deserializeGameToV2` lusta migrációval; az alkalmazás **v1-et ír az E3 gazdáig**, mert a v2 mentést a régi app nem olvassa, és a UI addig story-állapotot használ; a kapcsoló egyetlen helyen lesz, az E3-ban) `SAVE_FORMAT_VERSION = 2`, migráció v1 → v2 (minden mentési hely, autosave, backup-fájl). Tesztek valódi v1 mentésekkel mind a négy könyvből.
- [x] **E2.4** (fejezetes könyvekhez) a mentés-metaadat `describe()`-alapú (`combinedSaves.ts`), a haladás a `CombinedProgress` panelben (bejárt fejezetek, jelenlegi hely); a story-only könyvek `discoveries`/`AdventureProgress` útja változatlan.
- [x] **E2.5** JSON Schema-k (`npm run schema`): a story, a hősök, a tárgyak mellett a `chapters.schema.json` és az `exploration.schema.json` is generálódik; a séma-teszt őrzi, hogy a fájlok naprakészek.

### E3 – Motor-interfész és gazda

- [x] **E3.1** (`src/engine/host/types.ts`, `registry.ts`) `ChapterEngine` interfész és motor-nyilvántartás.
- [x] **E3.2** (`src/engine/story/chapterEngine.ts`: átmeneti híd a mai lapos `GameState`-hez; lépésenként azonos a mai motorral mind a 4 könyvön; a `rerollWithCard` UI-reducer logikája és a `cost`/óra a gazdával kerül át) A Story Engine átültetése az interfészre.
- [x] **E3.3** (`src/engine/host/host.ts`: start, actions, dispatch – akció → halál → kilépés (fejezetváltás/befejezés) → útvonal/idővonal; egyfejezetes story könyv lépésenként azonos a mai motorral; a story `chapter:` cél-szintaxis kész (séma, validátor, gráf-ellenőrző, motor, két story fejezet közötti váltás tesztelve); óra/határidők kész (`Book.clock`, abszolút percek, `clockBefore`; a `chapterVisited` feltétel még hátra); hátra: a `rerollWithCard` és az alkalmazás átállítása a gazdára) Könyvszintű gazda: fejezetváltás, halál, óra-határidők, befejezés. Teszt: két story fejezet közötti váltás.

### E4 – Exploration Engine

- [x] **E4.1** (`src/engine/explore/`: séma, helyszínek, rejtett/zárt kijáratok; a `getView` (térképállapot) az E6-tal készül) Helyszínek, kijáratok, rejtett és zárt kijáratok, térképállapot.
- [x] **E4.2** (objektumállapotok, interakciók, próbás interakció, `once`) Objektumok, állapotok, interakciók (megvizsgál, felvesz, kinyit, használ).
- [x] **E4.3** (kommutatív kombináció, `at`/`when`) Tárgykombináció.
- [x] **E4.4** (normalizálás, SHA-256 lenyomat, súgólétra, hibás próba hatása) Feladványok: normalizálás, lenyomat, súgólétra, hibás próbálkozás hatása.
- [x] **E4.5** (óraköltség az akciókon (a határidők a gazdában még hátra), exploration ↔ story váltás állapotmegőrzéssel tesztelve; az exploration `useHealCard` akció még hátra) Óraköltség az akciókon. Fejezetváltás exploration → story és vissza, állapotmegőrzéssel.

### E5 – Validátor, megoldó, szimulátor

- [x] **E5.1** (`src/engine/explore/validate.ts`: hivatkozások, elérhetőség, modul-ellenőrzés, goToChapter-sorrend; figyelmeztetés: átfedés, árnyékolt interakció; a `tools/validate-adventure` bekötése a fejezetes könyvekkel az E8-ban) Hivatkozás-validátor (helyszín, objektum, tárgy, nyom, hotspot-koordináta a kép határain belül).
- [x] **E5.2** (`src/engine/host/solver.ts`: BFS a gazda akcióin; tanúút, `stuck`, `inconclusive`; a próbát több rng-mintával mindkét ágon bejárja; az óra és a határidők a gazdával együtt kerülnek a lenyomatba; az „unreachable” jelentés és a CLI hátra) Állapottér-kereső megoldó: megoldhatóság, elérhetetlen elemek, elakadási állapotok.
- [x] **E5.3** A `validate:adventure` és a `simulate` kombinált könyvekre. A publikálás bukik, ha a megoldó elakadást talál.

### E6 – UI

- [x] **E6.1** (`App.tsx` 835 → 656 sor, viselkedésváltozás nélkül: a karakterválasztó a `src/ui/screens/HeroSelectScreen.tsx`-be, a játék közbeni olvasóoszlop (jelenet/befejezés, oldalsáv, haladás) a `src/ui/screens/StoryReadingColumn.tsx`-be került; az `App` az állapotot és a mentést tartja, a `gameReducer` változatlan, mert a story út állapotgépe külön marad a fejezetes `CombinedGame` hostjától) `App.tsx` és `gameReducer` szétbontása: közös játékos-héj + `StoryView`.
- [x] **E6.2** (`explorationView` nézetmodell + `src/ui/explore/ExplorationPlayer.tsx`, csak a fejlesztői `#/dev/proba` útvonalon bekötve; az `App.tsx` szétbontása (E6.1) még hátra) `ExplorationView`: kép hotspotokkal, felvillantás, „Mit látok itt?” lista.
- [x] **E6.3** (alap: igepanel, használat, kombinálás a tárgylistában) Interakciós panel, tárgy kézbe vétele, kombinálás a tárgylistában.
- [x] **E6.4** (szám/szöveg mező + súgó; a sorrend-típus szimbólum-gombokkal, Töröl/Újra/Megad; az Android Vissza az objektumpanelt zárja be először) Feladványpanel (szám, szöveg, sorrend), Android vissza gomb.
- [x] **E6.5** (vizuális minitérkép a `map` koordinátákból + állapotlista) Minitérkép és óra a HUD-ban.
- [x] **E6.6** (`#/dev/proba?overlay`) Fejlesztői hotspot-fedvény.
- [x] **E6.7** (a felfedezős nézet: álló egy oszlop, fekvő telefon és tablet két oszlop, safe-area; e2e 844×390 és 1194×834) Álló telefon, fekvő telefon és tablet ([PLAN_UI.md](PLAN_UI.md) F5 szerint).

### E7 – Próbaszoba

- [x] **E7.1** (kész és a polcon is megnyitható DEV buildben: `?devbooks` vagy `localStorage kalandjatek:dev-books=1`) `adventures/_proba-szoba/` a 7. pont szerint, a megoldó szerint megoldható és elakadásmentes.
- [x] **E7.2** (a fejlesztői útvonalon: `tests/e2e/exploration.spec.ts`; a v1 mentés betöltése a régi appban változatlan teszt) Playwright: teljes végigjátszás; hibás kód; mentés és betöltés a szoba közepén; visszatérés a szobába (állapot megmarad); lejárt óra; v1 mentés betöltése egy régi könyvben.

### E8 – Terjesztés és védelem

- [x] **E8.1** `bookEngineVersion = 2` (az app lejátssza a fejezetes könyveket); a csak story könyvek `minEngineVersion`-je változatlanul 1 (`storyBookEngineVersion`), a `chapters.json`-os könyvé 2 (`combinedBookEngineVersion`). A publikáló eszköz kiadja a fejezetes könyvet (az `answers.json` soha nem kerül a csomagba), a ZIP-import visszaolvassa (`importAdventure` → `parseCombinedAdventure`), az `exploration` motor játszhatónak számít.
- [x] **E8.2** (`assertPlayableChapters`: ismeretlen vagy még nem játszható motornál „frissítsd az alkalmazást”) ZIP-import: érthető hiba ismeretlen motornál (a `chapters.json` fejezetei `engine` mezője alapján).
- [x] **E8.3** (a Stúdió a fejezetes könyv megnyitásakor érthető jelzést ad, és nem nyitja meg szerkesztésre) Stúdió: kombinált könyv csak olvasásra, jelzéssel. (Korábban részben: az import most érthető hibával elutasítja a fejezetes csomagot, így a Stúdió nem tudja elrontani; az olvasásra megnyitás hátra.)
- [x] **E8.4** (katalógus-glob kizárás, bizonyítva build-del; teszt) A `_` előtagú könyvek kizárása a katalógusból és az Android-csomagból, teszttel.
- [x] **E8.5** A polc „Felfedezős kaland” típuscímkét mutat a fejezetes könyveken (`CatalogEntry.combined`), és a Súgóban új „Felfedezős kalandok” téma van (HU + EN: játék, idő, mentés).

## 10. Nyitott kérdések

1. **Helyszínképek formátuma:** a felfedezős helyszínekhez maradjon a 16:9, vagy legyen álló, illetve négyzetes kép, ami álló telefonon jobban kitölti a képernyőt?
2. **Hotspot-felvillantás:** legyen mindig elérhető, könyvenként kapcsolható, vagy kerüljön valamibe (pl. időbe)?
3. **Próbaszoba témája:** semleges (dolgozószoba), vagy egy meglévő könyv világához kötődjön, hogy később valódi fejezet lehessen belőle?
