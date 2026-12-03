# Kalandpolc – UI- és optimalizálási terv

Rögzítve: 2026-12-02. Státusz: **elfogadva, megvalósításra vár.**

> Látványterv (Design canvas): https://claude.ai/artifact/KArUpSX7huPpmGcr96n4F9
> A képernyőkre a terv `[Dn]` jelöléssel hivatkozik (pl. `[D2]` = 2 · Kockadobás pillanata).

## 0. Rögzített döntések

| Téma           | Döntés                                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Célplatform    | Natív Android-app (Capacitor), PWA másodlagos. **Asztali nézetre nem tervezünk.**                                                          |
| Tájolás        | Álló telefon az alap. Elforgatott telefonra és tabletre (álló és fekvő) külön elrendezés készül.                                           |
| Alsó navigáció | Marad a három fül: **Kalandpolc · Folytatás · Beállítások**. A Folytatás nem költözik a polcra.                                            |
| Polc           | A borítókon csak kis állapotjelzők jelennek meg, a polc nem kap nagy „Folytatom” kártyát.                                                  |
| Kockadobás     | Alulról felcsúszó panel nagy kockákkal, célszámmal és esélysávval `[D2]`.                                                                  |
| Stílus         | A meglévő „comic” paletta és a `comic.css` változói maradnak. Új színt csak a hozzáférhetőség miatt vezetünk be.                           |
| Módszertan     | Mint a `PLAN.md`-ben: spec → bukó teszt → implementáció → refaktor.                                                                        |
| Súgó           | Az `AGENTS.md` szerint minden felhasználói változás ugyanabban a PR-ben frissíti a `src/platform/helpContent.ts` magyar és angol szövegét. |

## 1. Fázisok áttekintése

| Fázis | Tartalom                                                                           | Kockázat | Javasolt PR-ek |
| ----- | ---------------------------------------------------------------------------------- | -------- | -------------- |
| F1    | Hibajavítások (vissza gomb, mentéstörlés, kontraszt, mozgáscsökkentés) ✅          | alacsony | 2–3            |
| F2    | Teljesítmény (képkeret, képtömörítés, lazy betöltés, `Platform.tsx` bontása) ✅/⏳ | közepes  | 3              |
| F3    | Játékképernyő (HUD, próbacímke, kockapanel, mentések)                              | közepes  | 3              |
| F4    | Polc, Folytatás, hősválasztás, befejezés, Napló                                    | közepes  | 3–4            |
| F5    | Fekvő telefon és tablet                                                            | közepes  | 2              |
| F6    | Apróságok (haptika, billentyűk, gyors betűméret)                                   | alacsony | 1–2            |

Sorrend: F1 → F2 → F3 → F4 → F5 → F6. Az F5 az F2.4 (`Platform.tsx` bontása) után a legegyszerűbb.

---

## F1 – Hibajavítások

### U1. Vissza gomb (Android és böngésző) ✅ kész (a böngészős / PWA réteg a `useBrowserBack()` hookkal)

**Javítás (korrekció):** a terv korábbi változata tévesen azt állította, hogy a kód az Android vissza gombot egyáltalán nem kezeli. Valójában a `MainActivity.java` a `kalandpolc:android-back` JS-eseményt küldi, a `Platform.tsx` pedig kezeli (`dialog[open]`, `button[data-android-back]`). A valódi hiány csak a Mentések ablak volt, mert az nem natív `<dialog>`: vissza gombra a játék bezárult, az ablak nyitva maradt. Ezért `@capacitor/app` és külön history-réteg Androidra nem kell.

**Kész (feat/ui-f1-fixes):**

- ✅ `[data-android-back-layer]` jelölő a nem `<dialog>` rétegekre; a `Platform.tsx` ilyenkor nem lép vissza, a réteg maga kezeli.
- ✅ A Mentések ablak a vissza eseményre előbb a törlés-megerősítést, aztán magát az ablakot zárja.
- ✅ Android e2e (`tests/android-content/android-back.spec.ts`): jelenet → vissza → adatlap → vissza → polc; nyitott Mentések / megerősítés → vissza.
- ✅ Súgó (HU+EN) frissítve.

