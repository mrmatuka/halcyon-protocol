# Próbaszoba vázlata (E0.4)

Forrás: [PLAN_ENGINE.md](../PLAN_ENGINE.md) 7. pont, [exploration-spec.md](exploration-spec.md), [engine-architecture.md](engine-architecture.md). **Specifikáció, nem implementáció.** A tartalom az E7.1-ben készül.

Jelölések: **[D]** = tervezői döntés, módosítható. **[Nyitott]** = a projektgazdának kell döntenie.

## 1. Cél és korlátok

A próbaszoba **nem játék**, hanem a motor bizonyítéka. Minden exploration-mechanikát és a fejezetváltást legalább egyszer érintenie kell, rövid legyen (egy végigjátszás kb. 10 perc a játékban, 3 perc kézzel), és a validátor és a megoldó szerint **megoldható és elakadásmentes** legyen.

- Könyvazonosító és könyvtár: `adventures/_proba-szoba/`. A `_` előtag kizárja a katalógusból, a polcról és az Android-csomagból (E8.4, teszttel). Csak fejlesztői build (`import.meta.env.DEV`) és a tesztek érik el.
- **[D]** A téma **semleges**: egy elhagyott dolgozószoba, titkos kamrával. A világ nem kötődik meglévő könyvhöz, ezért nem kell kánonra ügyelni, és a tartalom bármikor eldobható. **[Nyitott]** Ha később egy meglévő könyv világához kötődő szobát szeretnél, a szerkezet változatlanul átvihető.
- A képek **helyőrzők** (szürke háttér, a hotspotok kerete és neve ráfestve), amelyeket egy szkript (`tools/make-proba-images.ts`) állít elő. A hotspot-koordináták tehát a kép tartalmához igazodnak, és a kép újragenerálható.
- A szöveg magyar (`hu`), az `en` hiányzik a legtöbb helyen: ez **szándékos**, a nyelvi tartalék viselkedését is teszteli.

## 2. Szerkezet (kombinált könyv)

```
bevezeto (story)  ──▶  szoba (exploration)  ──▶  vege (story)
 2 csomópont             2 helyszín                2 befejezés
```

| Fejezet    | Motor       | Tartalom                                                                                                                                                           |
| ---------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `bevezeto` | story       | `bejarat` (jelenet): a hős belép az elhagyott házba. `bevagodik` (jelenet): az ajtó becsapódik mögötte, a választás a szobába visz (`chapter:szoba#dolgozoszoba`). |
| `szoba`    | exploration | `dolgozoszoba` (kezdő), `kamra` (titkos).                                                                                                                          |
| `vege`     | story       | `szabadulas` (befejezés, `victory`), `idovege` (befejezés, `death`: az éjfél lejárt).                                                                              |

A halál-befejezés a könyv `deathEndingId`-ja (`idovege`), amelyre az életerő 0-ra csökkenése is irányít.

**Manifest:** `characterMode: "preset"`, egy hős (`proba_hos`: Kitartás 7, Reflex 7, Technika 7, Szerencse 7, életerő 5), egy kártya. Óra modul: `start: 23:00`, `display: "hhmm"`, határidő: `24:00` → `goToChapter vege#idovege`.

## 3. Térkép

```
 dolgozoszoba ──[titkos ajtó: rejtett, sötét]──▶ kamra
```

A `kamra` a `konyvespolc` elhúzásáig **ismeretlen** (nincs a térképen), utána **ismert**, a zseblámpáig **zárt** (`locked`), a bejárásig **látogatott**, bent **aktuális**.

## 4. Tárgyak, nyomok, számlálók

| Azonosító          | Típus | Honnan                           | Mire jó                                    |
| ------------------ | ----- | -------------------------------- | ------------------------------------------ |
| `rezkulcs`         | tárgy | `vaza` (felvesz)                 | Kinyitja az `iroasztal_fiok`-ot.           |
| `zseblampa`        | tárgy | `fogas` (felvesz)                | Kombinációhoz.                             |
| `elem`             | tárgy | `fali_ora` (felvesz)             | Kombinációhoz.                             |
| `zseblampa_mukodo` | tárgy | kombináció: `zseblampa` + `elem` | Megvilágítja a kamrát (kijárat-feltétel).  |
| `level`            | tárgy | `iroasztal_fiok` (felvesz)       | Olvasható; a `levelet_talalt` nyomot adja. |
| `kijarat_kulcs`    | tárgy | `szef` (megoldás után)           | Kinyitja a `bejarati_ajto`-t.              |
| `levelet_talalt`   | nyom  | `addClue` a levélfelvételkor     | A naplóba kerül (a levél szövegével).      |
| `tabla_olvasva`    | nyom  | `addClue` a tábla vizsgálatakor  | A naplóba kerül.                           |

