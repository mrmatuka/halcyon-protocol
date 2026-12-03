# Exploration Engine specifikáció (E0.2)

Forrás: [PLAN_ENGINE.md](../PLAN_ENGINE.md) 5–6. pont, az [engine-architecture.md](engine-architecture.md) motor-interfésze és az [IDEAS.md](../IDEAS.md) 3. pontja (szobaalapú felfedezés). **Specifikáció, nem implementáció.**

Jelölések: **[D]** = ebben a dokumentumban hozott tervezői döntés. **[Nyitott]** = a projektgazdának kell döntenie, addig a megadott alapértelmezéssel dolgozunk.

## 1. Fogalmak

| Fogalom    | Jelentés                                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------------------ |
| Helyszín   | Egy kép, amelyen a játékos körülnéz (pl. dolgozószoba). Egyszerre egy helyszínen vagyunk.                          |
| Kijárat    | Kattintható terület a helyszín képén, amely másik helyszínre visz. Lehet rejtett vagy zárt.                        |
| Hotspot    | Kattintható terület a képen, amely egy objektumra mutat.                                                           |
| Objektum   | Az a dolog, amellyel a játékos cselekszik (íróasztal, könyvespolc, széf). Állapotgép: nevesített állapotai vannak. |
| Interakció | Egy ige (megvizsgál, felvesz, kinyit, használ, bevitel) egy objektumon, feltételekkel, hatásokkal és szöveggel.    |
| Kombináció | Két tárgy összeillesztése a tárgylistában, amely új tárgyat ad.                                                    |
| Feladvány  | Szabad bevitelt kérő rejtvény (kód, szó, sorrend). A válasz a tartalomban **csak lenyomatként** szerepel.          |

## 2. Tartalomformátum (`explore/<fejezet>.json`)

A fejezetfájl gyökere:

```json
{
  "start": "dolgozoszoba",
  "highlight": "button",
  "locations": [],
  "objects": [],
  "combinations": [],
  "puzzles": []
}
```

- `start`: a belépő helyszín, ha a belépő fejezetváltás nem ad meg `entry`-t.
- `highlight` (`"button"` alapértelmezés | `"always"` | `"off"`): a hotspotok felvillantása. **[D]** Az alapértelmezés a `button`: egy gomb egy másodpercre felvillantja az összes látható hotspotot, ingyen, időköltség nélkül. Az `off` esetén a lista-nézet („Mit látok itt?”) akkor is megvan, lásd 7. pont. **[Nyitott]** A könyvszerzők kérhetnek költséget a felvillantásra, ezt az első körben **nem** valósítjuk meg.
- Minden azonosító `idSchema` (`^[a-z][a-z0-9_]*$`), fejezeten belül entitástípusonként egyedi.
- Minden megjelenő szöveg kétnyelvű: `{ "hu": "…", "en": "…" }`, a `hu` kötelező, az `en` opcionális (mint a mai `place.title`, `evidence`).

### 2.1 Alakzat (`Shape`)

A koordináták a **kép szélességének és magasságának százalékában** adottak (0–100), ezért függetlenek a megjelenítési mérettől és a képaránytól.

```json
{ "type": "rect", "x": 12, "y": 30, "w": 20, "h": 25 }
{ "type": "poly", "points": [[10, 10], [40, 12], [38, 40], [8, 35]] }
```

Szabályok (validátor): minden pont 0–100 között; `rect`-nél `w > 0`, `h > 0`, `x+w ≤ 100`, `y+h ≤ 100`; `poly`-nál 3–32 pont, nem önmetsző.

**Érintési célterület [D].** A rajzolt alakzat kisebb lehet, mint egy ujjbegy. A UI minden hotspotnak és kijáratnak **legalább 44 × 44 CSS-pixeles** érintési területet ad (az alakzat körüli kitöltéssel). Ha két hotspot kitöltött területe átfed, a **kisebb területű** nyer. A validátor jelzi (figyelmeztetés), ha két alakzat az alapméretben átfed.

### 2.2 Helyszín