**Kész:** böngészős / PWA réteg: `src/platform/useBrowserBack.ts` – minden nyitott réteg (adatlap, beállítások, kaland, nem-polc fül) egy előzményt kap (`pushState`), a `popstate` ugyanazt a kezelőt hívja, mint az Android vissza. Androidon nem fut. Teszt: `tests/e2e/browser-back.spec.ts`.

### U2. Mentés törlésének megerősítése – ✅ kész

A `SaveLoadModal.tsx` Törlés gombja inline megerősítést kér („Biztosan törlöd ezt a mentést?”, Mentés törlése / Mégse), a fókusz a Mégse gombra kerül, az Escape és az Android vissza előbb a megerősítést zárja. RTL-tesztek és Súgó (HU+EN) kész.

### U3. Kockadobás-sáv kontrasztja – ✅ kész

A `.dice-banner` explicit `color: var(--text)` értéket kapott (mért kontraszt 1,69:1 volt). Új e2e teszt (`gameplay.spec.ts`, F9.5b) számolja a WCAG-kontrasztot, és legalább 4,5:1-et követel. Az ikon + szöveg a sikerhez/kudarchoz az U11 kockapanelben marad.

### U4. Mozgáscsökkentés – ✅ kész

Globális `@media (prefers-reduced-motion: reduce)` blokk a `styles.css` végén (animáció és átmenet gyakorlatilag kikapcsolva, görgetés azonnali). Az U11 előfeltétele teljesült.

---

## F2 – Teljesítmény és karbantarthatóság

### U5. Jelenetkép keretaránya – ✅ kész (a `focus` mezővel)

> Kész: 16:9 + `cover` a comic témában. Kész: az `illustrations.json` bejegyzéseinek opcionális `focus` mezője (pl. `"center top"`, csak kulcsszavak és százalékok) → `object-position`; a szerkesztő exportja is megőrzi.

**Probléma:** `src/platform/comic.css` kb. 1112–1119. sor: `.scene-card__illustration img { aspect-ratio: 4 / 3; object-fit: contain; }`. A képek 16:9-esek (1376 × 768/774, lásd `docs/art-style-guide.md`), ezért a kép felett és alatt sötét sáv marad, a keret kb. negyede kárba megy.

**Megoldás:** `aspect-ratio: 16 / 9; object-fit: cover;`. A nem 16:9-es egyedi (importált) képeknél a `cover` vághat, ezt az `illustrations.json` opcionális `focus` mezője (pl. `"center top"`) kezeli → `object-position`.

**Elfogadás:** a meglévő `illustrations.test.ts` zöld. Vizuális ellenőrzés 390 × 844-en: nincs sáv a kép körül.

### U6. Képek tömörítése és méretváltozatai – ⏳ eszköz kész, a képek átalakítása kiadási döntésre vár

> Kész: `tools/optimize-images.ts` (`npm run optimize:images -- [--write] [könyv]`; `--write` nélkül csak jelent). Mérés: Csendes Jel és A háromszöri ellopott óra képei 18,1 MB → 2,6 MB (−85%); a másik két könyv képei már WebP-k, újrakódolva csak kb. 20%-ot spórolnának. Nincs kész: az átalakítás lefuttatása és a `srcset`. Ok: a könyv képeinek cseréje megváltoztatja a kiadás digestjét, így a `content/android-books.json` pillanatkép nem egyezik, és új kiadást kell publikálni (`docs/android-book-publication.md`). Egy kiadásonként egyszer, a publikálás előtt futtatandó. A `srcset` a 1376 px-es WebP mellett nem sokat adna.

**Mért állapot:** a `vite build` után a `dist/` 38 MB, a jelenetképek 700–900 KB-os JPEG-ek (`adventures/*/images`, összesen kb. 36 MB).

**Megoldás:**

