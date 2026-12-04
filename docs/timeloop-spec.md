# Időhurok – `loop` modul és `town` fejezetmotor – specifikáció

Kapcsolódó: [PLAN_NEWTYPES.md](../PLAN_NEWTYPES.md). Kód: `src/engine/town/`, a hurok a gazdában (`src/engine/host/host.ts`). Séma: `content/schema/town.schema.json`, `chapters.schema.json` (`loop`).

## 1. A hurok (`chapters.json` → `loop`)

```json
"loop": { "resetAt": 1439, "restart": { "chapterId": "varos", "entry": "allomas" }, "counter": "hurok", "keepClues": true, "onDeath": "reset" }
```

- A hurok a `chapters.json`-ban van (nem a manifestben), mert a katalógus manifest-sémája szigorú: a régi appok nem kapnak ismeretlen mezőt.
- **Újraindulás**, ha (1) az óra eléri a `resetAt` értéket, (2) egy óra-határidő `exit: {"type": "resetLoop"}`, vagy (3) a hős meghal és `onDeath` = `reset` (alap). Egy ugyanabban a lépésben bekövetkező befejezés megelőzi.
- Újrainduláskor a mag a **hurok kezdőmagjára** áll vissza (`game.loop.origin`, a v2 mentés része), kivéve: a `knowledge` hatókörű flagek és számlálók (`flags`/`counters` deklaráció `scope: "knowledge"`), a nyomok (`keepClues`), és a `counter` számláló, amely eggyel nő.
- A fejezetállapotok törlődnek; a motor az `onLoopReset` hookkal megtarthat belőlük valamit (a `town` a megfigyelt menetrendet és a hallott mondatokat). Az idővonal törlődik, az útvonal folytatódik.
- A határidők minden hurokban újra lefutnak (az óra visszaáll, így újra átlépi őket). A határidő `text` mezője a naplóba kerül.
- Esemény: `{ type: "loopReset", count }`.

## 2. A város (`town` motor)

Az exploration fejezet minden mezője (helyszínek, objektumok, kijáratok utazási idővel, feladványok) és:

| Mező      | Leírás                                                                                                                                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npcs[]`  | A közös párbeszéd modul személye + `schedule[]`: `{from, to, at, activity}` abszolút percben (a hurok minden napján ugyanaz). A személy akkor beszélhető, ha a menetrend szerint a játékos helyszínén van és a `present` feltétel teljesül. |
| `notes[]` | Nevesített tudás: a mag nyomainak címe és szövege („Amit tudok” napló).                                                                                                                                                                     |
| `waits`   | A felkínált várakozási idők (alap: 15, 30, 60 perc).                                                                                                                                                                                        |

Akciók: az exploration akciói + `talk(npc, topic)` (az új, látható állítások elhangzanak, hatásaik lefutnak; alapköltség 10 perc) és `wait(minutes)`.

Állapot: `explore` (exploration-állapot; hurok után `null` → friss belépés), `heard` (ebben a hurokban), `seen` (megfigyelt menetrend, `személy@helyszín@perc`; megmarad), `known` (valaha hallott állítások; megmarad).

## 3. UI

A felfedezős nézet + fejléc-jelvény („N. hurok”), „Itt van” (személyek, témák, elhangzott mondatok), Várakozás, és a naplók: Amit tudok, Menetrend, Beszélgetések. A térkép a város minden helyszínét mutatja.

## 4. Validálás és megoldó

- Menetrend: létező helyszín, nincs átfedés személyenként; óra modul kell. A `notes` nélküli nyomra figyelmeztetés.
- A megoldó lenyomatában a hurokszámláló 3-nál elvágva (véges állapottér); a feladványpróbálkozások a beágyazott exploration-állapotban is normalizálva.