```json
{
  "id": "dolgozoszoba",
  "title": { "hu": "Dolgozószoba", "en": "Study" },
  "image": "images/dolgozoszoba.jpg",
  "imageVariants": [
    { "when": { "type": "flag", "flag": "sotet" }, "image": "images/dolgozoszoba_sotet.jpg" }
  ],
  "map": { "x": 40, "y": 55 },
  "exits": [],
  "hotspots": []
}
```

- `image`: a mai `imagePath` regex szerint (`images/…`). `imageVariants`: az első teljesülő `when`-ű változat kerül megjelenítésre, egyébként az `image`. **A változat csak teljes kép-csere**, objektumállapot szerinti rárajzolás (overlay) az első körben nincs. **[Nyitott]** Lásd 11. pont.
- `map`: a minitérkép pozíciója (0–100). Elhagyható, ha a fejezetnek nincs térképe (`"map": false` a fejezet gyökerében letiltja a minitérképet).
- **Képarány [Nyitott]:** a motor bármilyen képarányt elfogad, mert minden koordináta százalék. Megjelenítéskor a kép a szélességre illeszkedik, és ha magasabb a rendelkezésre álló területnél, függőlegesen húzható. Álló telefonhoz a **4:5 vagy 3:4** a javasolt szerzői formátum, a mai 16:9 (1376 × 768) elfogadott, de álló telefonon keskeny sávot ad. A döntés a szerzőé, a motor nem kényszeríti ki.

### 2.3 Kijárat

```json
{
  "id": "ajto_kamra",
  "label": { "hu": "Titkos ajtó", "en": "Secret door" },
  "to": "kamra",
  "area": { "type": "rect", "x": 70, "y": 20, "w": 12, "h": 50 },
  "visible": { "type": "objectState", "object": "konyvespolc", "state": "elhuzva" },
  "enabled": { "type": "hasItem", "itemId": "zseblampa_mukodo" },
  "lockedText": { "hu": "Túl sötét van, nem látsz be.", "en": "It is too dark to see inside." },
  "cost": { "minutes": 1 },
  "effects": []
}
```

- `visible`: ha nem teljesül, a kijárat **nem létezik** a játékos számára (nem hotspot, nem lista elem, nem térképi él). Így készül a rejtett ajtó.
- `enabled`: ha a kijárat látható, de az `enabled` nem teljesül, a játékos látja és rákattinthat, de a `lockedText` jelenik meg, a mozgás nem történik meg. Alapértelmezés: mindig engedélyezett.
- `lockedText` kötelező, ha van `enabled` (validátor).
- `effects`: a sikeres átlépéskor futnak, az átlépés **előtt** (tehát a hatás olyan feltételt is beállíthat, amelyet a célhelyszín belépéskor már lát). A hatásokban a `goToChapter` megengedett, ilyenkor a `to` mezőt a validátor figyelmen kívül hagyja (a kijárat fejezetet vált).

### 2.4 Hotspot

```json
{
  "id": "hs_fiok",
  "object": "iroasztal_fiok",
  "area": { "type": "rect", "x": 20, "y": 62, "w": 18, "h": 10 },
  "visible": {
    "type": "not",
    "condition": { "type": "objectState", "object": "iroasztal_fiok", "state": "rejtett" }
  }
}
```

Több hotspot mutathat ugyanarra az objektumra (a polc két külön pontja). Egy hotspot pontosan egy objektumra mutat.

### 2.5 Objektum

```json
{
  "id": "iroasztal_fiok",
  "name": { "hu": "Íróasztal-fiók", "en": "Desk drawer" },
  "initial": "zarva",
  "states": [
    { "id": "zarva", "text": { "hu": "A fiók zárva van, kicsi rézzár van rajta." } },
    { "id": "nyitva", "text": { "hu": "A fiók nyitva van, benne egy levél hever." } },
    { "id": "ures", "text": { "hu": "A fiók üres." } }
  ],
  "interactions": [
    { "id": "fiok_vizsgal", "verb": "examine", "text": { "hu": "Kicsi, rézzel zárt fiók." } },
    {
      "id": "fiok_kulcs",
      "verb": "use",
      "item": "rezkulcs",
      "state": "zarva",
      "text": { "hu": "A kulcs elfordul, a fiók kinyílik." },
      "setState": "nyitva",
      "effects": [{ "type": "removeItem", "itemId": "rezkulcs" }]
    },
    {
      "id": "fiok_level",
      "verb": "take",
      "state": "nyitva",
      "text": { "hu": "Kiveszed a levelet." },
      "setState": "ures",
      "effects": [
        { "type": "addClue", "clueId": "levelet_talalt" },
        { "type": "addItem", "itemId": "level" }
      ]
    }
  ]
}
```