1. Új build-eszköz: `tools/optimize-images.ts` (`sharp`, devDependency). Minden `adventures/*/images/*.jpg`-ből két változat készül: `-960.webp` és `-1376.webp`, minőség kb. 78. Az eredeti a repóban marad, a buildbe csak a WebP kerül.
2. `catalogSources.ts` / `SceneView.tsx`: `<img srcset="…-960.webp 960w, …-1376.webp 1376w" sizes="(orientation: landscape) 50vw, 100vw">`.
3. A `tools/publish-book.ts` és a `tools/prepare-android-books.ts` a letölthető könyvcsomagba is a WebP-változatokat teszi, így kisebb lesz a `downloadBytes`.
4. Az Android WebView (Chrome 105+, lásd `android:sync`) támogatja a WebP-et, külön tartalék formátum nem kell.

**Cél:** a `dist/` és a könyvcsomagok mérete legalább 60%-kal kisebb. A `tests/unit/bookPublication.test.ts` kiegészül egy méretkorláttal.

### U7. Lazy betöltés – ✅ kész, a cél részben teljesült

> Kész: `React.lazy` a Beállítások, Súgó, Szerkesztő, Karaktertár, Mentéskezelő és Android-frissítés képernyőkre; az offline gyorsítótár (`offlineBooks.ts`) a lazy csomagokat is eltárolja; a `verify-build-base.mjs` 130 KB gzip küszöböt ellenőriz. Mért eredmény: a fő JS 161 → 114 KB gzip. A 100 KB cél nem teljesült, mert a `packages.ts` (`fflate`) induláskor is kell; ez külön, nagyobb átalakítás.

**Mért állapot:** az `index-*.js` 511 KB (gzip 161 KB), egyetlen darabban. A `Platform.tsx` statikusan importálja az `AdventureEditor`, `SettingsPage`, `ProfileLibrary`, `BackupPanel`, `HelpGuide` és `AndroidUpdates` komponenst.

**Megoldás:** `React.lazy` + `Suspense` ezekre, valamint az `fflate`-et használó import/export útvonalra. A `zod` a mentésellenőrzés miatt a fő csomagban marad.

**Cél:** a fő JS gzip mérete 100 KB alatt. A `vite build` kimenetét a CI egy egyszerű küszöbbel ellenőrzi (`tools/verify-build-base.mjs` bővítése).

### U8. `Platform.tsx` bontása ✅ kész a megvalósított bontással (a teljes `usePlatformNavigation()` szándékosan elmarad: a `navigate()` 10 állapotot nulláz és a görgetés-visszaállítással függ össze, a nyereség kisebb a kockázatnál; a böngészős vissza külön `useBrowserBack()`)

> Kész (viselkedésváltozás nélkül, a meglévő tesztek változtatás nélkül zöldek): `Platform.tsx` 779 → 513 sor. `useCatalog()` (`useCatalog.ts`: beépített, távoli és importált könyvek, archív kiadások, betöltés), `useAdventureProgress()` (`useAdventureProgress.ts`), képernyőnként külön komponens a `src/platform/screens/` alatt: `ShelfScreen`, `ResumeScreen`, `BookDetailsScreen`, `StudioScreen`. Kész: az Android vissza-kezelő `useAndroidBack()` hookba (`useAndroidBack.ts`) kiemelve, viselkedésváltozás nélkül (android-content és e2e tesztek zöldek); `Platform.tsx` 541 → 525 sor. Nincs kész: a teljes `usePlatformNavigation()` (`section`, aktív könyv, modális ablakok), mert szorosan összefügg a görgetés-visszaállítással és a `navigate()` mellékhatásaival; a további kiemelés már több kockázatot hozna, mint amennyi olvashatóságot nyer.

**Probléma:** 768 sor, kb. 35 `useState`, a navigáció, a katalógus, a mentések és a modális ablakok egy komponensben vannak.

**Megoldás (viselkedésváltozás nélküli refaktor):**