**Számláló nincs** a próbaszobában. [D] A számlálókat külön egységteszt fedi (a fejezetszintű mechanikák nem függnek tőle), így a szoba nem terhelődik fölöslegesen.

## 5. Objektumok és interakciók

### 5.1 `dolgozoszoba`

| Objektum         | Állapotok                       | Interakciók (lényeg)                                                                                                                                                                                                                   |
| ---------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `konyvespolc`    | `alap` → `elhuzva`              | `push` (alap): „kihúzod a harmadik könyvet”, `setState elhuzva`, `revealLocation kamra`, óra +1. **Rejtett ajtó** feltárása.                                                                                                           |
| `vaza`           | `teli` → `ures`                 | `take` (teli, `once`): `addItem rezkulcs`, `setState ures`, óra +1.                                                                                                                                                                    |
| `fogas`          | `teli` → `ures`                 | `take` (teli): `addItem zseblampa`, `setState ures`, óra +1.                                                                                                                                                                           |
| `fali_ora`       | `jar` → `megallt`               | `take` (jar): `addItem elem`, `setState megallt` („az óra megáll”), óra +1. A kijárat-határidő **független** az objektumtól, az óra a játék órája.                                                                                     |
| `iroasztal_fiok` | `zarva` → `nyitva` → `ures`     | `use rezkulcs` (zarva): `removeItem rezkulcs`, `setState nyitva`. `take` (nyitva): `addItem level`, `addClue levelet_talalt`, `setState ures`.                                                                                         |
| `tabla`          | `alap`                          | `examine`: a kandalló feletti tábla szövege (a **ház építési éve**, 1927), `addClue tabla_olvasva`. Egyszerű szöveg, nem kapja meg a játékos külön „adj kódot” üzenetben.                                                              |
| `bejarati_ajto`  | `zarva` → `beragadt` → `nyitva` | `use kijarat_kulcs` (zarva): `removeItem kijarat_kulcs`, `setState beragadt`. `push` (beragadt): **2d6-próba** Kitartásra. Siker: `setState nyitva` + `goToChapter vege#szabadulas`. Kudarc: `changeStat eletero −1`, újra próbálható. |

A **levél** olvasása a tárgylistából történik, és a szöveg csak annyit mond: _„Az a szám nyitja, amelyet a ház a homlokzatán visel.”_ A játékos a levél és a tábla összevetéséből jut a kódhoz.

### 5.2 `kamra`

| Objektum | Állapotok          | Interakciók                                                                                                                                                                   |
| -------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `szef`   | `zarva` → `nyitva` | `input` (zarva, feladvány `szef_kod`): helyes kód → `onSolve`: `setState nyitva`, `addItem kijarat_kulcs`. `take`-re nincs szükség, a kulcs a megoldáskor kerül a játékoshoz. |

### 5.3 Kijáratok

| Kijárat       | Honnan → hova            | Láthatóság                        | Engedélyezés               | Egyéb                                                 |
| ------------- | ------------------------ | --------------------------------- | -------------------------- | ----------------------------------------------------- |
| `ajto_kamra`  | `dolgozoszoba` → `kamra` | `objectState konyvespolc elhuzva` | `hasItem zseblampa_mukodo` | `lockedText`: „Túl sötét van, nem látsz be.”, óra +1. |
| `ajto_vissza` | `kamra` → `dolgozoszoba` | mindig                            | mindig                     | –                                                     |

### 5.4 Kombináció és feladvány