- `states`: legalább 1. Az `initial` az egyiké. Az állapot `text`-je az objektum aktuális leírása, a „megvizsgál” alapértelmezett szövege, ha nincs külön `examine` interakció.
- `interactions` mezői:

| Mező       | Kötelező    | Jelentés                                                                                                                                     |
| ---------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`       | igen        | Egyedi az objektumon belül.                                                                                                                  |
| `verb`     | igen        | `examine` · `take` · `open` · `use` · `input` · `push`. **[D]** A `push` (húz, tol, elfordít) a „mozgat” ige, mert az IDEAS.md külön említi. |
| `item`     | `use`-nál   | A használt tárgy azonosítója. `use` ige tárgy nélkül nem érvényes.                                                                           |
| `puzzle`   | `input`-nál | A feladvány azonosítója.                                                                                                                     |
| `state`    | nem         | Az objektum állapota (vagy állapotok listája), amelyben az interakció érvényes. Elhagyva: bármelyikben.                                      |
| `when`     | nem         | `Condition`. Elhagyva: mindig teljesül.                                                                                                      |
| `text`     | igen        | A megjelenő szöveg a sikeres végrehajtáskor. (A `check` esetén lásd lent.)                                                                   |
| `effects`  | nem         | Hatások, sorrendben.                                                                                                                         |
| `setState` | nem         | Az objektum új állapota. A hatások **után** érvényesül.                                                                                      |
| `once`     | nem         | `true`: az interakció egyszer fut le, utána nem érvényes. Alapértelmezés: `false`.                                                           |
| `cost`     | nem         | `{ "minutes": n }`, óra modul kell hozzá.                                                                                                    |
| `check`    | nem         | 2d6-próba, lásd [2.6](#26-próba-az-interakción). Karakter modul kell hozzá.                                                                  |

### 2.6 Próba az interakción

```json
{
  "id": "ajto_nyom",
  "verb": "push",
  "state": "beragadt",
  "check": { "stat": "kitartas" },
  "success": { "text": { "hu": "Vállal nekifeszülsz, az ajtó engedett." }, "setState": "nyitva" },
  "failure": {
    "text": { "hu": "Az ajtó meg se moccan." },
    "effects": [{ "type": "changeStat", "stat": "eletero", "delta": -1 }]
  }
}
```

A `check` esetén a `text`, `effects`, `setState` helyett `success` és `failure` kimenet van, mindkettő `{ text, effects?, setState? }`. A próba a mai `performCheck`-et használja (a kártyalehetőségekkel és a Szerencse-fogyással együtt), és a UI a mai kockapanelt mutatja. A kártya használata a `interact` akció `useCard` mezője.

### 2.7 Interakció feloldása

Az `interact { objectId, verb, itemId? }` akció a **deklarációs sorrendben első** olyan interakciót választja, amelyre mind igaz:

1. `verb` egyezik, és (`use` esetén) az `item` egyezik az `itemId`-vel,
2. az objektum aktuális állapota megfelel a `state` mezőnek (vagy az nincs megadva),
3. a `when` teljesül (vagy nincs megadva),
4. ha `once`, még nem használták.

Ha egy sem felel meg, **alapértelmezett válasz** jön, hatás és időköltség nélkül:

| Ige                 | Alapértelmezett szöveg (a `translations`-ben felülírható) |
| ------------------- | --------------------------------------------------------- |
| `examine`           | Az objektum aktuális állapotának `text`-je.               |
| `use` (rossz tárgy) | „Ez így nem működik.”                                     |
| egyéb               | „Nem történik semmi.”                                     |

Az **ige-menü** (amit a UI a hotspotra koppintáskor mutat) azokból az igékből áll, amelyekre a fenti 1–4 közül a `verb` kivételével (és `use`-nál az `item` kivételével) minden feltétel teljesül legalább egy interakcióra, plusz mindig az `examine`. A `use` ige **nem** szerepel a menüben, mert tárgyat kell hozzá választani: azt a tárgylistából „kézbe vett” tárgy és a hotspotra koppintás adja (lásd 7. pont).

> **Következmény a szerzőknek:** egy ige csak akkor jelenik meg a menüben, ha _ebben a pillanatban_ végrehajtható. A játékos tehát nem „látja előre”, hogy egy fiók később kinyitható lesz. Ez szándékos, így a menü nem spoilerez.

### 2.8 Kombináció

```json
{
  "id": "zseblampa_elem",
  "a": "zseblampa",
  "b": "elem",
  "consume": ["elem", "zseblampa"],
  "gives": ["zseblampa_mukodo"],
  "text": { "hu": "Beleteszed az elemet a zseblámpába. Világít." },
  "when": { "type": "hasItem", "itemId": "zseblampa" },
  "effects": []
}
```

- A kombináció **kommutatív**: az `a`+`b` ugyanaz, mint a `b`+`a`.
- `consume` alapértelmezése `[a, b]`. `gives` legalább 1 tárgy. A két tárgynak a játékosnál kell lennie (a motor ellenőrzi, a `when` extra feltétel).
- A kombinálás a tárgylistából érhető el, **bárhol**, helyszíntől függetlenül. **[D]** Szerző kérheti, hogy csak adott helyszínen működjön: `"at": ["muhely"]`.
- Nem létező kombinációra az alapértelmezett szöveg: „Ezek nem illenek össze.” Hatás és időköltség nincs, és a próbálkozás **nem** számít hibának.

### 2.9 Feladvány

```json
{
  "id": "szef_kod",
  "kind": "digits",
  "length": 4,
  "title": { "hu": "Számzár" },
  "prompt": { "hu": "Négyjegyű számzár. Valahol meg kell lennie a kódnak." },
  "salt": "9f1c…",
  "hashes": ["a4e0…"],
  "hints": [{ "hu": "Nézd meg újra a levelet." }, { "hu": "A levél dátuma a kulcs." }],
  "hintCost": { "minutes": 2 },
  "onSolve": { "text": { "hu": "A széf kattan, kinyílik." }, "setState": "nyitva", "effects": [] },
  "onFail": {
    "text": { "hu": "A zár nem enged." },
    "effects": [{ "type": "advanceClock", "minutes": 5 }]
  }
}
```

| `kind`     | Bevitel                                        | Normalizált alak                                                                                                                           |
| ---------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `digits`   | számjegyek, `length` hosszú                    | A számjegyek egymás után („0412”). Más karaktert a UI nem enged.                                                                           |
| `text`     | szabad szöveg                                  | NFD felbontás, az ékezetek (kombináló jelek) elhagyása, kisbetűsítés, minden nem betű/számjegy karakter elhagyása (szóköz, kötőjel, pont). |
| `sequence` | `symbols` listából választott elemek sorrendje | Az elem-azonosítók vesszővel összefűzve („nap,hold,csillag”).                                                                              |

`sequence`-nél kötelező a `symbols: [{ id, label }]` lista (a UI ezt rajzolja ki), és a `length`.

**Lenyomat.** `hash = SHA-256( salt + ":" + normalizált_válasz )`, kisbetűs hex. A `hashes` tömb több elfogadható választ enged (pl. magyar és angol megoldás, szinonima). A `salt` feladványonként egyedi, véletlen (legalább 16 bájt, hex).

- A motor a lenyomatot **szinkron, tiszta JavaScript SHA-256-tal** számolja (`core/sha256.ts`), mert a motor szinkron és determinisztikus, a `crypto.subtle.digest` pedig aszinkron. Tesztelés: a NIST-féle ismert vektorok, és kereszt-ellenőrzés a Node `crypto` modullal az eszközökben.
- Szerzői eszköz: `tools/hash-puzzle.ts` (a válaszból és a feladvány-típusból előállítja a `salt`-ot és a `hashes`-t).
- **Őszinte korlát:** a lenyomat megakadályozza, hogy a válasz olvasható legyen a JSON-ban, a szerkesztőben vagy a katalógusban. A játékos eszközén lévő csomagból egy rövid kód (pl. 4 számjegy) gépi próbálgatással pillanatok alatt visszafejthető. A cél a „ne adjuk a kezébe”, nem a titkosítás. A **repó nyilvános**, ezért a valódi könyvek feladvány-megoldásait nem szabad a forrásfájlokban egyszerű szövegként tárolni (lásd a [megoldó](#10-validátor-és-megoldó) szabályát).
- `hints`: **súgólétra**. A játékos kérésére egyesével jelenik meg, az utolsó elem a megoldás (ha a szerző azt akarja, megadhatja). A súgó kérése a `hint` akció, állapota a `puzzles[id].hints` számláló. A `hintCost` opcionális (óra modul kell hozzá).
- `onFail`: minden **hibás** bevitelnél lefut, a hibaszámláló nő. A hibás bevitel ugyanúgy a gazda rendes lépése (óra, határidő). Nincs zárolás és nincs próbálkozási korlát az első körben.
- `onSolve.setState`: annak az objektumnak az állapotát állítja, amelyik interakciója a feladványra mutat (`input` ige, `puzzle` mező).
- Megoldott feladvány után az `input` interakció `state` mezője általában már nem teljesül (a széf állapota `nyitva` lett), így a menüben nem jelenik meg újra.

## 3. Állapot (`ExplorationState`)

```ts
interface ExplorationState {
  locationId: Id;
  visited: Id[]; // helyszínek, ahol már jártunk (rendezett, egyedi)
  revealed: Id[]; // a térképen megmutatott, de még nem látogatott helyszínek
  objectStates: Record<Id, Id>; // csak a kezdőtől eltérő állapotok
  used: string[]; // elhasznált `once` interakciók: "<objectId>.<interactionId>"
  puzzles: Record<Id, { attempts: number; hints: number; solved: boolean }>;
}
```

- A `visited`, `revealed` és `used` rendezett tömb (determinisztikus szerializálás), `Set` nem használható.
- A `objectStates`-ben csak a kezdőállapottól eltérő bejegyzés szerepel, így a mentés kicsi marad és a tartalom kezdőállapot-módosítása nem tör mentést.
- A **kézbe vett tárgy nem állapot**, hanem UI-állapot. A „használ” akció kapja meg az `itemId`-t. Így a mentés és a visszajátszás nem függ a UI-tól.
- Feladvány `puzzles` bejegyzése az első érintéskor jön létre.

## 4. Feltételek és hatások az explorationben

A [közös mag](engine-architecture.md#32-feltételek-és-hatások) feltételei és hatásai itt is használhatók. Az exploration saját kiegészítései:

| Feltétel (`type`) | Mezők                     | Jelentés                               |
| ----------------- | ------------------------- | -------------------------------------- |
| `objectState`     | `object: Id`, `state: Id` | Az objektum aktuális állapota egyezik. |
| `atLocation`      | `location: Id`            | A játékos itt van.                     |
| `visitedLocation` | `location: Id`            | A helyszínen már jártunk.              |
| `puzzleSolved`    | `puzzle: Id`              | A feladvány megoldott.                 |

| Hatás (`type`)   | Mezők                     | Jelentés                                                                                  |
| ---------------- | ------------------------- | ----------------------------------------------------------------------------------------- |
| `setObjectState` | `object: Id`, `state: Id` | Egy objektum állapotát állítja (más objektumét is, ezzel lehet „távkapcsolót” csinálni).  |
| `moveTo`         | `location: Id`            | Áthelyezi a játékost (pl. leesik a csapóajtón). Az `enter` logika és a `visited` frissül. |
| `revealLocation` | `location: Id`            | A helyszín a térképen ismertként jelenik meg.                                             |

Az exploration-specifikus feltételek story fejezetben és az exploration-specifikus hatások story fejezetben **validátor-hibák**: azok a motorhoz tartoznak. Az objektumállapotot egy másik fejezetből ezért a `flag` közvetíti: a szerző beállíthat egy flaget a hatásban.

## 5. Akciók

```ts
type ExplorationAction =
  | { type: 'move'; exitId: Id }
  | { type: 'interact'; objectId: Id; verb: Verb; itemId?: Id; useCard?: boolean }
  | { type: 'combine'; a: Id; b: Id }
  | { type: 'input'; objectId: Id; puzzleId: Id; value: string | Id[] }
  | { type: 'hint'; puzzleId: Id }
  | { type: 'useHealCard' }; // karakter modul: ugyanaz, mint a story motorban