- `usePlatformNavigation()` (U1-gyel együtt): `section`, aktív könyv, adatlap, modális ablakok.
- `useCatalog()`: beépített, távoli és importált könyvek, archív kiadások, letöltési állapot.
- `useAdventureProgress()`: a mostani `adventureProgress()` és a `saved` állapot.
- Képernyőnként külön komponens: `ShelfScreen`, `ResumeScreen`, `BookDetailsScreen`, `SettingsScreen`.

**Elfogadás:** minden meglévő unit- és e2e-teszt változtatás nélkül zöld (`npm run test:all`).

---

## F3 – Játékképernyő

### U9. Állapotsáv a jelenet tetején `[D1]` ✅ kész (az olvasó fejléce rögzített és áttetsző, a haladássáv alatta tapad; a Térkép gomb szándékosan a jelenet felett marad gyors elérésként, a Napló Térkép füle mellett)

> Kész: `GameHud` a kép alatt (Életerő sávval és `aktuális / max`, Szerencse, képességkártya Kész / Elhasználva), koppintásra megnyílik a Napló Karakter füle; tesztek, Súgó (HU+EN). Kész: a rögzített (sticky) haladáskártya tömörítve (a fejezet és a darabszám egy sorban, vékonyabb sáv, kisebb Térkép gomb; 390 px-en kb. 40 px-szel több olvasótér). Nincs kész, szándékosan: a teljes szélességű kép áttetsző fejléccel és a Térkép Naplóba költöztetése, mert a Napló Térkép füle már létezik, a jelenet feletti Térkép gomb pedig a gyors elérés; a Súgó, a tesztek és a szokás ehhez kötődik, a nyereség pedig kicsi.

A kép alatt egy sor: **Életerő** (sáv + `aktuális / max`), **Szerencse**, **Képességkártya** (Kész / Elhasználva). Koppintásra megnyílik a Napló Karakter füle. A HUD a `CharacterSheet` adataiból dolgozik, új állapot nem kell.

A jelenet felső része: a kép teljes szélességű, a fejléc (vissza, cím, Napló) áttetsző sávként rajta van, alatta vékony haladássáv (`Felfedezett jelenetek`). A mostani nagy „Érkezés / Térkép” kártya összezsugorodik, a Térkép a Naplóba költözik.

### U10. Próbacímke a választásokon `[D1]` – ✅ kész (a zárolt választások nélkül)

> Kész: `checkTarget()` és `successProbability()` a `src/engine/core/checks.ts`-ben (a dobás ugyanazt a célszámot használja), a címke („Reflex-próba · 2d6 ≤ 9 · kb. 83% esély”) a `SceneView`-ban, tesztek, Súgó (HU+EN). Kész: `manifest.showLockedChoices` (opcionális, alapból kikapcsolt; egy könyv manifestjében kapcsolható be), `getLockedChoices()` az engine-ben és `describeCondition()` a feltétel rövid, jelzőknél spoilermentes leírásához. Egyik beépített könyv manifestje sem kapcsolja be.

Ha egy választás `checkedChoiceSchema` típusú, a gomb alatt egy címke jelenik meg: `<Tulajdonság>-próba · 2d6 ≤ <célszám> · kb. <p>% esély`.

- A célszám ugyanabból a számításból jön, mint a dobásé (`src/engine/core/checks.ts`). Új tiszta függvény: `successProbability(target: number): number` a 2d6 eloszlására (`checks.test.ts`: 2 → 1/36, 7 → 21/36, 12 → 1).
- A nem teljesülő feltételű választások most rejtve maradnak (`getAvailableChoices`). Ezek megjelenítése **opcionális, könyvenként bekapcsolható** (`manifest.showLockedChoices`, alapértéke `false`), mert spoilerezhet. Bekapcsolva szaggatott keretes, nem kattintható gomb, a feltétel szöveges leírásával.

### U11. Kockadobás-panel `[D2]` – ✅ kész (a kártyás újradobás gomb nélkül)