- **Kombináció** `zseblampa_elem`: `zseblampa` + `elem` → `zseblampa_mukodo`, mindkét alapanyag elfogy, szöveg: „Beleteszed az elemet. Világít.”
- **Feladvány** `szef_kod`: `digits`, `length: 4`, a válasz **1927**, súgólétra:
  1. „Olvasd el újra a levelet.”
  2. „Hol láthatnád egy ház építési évét?”
  3. „A kandalló feletti tábla.”

  `hintCost`: 2 perc. `onFail`: `advanceClock 5`, szöveg: „A zár nem enged.”

  A szobában a válasz egyszerű szövegként szerepel a forrásfájl mellett (`explore/szoba.answers.json`, a megoldó forrása), mert ez **fejlesztői próbatartalom**. A valódi könyvekre ez nem érvényes (lásd [exploration-spec.md](exploration-spec.md) 10.2).

### 5.5 Óra

`start 23:00`. Határidő: `24:00` → `goToChapter vege#idovege`. Költségek a fenti táblák szerint (mozgás 0, a legtöbb felvétel 1 perc, a fiók kinyitása 1, hibás kód +5, súgó +2).

## 6. A szándékolt megoldás

| #   | Akció                                           | Hatás                                  | Óra   |
| --- | ----------------------------------------------- | -------------------------------------- | ----- |
| 1   | story: `bejarat` → `bevagodik` → belépés        | fejezetváltás: `szoba#dolgozoszoba`    | 23:00 |
| 2   | `fogas` felvesz                                 | `zseblampa`                            | 23:01 |
| 3   | `fali_ora` felvesz                              | `elem`                                 | 23:02 |
| 4   | kombinálás: `zseblampa` + `elem`                | `zseblampa_mukodo`                     | 23:02 |
| 5   | `vaza` felvesz                                  | `rezkulcs`                             | 23:03 |
| 6   | `iroasztal_fiok` + `rezkulcs`                   | fiók `nyitva`                          | 23:04 |
| 7   | `iroasztal_fiok` felvesz                        | `level`, nyom                          | 23:05 |
| 8   | `tabla` megvizsgál                              | nyom, év: 1927                         | 23:06 |
| 9   | `konyvespolc` húz                               | `ajto_kamra` látható, kamra a térképen | 23:07 |
| 10  | `ajto_kamra`                                    | átlépés a kamrába                      | 23:08 |
| 11  | `szef`: bevitel `1927`                          | `kijarat_kulcs`, széf `nyitva`         | 23:09 |
| 12  | `ajto_vissza`                                   | vissza a dolgozószobába                | 23:09 |
| 13  | `bejarati_ajto` + `kijarat_kulcs`               | `beragadt`                             | 23:10 |
| 14  | `bejarati_ajto` húz (2d6 ≤ Kitartás + módosító) | siker: fejezetváltás `vege#szabadulas` | 23:11 |

A megoldó (E5.2) tanúútja ennél **nem lehet hosszabb**, és a megoldás **sorrendje szabad**, ahol a függőségek engedik (2–5 és 9 között tetszőleges sorrend). A 14. lépés kudarc esetén ismételhető (életerő −1 / kísérlet).

## 7. Csapdák és elakadás

A próbaszoba **elakadásmentes**, ezt a megoldó bizonyítja. Az okok:

- A `rezkulcs` csak a fiókra használható, és a fiók a kulccsal mindig kinyitható, **a kulcs felvétele után nincs más fogyasztása**.
- A `zseblampa` és az `elem` csak egymással kombinálható, és mindkettő egyetlen példányban megszerezhető, de a kombinálás előtt semmi nem fogyasztja el őket.
- A `kijarat_kulcs` csak a `bejarati_ajto`-hoz kell, és a széfben van, a megszerzése **nem függ** a levéltől (a kódot be kell találni, de nem kell tárgyat felhasználni hozzá).
- A hibás kód és a súgó csak az óra miatt kerül: az éjfél lejárta **befejezés** (`idovege`), nem elakadás.
- A `bejarati_ajto` kudarca életerőt von, 0-nál `idovege` a halál-befejezés: ez is befejezés.

**Szándékos hibás fixture a megoldó tesztelésére** (külön könyv, nem a próbaszoba): `tests/fixtures/exploration/stuck-room/`. Ugyanaz a szoba, de a `rezkulcs` egy olyan interakcióban is elfogyasztható, amely után a fiók többé nem nyitható. A megoldónak ezt **`stuck`** állapotként kell jeleznie, a tanúút nélküli ágat megnevezve. A fixture-t a `validate:adventure` nem futtatja (a `tests/` alatt van), csak a megoldó egységtesztje.