```

- `getActions` felsorolja az **elérhető** akciókat: a látható és engedélyezett kijáratokat (`move`), az ige-menü elemeit (`interact`), az érvényes kombinációkat (`combine`), a megnyitható feladványokat (`input`, érték nélkül jelölve, az érték a játékos bevitele) és a kérhető súgókat (`hint`). A látható, de zárt kijárat külön listaelem `locked: true` jelzéssel és a `lockedText`-tel, mert a rákattintás válasza szöveg, nem hiba.
- Az `applyAction` a `getActions`-ben **nem szereplő** akcióra hibát dob (kivéve a „rossz tárgy”, „rossz kombináció” és „zárt kijárat” eseteket, amelyek a 2.7, 2.8, 2.3 pont szerint szövegválaszt adnak, és a játékállapotot nem módosítják).
- A **hibás feladvány-bevitel** érvényes akció: lefut az `onFail`.
- Az akciók determinisztikusak, kivéve a próba (`check`), amely az RNG-ből dob.

## 6. Nézetmodell (`getView`)

A UI ne maga számolja ki, mi látszik. A motor egy kész nézetmodellt ad (az `ExplorationView` ezt rajzolja):

```ts
interface ExplorationView {
  location: { id: Id; title: Localized; image: string }; // a változat-feloldás után
  hotspots: { id: Id; objectId: Id; name: Localized; area: Shape; verbs: Verb[] }[];
  exits: { id: Id; label: Localized; area: Shape; locked: boolean; lockedText?: Localized }[];
  map: {
    id: Id;
    title: Localized;
    x: number;
    y: number;
    status: 'unknown' | 'known' | 'locked' | 'visited' | 'current';
    links: Id[];
  }[];
  inventory: { itemId: Id; combinableWith: Id[] }[];
  clues: Id[];
  highlight: 'always' | 'button' | 'off';
}
```

**Térkép-státusz** (származtatott, nincs tárolva):

- `current`: a játékos helyszíne.
- `visited`: a helyszín a `visited`-ben van.
- `known`: nincs a `visited`-ben, de a `revealed`-ben van, vagy egy **látható** kijárat vezet oda.
- `locked`: `known`, és az összes oda vezető látható kijárat zárt (`enabled` hamis).
- `unknown`: egyik sem. **Az `unknown` helyszín nem kerül a térképre** (a térkép nem spoilerez).

## 7. UI-szerződés (a [PLAN_ENGINE.md](../PLAN_ENGINE.md) 6. pontjának kiegészítése)

1. **Képkezelés.** A kép a szélességre illeszkedik, csípéssel nagyítható és húzható. A hotspotok százalékos koordinátái a képhez kötöttek, nem a nézetablakhoz.
2. **Hotspot koppintás.** Alulról felcsúszó **ige-menü** (2.7 szerint). Egyetlen lehetséges ige esetén is a menü jelenik meg, hogy a játékos lássa, mit csinál.
3. **Tárgy használata.** A tárgylistában egy tárgyra koppintva az „kézbe kerül” (jelölt). A következő hotspot-koppintás ilyenkor azonnal a `use` interakció (menü nélkül). A kézbe vett tárgy visszatehető. Kijárat koppintásakor a kézbe vett tárgy nem számít.
4. **Kombinálás.** A tárgylistában kézbe vett tárgyra koppintva egy másik tárgyra: `combine` akció.
5. **Akadálymentes lista („Mit látok itt?”).** A hotspotok és kijáratok gombokként is felsorolva, a képernyőolvasó és a billentyűzet ezt használja. Ez **mindig elérhető**, a `highlight` beállítástól függetlenül.
6. **Felvillantás.** `highlight` szerint. `button`: egy gomb 1 másodpercre megjelöli az összes látható hotspotot és kijáratot. Beállításban (mozgáscsökkentés) a felvillanás helyett állandó körvonal.
7. **Feladványpanel.** `digits`: számbillentyűzet és a `length` hosszú kijelző. `text`: szövegmező, ékezetes és ékezet nélküli bevitel egyenértékű. `sequence`: a szimbólumokra koppintás sorrendje, törlés gombbal. A panelen látszik a hibaszámláló és a „Súgó” gomb. Az **Android vissza gomb előbb a panelt zárja** (`data-android-back-layer`, mint a Mentések ablaknál).
8. **Visszajelzés.** Minden akció után a `text` megjelenik egy szövegsávban a kép alatt (a mai jelenetszöveg helyén). Az `itemGained`, `clueGained` és `unlocked` esemény rövid animációt ad, mozgáscsökkentéskor nélküle.
9. **Fejlesztői fedvény.** Csak fejlesztői build: a hotspotok és kijáratok körvonala és azonosítója látszik, a kattintás koordinátája (%) kiírásra kerül. Ez a hotspot-szerkesztő hiányát hidalja át.

## 8. Naplóba kerülő elemek

A **nyomok** (`clues.json`) a közös magban vannak, a naplóba `addClue` hatásra kerülnek. A felvett és használt **tárgyak** a tárgylistában vannak. A feladvány-állapot és a látogatott helyszínek a fejezet állapotában. A naplóban megjelenített elemek (nyomok szöveggel, megoldott feladványok, bejárt helyszínek) a `describe()` és a nyomok alapján jönnek ki, **külön napló-tároló nincs**.

## 9. Óra a fejezetben

Az óra a [közös mag](engine-architecture.md#33-óra-modul) része, itt csak a használata:

- `cost` az interakción, a kijáraton és a feladvány `hintCost`-ján.
- `onFail` hatása lehet `advanceClock`.
- A határidő a gazda feladata. Ha egy határidő fejezetváltást vagy befejezést vált ki (pl. „éjfélkor” a ház rád zárul), az exploration az `exit` mezőn át kapja meg.

## 10. Validátor és megoldó

### 10.1 Hivatkozás-validátor (E5.1)

- Minden `to`, `object`, `puzzle`, `item`, `clueId`, `setState`, `state` hivatkozás létezik.
- A `start` helyszín létezik, és **minden helyszín elérhető** a `start`-ból statikus él-elemzéssel (a `visible` és `enabled` feltételeket figyelmen kívül hagyva), kivéve az `optional: true` jelölteket.
- Minden objektum legalább egy hotspotról elérhető, vagy kifejezetten `"hotspotless": true` (pl. csak hatásból állapotot váltó objektum).
- A hotspot- és kijárat-alakzatok a 2.1 szabályai szerint érvényesek. Átfedés: figyelmeztetés.
- A `lockedText` hiánya, ha van `enabled`; az `hu` szöveg hiánya bármely megjelenő mezőben; a feladvány `hashes`-e üres; a `sequence` `symbols` listája rövidebb, mint a `length`.
- Karakter modul nélkül `check`, `statAtLeast`, `hero`, `changeStat`: hiba. Óra modul nélkül `cost`, `hintCost`, `advanceClock`, `clockBefore`: hiba.
- Egy interakció, amelynek `use` igéjű és ugyanarra az objektumra mutat mint egy másik, azonos `(state, item)` és átfedő `when`-ű, **de később** van deklarálva: figyelmeztetés (árnyékolt interakció, soha nem fut le).

### 10.2 Állapottér-kereső megoldó (E5.2)

Cél: igazolni, hogy a fejezet (és a könyv) **megoldható**, és megtalálni az **elakadási állapotokat**.

**Állapotábrázolás.** Egy csomópont a (`CoreState` releváns része, fejezetállapotok, aktuális fejezet) kanonikus, rendezett JSON lenyomata. Az `rng` **nem része**: a próbákat a megoldó **nemdeterminisztikusként** kezeli (lásd lent).

**Keresés.** Szélességi keresés a `start` állapotból, minden lépésben a `getActions` összes akciójával. Az ismétlődő állapotokat eldobja. Feladvány-bevitelnél a megoldó a **megoldás-forrás** szerint próbálkozik:

1. ha van `explore/<fejezet>.answers.json` (a fejezet fájljai mellett; `.gitignore`-ban, **nem kerül csomagba és nem kerül a repóba**), abból a helyes választ próbálja,
2. egyébként `digits` típusnál és legfeljebb 6 számjegynél a teljes tartományt végigpróbálja a lenyomat ellen,
3. egyébként a feladványt **„megoldottnak feltételezettként”** kezeli, és figyelmeztet: „nem ellenőrzött feladvány”.

A rossz bevitel (`onFail`) is kipróbálandó akció, de csak egyszer feladványonként állapotonként (a hatása miatt, pl. az óra), nem az összes rossz érték.

**Próbák.** Egy `check` akció két ágra bomlik: sikeres és sikertelen kimenet is bejárásra kerül. Ez _szándékosan pesszimista_: az elakadás akkor is jelezve van, ha a kudarc ritka. (A szimulátor [E5.3] a valószínűségeket külön méri.)

**Kimenet.**

| Eredmény            | Jelentés                                                                                                                                                                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `solvable` + tanúút | Van olyan akciósor, amely befejezéshez vezet. A legrövidebb tanúút kiíródik (a szerző így ellenőrzi a szándékolt megoldást).                                                                                                                                                   |
| `stuck` állapotok   | A start-ból elérhető állapot, amelyből **nincs út** egyetlen befejezéshez sem (pl. az egyetlen kulcsot rossz helyen használták el, a határidő lejárt). Az első néhány szemléltető útvonallal kiíródik. A halál-befejezés _befejezés_, tehát az ilyen állapot **nem** elakadás. |
| `unreachable`       | Soha be nem járt kijárat, soha nem teljesülő hotspot-láthatóság, soha meg nem szerezhető tárgy/nyom, soha nem futó interakció.                                                                                                                                                 |
| `inconclusive`      | Az állapottér a költségkeretet (alapértelmezés: 2 millió állapot) túllépte. A kimenet **nem „megoldható”**: külön, nem nulla kilépési kóddal jelez.                                                                                                                            |

**Állapottér-robbanás elleni védelem [D]:** az óra értékét a megoldó a határidők szerint **szeletekre** bontja (két egymást követő határidő közti idő egy szelet), és a számlálókat a validátorban megadott `min`–`max` tartományon belül tartja. A `once` és `used` bejegyzések, valamint a `puzzles` számlálók (`attempts`, `hints`) a kanonikus lenyomatban **0/1-re vannak vágva** (kipróbálta/nem), mert a pontos szám a megoldhatóságot nem befolyásolja.

### 10.3 Kombinált könyv

A könyvszintű megoldás a fejezet-megoldók **összefűzése**: egy fejezet kilépési állapotai (a közös mag egy absztrakciója) a következő fejezet belépési állapotai. A részletes algoritmus az E5-ben készül, a specifikáció itt csak azt rögzíti, hogy a **fejezet-szintű megoldhatóság nem elég**: a végső `solvable` a teljes könyvre vonatkozik.

## 11. Nyitott kérdések erre a dokumentumra

1. **[Nyitott]** Objektumállapot szerinti rárajzolás (overlay): nyitva álló fiók a képen. A mai spec csak teljes kép-cserét ad (`imageVariants`). Valódi kép-munkánál ez sok képet jelent egy helyszínre. Az overlay (átlátszó PNG az objektum területén) egyszerűbb szerzői munka, de új tartalomfajta. Javaslat: az első valódi könyv előtt döntsünk, a próbaszobához nem kell.
2. **[Nyitott]** A `push` ige a `használ` és `kinyit` mellett szükséges-e, vagy a `use`/`open` lefedi? A spec a rugalmasságért felveszi, de a ige-menü hosszát növeli.
3. **[Nyitott]** Hibás bevitel korlátozása (zárolás N próba után, várakozási idő). Az első körben nincs, mert a súgólétra és az óra büntetés elég visszatartó erő, és nem akarjuk, hogy a játékos elakadjon.
4. **[Nyitott]** A `text` feladvány-típus magyar és angol nyelvű válaszait ugyanabban a `hashes` tömbben tároljuk (a nyelv nem része a lenyomatnak). Ez azt jelenti, hogy egy angolul játszó játékos a magyar választ is beírhatja. Elfogadható, mert a feladvány megoldása nem a nyelv kérdése.