> Kész: `DiceRollPanel` (natív modális `<dialog>`, alulról felcsúszó), két kocka, összeg, célszám a módosítók felbontásával, Siker/Kudarc ikonnal, esélysáv, „Tovább a történetben”, ~600 ms gurulás (`prefers-reduced-motion` mellett nincs), az `aria-live` státusz megmaradt; a `DiceRollBanner` megszűnt. Escape és Android vissza is bezárja. Tesztek: RTL és e2e (`choose()` segéd, ami a nyitott panelt előbb bezárja), Súgó (HU+EN). Kész: az utólagos „Kártya: … – újradobás” gomb a panelen (a `timeline` utolsó próbalépéséből újrajátssza a dobást a kártyával, ezért nem kellett motorváltozás; `REROLL_WITH_CARD` a `gameReducer`-ben). A dobás már a kártya kiválasztásakor (`useCard`) lefut, az utólagos újradobáshoz motorváltozás kellene (az előző állapot visszaállítása), ezért külön döntés.

A `DiceRollBanner` helyére alulról felcsúszó panel (`role="dialog"`, `aria-modal`, fókuszcsapda):

- két nagy kocka a tényleges értékekkel, összeg, célszám, a módosítók felbontásával (`8 + 2 felszerelés`);
- Siker / Kudarc felirat, ikon is (nem csak szín);
- esélysáv: a sikeres tartomány és a valószínűség;
- kudarcnál, ha a képességkártya `reroll` vagy `autoSuccess` és még elérhető: „Gyors reakció – újradobás” gomb a panelen;
- „Tovább a történetben” bezárja a panelt, a jelenet szövege mögötte már frissült.
- Animáció: kb. 600 ms gurulás, `prefers-reduced-motion` mellett nincs (U4).
- Az `aria-live` bejelentés megmarad („Reflex-próba: siker, 6 + 4 = 10, célszám 10”).

**Tesztek:** RTL a sikerre, a kudarcra, a kártyás újradobásra és az automatikus sikerre. Az e2e-tesztek a `role="status"` helyett a panel dialógusát keresik.

### U12. Mentések áthelyezése és frissítése `[D8]` – ✅ kész

> Kész: a „Mentések” gomb a játék fejlécében (a választások alatti „Mentés / Betöltés” gomb megszűnt, a Napló Jegyzetek fülén is „Mentések”), az ablak neve „Mentések”, az Automentés „legutóbbi” címkével, bélyegkép (a mentés jelenetének illusztrációja, a `SaveSlotSummary.nodeId` a mentett állapotból jön, tárolási formátum nem változott), relatív idő, üres helyen „Mentés ide: <jelenet>”; tesztek és Súgó (HU+EN). Nem külön alsó panel, hanem a meglévő modális ablak korszerűsítve.

- A „Mentés / Betöltés” gomb a választások alól a fejlécbe (vagy a Napló menüjébe) kerül, és a neve „Mentések” lesz.
- A Mentések alsó panel: Automentés felül „legutóbbi” címkével, alatta a 3 kézi hely a jelenet bélyegképével, helyszínével és relatív idejével; üres helynél „Mentés ide: <jelenet>”. A törlés az U2 szerint.
- A bélyegkép a jelenet meglévő illusztrációja (`resolveIllustration(nodeId)`), új adat nem kell.

---

## F4 – Polc, Folytatás, hősválasztás, befejezés

### U13. Borító-állapotsáv a polcon `[D3]` `[D4c]` – ⏳ részben kész