## 8. Lefedett mechanikák

| Mechanika                                           | Hol                                                             |
| --------------------------------------------------- | --------------------------------------------------------------- |
| Fejezetváltás story → exploration → story           | `bevagodik` → `szoba`, `bejarati_ajto` → `vege`                 |
| Állapotmegőrzés visszatéréskor                      | a kamrából vissza a dolgozószobába, a nyitott fiók nyitva marad |
| Rejtett kijárat (`visible`)                         | `ajto_kamra`                                                    |
| Zárt kijárat (`enabled`, `lockedText`)              | `ajto_kamra` a zseblámpa nélkül                                 |
| Objektumállapotok és állapot szerinti ige-menü      | fiók, polc, ajtó                                                |
| Felvétel, használat (`use item`)                    | váza, fogas, fiók, bejárati ajtó                                |
| Tárgykombináció                                     | `zseblampa_elem`                                                |
| Feladvány, szabad bevitel, hibás próba, súgólétra   | `szef_kod`                                                      |
| Óra, költség, határidő                              | éjfél                                                           |
| 2d6-próba az explorationben, karakter modul         | `bejarati_ajto` húz                                             |
| Nyomok és napló                                     | `levelet_talalt`, `tabla_olvasva`                               |
| Térkép-státuszok                                    | `kamra`: ismeretlen → ismert → zárt → látogatott → aktuális     |
| `revealLocation`                                    | `konyvespolc` húz                                               |
| Halál és befejezés                                  | `idovege`                                                       |
| Mentés és betöltés a szoba közepén                  | e2e (E7.2)                                                      |
| Hotspot-felvillantás, lista-nézet, érintési terület | UI e2e                                                          |

**Nem a szobában, hanem külön fixture-ben:** a `text` és `sequence` típusú feladvány, számlálók, `once`, `moveTo`, `setObjectState` másik objektumra, `imageVariants`, kombináció `at` megkötéssel. Ezek az E4/E5 egységtesztjei (`tests/fixtures/exploration/`). A szobát nem terheljük velük.

## 9. E2E forgatókönyvek (az E7.2 alapja)

1. **Teljes végigjátszás** a 6. pont szerint, `szabadulas` befejezésig.
2. **Hibás kód:** háromszor rossz kód, az óra +15 perc, utána a helyes kód működik.
3. **Éjfél:** feleslegesen 10 hibás kód (+50 perc) és a szükséges lépések együtt átlépik a 24:00-t, `idovege` jön, utána akció nem végezhető.
4. **Zárt ajtó:** zseblámpa nélkül a kamra kijárata `lockedText`-et ad, a mozgás nem történik meg.
5. **Állapotmegőrzés:** nyitott fiók a kamra felkeresése után is nyitva van, a váza üres marad.
6. **Mentés/betöltés** a kamrában (a széf nyitása előtt és után), betöltés után az állapot azonos.
7. **Rossz tárgy:** a `rezkulcs` használata a vázán „Ez így nem működik.”, hatás nélkül.
8. **Hotspot-elérés:** minden hotspot koppintható és a lista-nézetből is elérhető; a `highlight: button` megjelöli őket.
9. **Android vissza:** nyitott feladványpanel → vissza → a panel zárul, a szoba marad.
10. **Régi mentés:** egy v1 mentés betöltése egy meglévő könyvben (a [save-format-v2.md](save-format-v2.md) 11. pontja szerint).
11. **Ajtó 2d6:** rögzített seeddel a kudarc, majd a siker; az életerő 5-ről 4-re csökken.
12. **Katalóguskizárás:** a `_proba-szoba` sem a polcon, sem a katalógusban, sem az Android-csomagban nem szerepel.

## 10. Nyitott kérdések erre a dokumentumra

1. **[Nyitott]** A szoba témája (semleges dolgozószoba) a 10. pontban korábban felvetett harmadik kérdés alapértelmezése. Ha más a szándék, csak a szövegek és a képek változnak.
2. **[Nyitott]** Kell-e a próbaszobának angol szövege? Alapértelmezés: nincs, a nyelvi tartalékot teszteljük vele.