> Kész: a borító alján „Letölthető · 5,4 MB” sáv felhő/letöltés ikonnal és halványabb borítóval, „Folyamatban” sáv narancs szegéllyel a félbehagyott játékú könyvön; a régi jobb felső ikon megszűnt, az `aria-describedby` a sávra mutat; Súgó (HU+EN) és android-content teszt frissítve. Kész: bal felső „Új” címke azon a könyvön, amelynek nincs rögzített befejezése és nincs folyamatban lévő játéka (az „N / M befejezés” változat nincs meg, mert a polc nem ismeri a könyv befejezéseinek számát). Megjegyzés: a letöltés csak a könyv adatlapjáról indul, és ott a haladássáv már látszik (`Platform.tsx`: `downloadedBytes`), a polc közben nem látható, ezért a borítós „Letöltés… 62%” állapot nem szükséges. Nincs kész (és nem is kell): a letöltés közbeni „Letöltés… 62%” állapot (a letöltés állapota most csak az adatlapon él, közös állapot kellene), a folyamatban lévő játék arányos haladássávja (a polcnak nincs meg a könyv jelenetszáma) és a bal felső „Új” / „N / M befejezés” címke.

A borító alján egy állapotsáv, amiben **egyszerre csak egy** állapot látszik, ebben a sorrendben:

| Állapot                | Megjelenés                                                    | Adatforrás                                                          |
| ---------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------- |
| Letölthető             | felhő ikon + „Letölthető · 5,4 MB”, a borító kissé halványabb | `entry.offlineAvailable()` = false és `entry.downloadBytes`         |
| Letöltés folyamatban   | „Letöltés… 62%” + haladássáv                                  | `entry.download(onProgress)` haladása (közös állapot az adatlappal) |
| Folyamatban lévő játék | narancs haladássáv alul                                       | `adventureProgress()` → `unfinished` + felfedezett jelenetek aránya |
| Letöltött, nem kezdett | nincs sáv                                                     | –                                                                   |

A bal felső sarokba csak egy címke kerül: „Új” (még nem nyitott könyv) vagy „N / M befejezés” (`readDiscoveries`).

- A mostani jobb felső `book-cover__download` ikon (`Bookshelf.tsx`, `comic.css` kb. 804. sor) megszűnik, mert a sáv kiváltja. Az `aria-describedby` a sáv szövegére mutat.
- Webes buildben (nem Android) a letöltési állapot nem jelenik meg, ahogy most sem.

**Súgó:** a `helpContent.ts` 128. sor körüli bekezdését át kell írni („a borító jobb felső sarkában lévő letöltés ikon” → „a borító alján a Letölthető sáv”).

### U14. Folytatás fül `[D5]` és jelvény `[D3]` ✅ kész (a legutóbbi kártyán jelenetkép, hős portré és „Legutóbb:” sor, ha a könyv már az eszközön van; a „Mentések” gomb a kártyán nem készült el, a Betöltés a könyv adatlapján van)

> Kész: a Folytatás ikonon a félbehagyott kalandok száma (képernyőolvasónak rejtett szám + leírás), a kártyákon „jelenet · mentéstípus · relatív idő” sor; Súgó (HU+EN). Kész: a kártyán a hős neve, életereje és a bejárt jelenetek száma, a legutóbbi kaland „Legutóbbi” címkét kap. Három vagy több folyamatban lévő kalandnál a legutóbbi teljes szélességű, kétsoros kártyát kap. Nincs kész (és a polc szintjén nem is megoldható): jelenetkép, hős portré és „Legutóbb:” választás a kártyán, mert ehhez a könyv tartalmát be kellene tölteni a Folytatás fül megnyitásakor; a Mentések gomb a kártyán. Az üres állapot ajánlása (a legrövidebb, még nem kezdett beépített könyv „Kezdés” gombbal) kész.

- Az alsó menü Folytatás ikonján egy szám mutatja, hány félbehagyott kaland van (0-nál nincs jelvény).
- A Folytatás fül felső kártyája a legutóbbi kaland: az aktuális jelenet képe és címe, a mentés relatív ideje és típusa, a hős portréja, neve és életereje, egy „Legutóbb:” sor az utolsó választás szövegével (`state.route.nodeIds` utolsó két eleméből és a választás szövegéből), haladás (jelenetek, befejezések), valamint **Folytatom** és **Mentések** gomb. Az „Offline elérhető” jelzés megmarad.
- Alatta kisebb sorokban a többi félbehagyott kaland.
- Üres állapot: a „Nincs folyamatban lévő kalandod” mellé ajánlás: a legrövidebb, még nem kezdett, letöltött könyv kártyája egy „Kezdés” gombbal.

### U15. Hősválasztás `[D6]` ✅ kész (nagy portré a kiválasztott hősnél; a gomb „Kaland indítása – <név>” alakú, ragozás nélkül)

> Kész: a tördelt statsor helyett tulajdonságonként érték + sáv (0–12), Súgó (HU+EN). A „Kaland indítása” gomb már korábban is rögzített helyen volt. Kész: a választott hős teljes kártyája (sávok, képességleírás), a többi hős egy sorban a két legerősebb tulajdonsággal. Nincs kész: külön nagy portré-elrendezés, a hős nevével bővített indítógomb (magyar ragozás miatt külön döntés).

- A választott hős nagy kártyán jelenik meg: portré, név, szerep, a négy tulajdonság értéke sávval (0–12), a képességkártya leírása.
- A többi hős egy-egy sorban, a két legerősebb tulajdonság címkéjével. Koppintásra ő lesz a kiválasztott.
- A „Kaland indítása <név>val/vel” gomb lent fix helyen marad, nem kell érte görgetni.
- A mostani tördelt statsor (`Életerő 12 · Reflex 7 · …`) megszűnik.

### U16. Befejezés összegzővel `[D7]` ✅ kész (összegző blokk a `timeline`-ból, megtalált befejezések rács, „Új játék ugyanezzel a hőssel” és „Vissza az elágazáshoz” gomb; **nincs `checkLog` és mentési verzióemelés**, mert a `timeline` már tárolja a próbák kimenetelét)

- Fejléc: a befejezés képe, típusa (pl. túlélés, halál), címe.
- **Megtalált befejezések:** N / M rács, a még nem megtalált befejezések „?” jellel. Forrás: `readDiscoveries(bookId)` és a könyv `ending` csomópontjai, új tárolás nem kell.
- Statisztika: felfedezett jelenetek / összes, végső életerő, sikeres próbák aránya.
  - A próbák száma **új adat**: a `GameState` kap egy `checkLog` mezőt (`{ stat, success }[]`). Ehhez a `serialization.ts`-ben verzióemelés és migráció kell (a régi mentésekben a mező üres), és teszt a `serialization.test.ts`-ben.
- „Elágazás, ahol másképp is dönthettél”: a route-ban az utolsó olyan jelenet, ahol volt még be nem járt választás.
- Gombok: „Új játék – ugyanezzel a hőssel”, „Vissza az elágazáshoz” (a megfelelő checkpointból tölt be, ha van), „Kalandpolc”.

### U17. Napló → Térkép nézetváltó – ✅ kész (`aria-pressed` gombokkal)

> Kész: egysoros, egymáshoz tapadó váltó rövid címkékkel (Lista / Gráf / Helyszínek), a kiválasztott nézet narancs háttérrel; a hozzáférhető nevek (Útvonallista, Útvonalgráf, Helyszíntérkép) változatlanok, ezért a Súgó és a tesztek is. A `role="radiogroup"` nem készült el, a csoport `aria-pressed` gombokkal marad.

Az „Útvonallista / Útvonalgráf / Helyszíntérkép” gombok 390 px-en két sorba törnek. Ezek helyére egysoros, egymáshoz tapadó választógombok jönnek, rövidebb címkékkel (Lista / Gráf / Térkép), `role="radiogroup"`.

---

## F5 – Elforgatott telefon és tablet

### U18. Fekvő telefon `[D4a]` ✅ kész (a gombok rövid felirata rejtett, de elérhető; a kockapanel max. 26 rem)

**Mért állapot:** az `AndroidManifest.xml` nem rögzíti a tájolást, és nincs fekvő elrendezés. Elforgatva a fejléc és az alsó menüsor együtt kb. 136 px-t foglal el a 390 px-ből.

**Feltétel:** `@media (orientation: landscape) and (max-height: 540px)`.

- Az alsó navigáció helyére **bal oldali menüsáv** kerül (64 px, csak ikonok + `aria-label`), a jelenetnél vissza / Napló / Térkép / Mentések.
- A jelenet két oszlopos: bal oldalt a kép teljes magasságban, rajta az állapotsáv (U9), jobb oldalt a szöveg és alatta a választások egymás mellett.
- `env(safe-area-inset-left/right)` a kivágás felőli oldalon.
- A kockapanel (U11) fekve középre igazított lap, max. 420 px széles.

### U19. Tablet `[D4b]` `[D4c]` ✅ kész (menüsáv, kétoszlopos fekvő jelenet, jobb oldali karakterlap és felszerelés sáv fekvő táblagépen, álló olvasási szélesség; az albumrácsos polc 800 px-től 4 oszlopos)

**Feltétel:** `@media (min-width: 840px)` (a meglévő 840 px-es töréspont, `docs/ui-spec.md`).

- **Fekvő tablet:** bal oldali menüsáv felirattal (80 px). A jelenetnél kép és szöveg egymás mellett egy kártyán, jobb oldalon fixen a karakterlap, a felszerelés és az útvonal (280 px) – a Napló gomb itt el is hagyható.
- **Álló tablet:** a polc 4 oszlopos, az alsó menüsor marad. A jelenet egy oszlopban marad, de a kép max. 720 px széles és középre kerül.
- A szövegsor hossza legfeljebb kb. 70 karakter (`max-width: 38rem` a szövegdobozon).

**Tesztek:** Playwright-projektek a `playwright.config.ts`-ben a következő méretekkel: 390 × 844, 844 × 390, 834 × 1194, 1194 × 834. Mindegyiken lefut a polc → könyv → jelenet → Napló útvonal, és ellenőrzi, hogy a választások és a navigáció görgetés nélkül láthatók-e.

---

## F6 – Apróságok

- ✅ **U20. Haptika** (`@capacitor/haptics`, `cap update` lefuttatva, Android gradle fájlok frissítve; kézi teszt emulátoron/telefonon még hátravan): `@capacitor/haptics` – rövid rezgés a kockadobás eredményénél (siker: könnyű, kudarc: közepes). Beállításokban kikapcsolható; webes buildben nincs.
- ✅ **U21. Billentyűk** (1–9 és Enter kész, az Esc a natív `<dialog>` paneleknél eleve működik): csatlakoztatott billentyűzetnél (tablet) 1–9 a választásokhoz, Enter a „Tovább”-hoz, Esc a panelek bezárásához. Csak a játékképernyőn aktív, és szövegmezőben nem.
- ✅ **U22. Gyors betűméret:** a Napló menüjéből A− / A+ a meglévő `readingSize` beállításhoz, nem kell érte a Beállításokba menni.

---

## 2. Ellenőrzés minden PR-ben

1. `npm run test:all` (typecheck, lint, unit, e2e) zöld.
2. A `src/platform/helpContent.ts` magyar és angol szövege frissítve; **Beállítások → Súgó** megnyitva és összevetve, mobilon is.
3. Az érintett képernyők képernyőképe a PR leírásában, a 4 méretben (lásd U19).
4. Android-érintettségnél (U1, U13, U18, U20) próba-APK az `android-prototype.yml` workflow-val, és kézi teszt emulátoron.
5. Mentésformátum-változásnál (U16) a régi mentés betöltése tesztelve (`tests/e2e/legacySave.ts` minta).

## 3. Nyitott kérdések

- **U10:** melyik könyvben legyen bekapcsolva a zárolt választások megjelenítése (alapból mindenhol ki)?
- **U16:** a „Vissza az elágazáshoz” csak akkor jelenjen meg, ha van ottani mentés, vagy minden futás kapjon automatikus checkpointot az elágazásoknál?
- **U6:** a Git-repóban maradjanak-e az eredeti JPEG-ek, vagy csak a WebP-változatok?
