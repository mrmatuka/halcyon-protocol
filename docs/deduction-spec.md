# Nyomozás (`deduction`) fejezetmotor – specifikáció

Kapcsolódó: [PLAN_NEWTYPES.md](../PLAN_NEWTYPES.md), [engine-architecture.md](engine-architecture.md). Séma: `content/schema/deduction.schema.json` (generált), kód: `src/engine/deduction/`.

## 1. Szerep a könyvben

A nyomozós könyv fejezetekből áll: story bevezető → exploration tetthely(ek) → **deduction** (a nyomozás napjai, ügytábla) → story epilógus. A tárgyakat a tetthelyen találod; ami bizonyíték, azt az exploration egy `addClue` hatással adja. A deduction fejezet a mag nyomai (`clues`) közül azokat látja bizonyítéknak, amelyek az `evidence` listájában szerepelnek.

## 2. Tartalom

| Mező                 | Leírás                                                                                                                                                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `persons[]`          | Közös párbeszéd modul (`src/engine/core/dialogue.ts`): név, szerep, portré, `present` (mikor beszélhető), `trust` (kezdő bizalom, alap 3), `topics[]` → `statements[]`. Az állítás `lie` jelölője szerzői megjegyzés; a játékos nem látja.         |
| `evidence[]`         | Bizonyíték: cím, leírás, kategória (`object`, `document`, `testimony`, `observation`), kép.                                                                                                                                                        |
| `syntheses[]`        | Két bizonyíték összevetése → `gives` (új következtetés-bizonyíték) + hatások.                                                                                                                                                                      |
| `contradictions[]`   | Állítás × bizonyíték → szembesítés szövege, `reveals` (addig rejtett állítások), hatások.                                                                                                                                                          |
| `locations[]`        | Átjárás más fejezetekbe (pl. vissza a tetthelyre), időköltséggel.                                                                                                                                                                                  |
| `days[]`             | Napok: a belépési pont (`#nap2`) az órát a nap kezdetére állítja előre.                                                                                                                                                                            |
| `board`              | Ügytábla: `salt` + kérdések opciókkal; a helyes opció `answerHash(salt, kérdés, opció)` alakban (`src/engine/core/answers.ts`). `support`: alternatív bizonyítékutak (igazságosság).                                                               |
| `verdicts[]`         | Az első illeszkedő verdikt dönt: `answers` (nyílt opció, pl. a megvádolt személy), `correct` (ezek a kérdések helyesek), `minCorrect`/`maxCorrect`. Az utolsó feltétel nélküli. Kilépés: befejezés vagy fejezetváltás (epilógus belépési ponttal). |
| `hints[]`            | Segítség: az első még fel nem használt, teljesülő `when` súgó; időbe kerül, és a verdiktnél számolható.                                                                                                                                            |
| `costs`              | Percköltségek felülírása (alap: kérdés 15, szembesítés 15, rossz szembesítés 20, összevetés 10, rossz összevetés 10, súgó 30, hallgatás 120).                                                                                                      |
| `fairness: "strict"` | Minden kérdéshez legalább két, páronként diszjunkt `support` út kötelező.                                                                                                                                                                          |

Feltételek: a mag feltételei + `heard`, `asked`, `contradictionFound`, `synthesized`. Hatások: a mag hatásai + `advanceClock`.

## 3. Akciók

| Akció                               | Szabály                                                                                                                                                                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ask(person, topic)`                | Csak jelenlévő, nem hallgató személy; a téma látható. Időbe kerül; minden új, látható állítás elhangzik (egy állítás hatása újabbat nyithat). A téma addig listázódik, amíg van új állítása.                                   |
| `confront(statement, evidence)`     | Elhangzott állítás + birtokolt bizonyíték. Helyes pár: szembesítés szövege, hatások, majd a `reveals` közül a most látható állítások. Hibás pár: +20 perc és bizalom −1; 0-nál a személy 120 percig hallgat (utána bizalom 1). |
| `synthesize(a, b)`                  | Két birtokolt bizonyíték. Ha van ilyen összevetés: új bizonyíték; különben csak időveszteség.                                                                                                                                  |
| `setAnswer(question, option\|null)` | Ingyenes, bármikor módosítható.                                                                                                                                                                                                |
| `accuse()`                          | Minden kérdésre van válasz. Pontozás → verdikt → kilépés. Utána a fejezet lezárt.                                                                                                                                              |
| `goTo(location)`                    | Fejezetváltás (a deduction állapota megmarad, visszatéréskor folytatódik).                                                                                                                                                     |
| `hint()`                            | A következő alkalmazható súgó.                                                                                                                                                                                                 |

A `getActions` a megoldónak szól: csak a **termékeny** szembesítéseket és összevetéseket listázza; a UI bármely párt elküldheti (a hibás próbálkozás része a játéknak). A `setAnswer` nincs listázva.

## 4. Idő és napok

A könyv óra modulja (`manifest.clock`) adja a határidőket: a nap vége (pl. 22:00) `goToChapter` egy story közjátékra, amely `chapter:nyomozas#nap2` belépéssel tér vissza. A romló bizonyítékok és a személyek mozgása szintén határidő-hatások (flagek), a `present` feltételek ezekre hivatkoznak.

## 5. UI – Jegyzetfüzet

Három fül a közös héjban: **Személyek** (témák, elhangzott állítások; szembesítés: állítás kijelölése → bizonyíték kijelölése), **Bizonyítékok** (két kártya kijelölése = összevetés), **Ügytábla** (kérdések, válaszok, Vádemelés megerősítéssel). Fejléc: óra, nap, Segítség. Mobilon egy oszlop, fekvő telefonon és tableten két oszlop.

## 6. Validálás

- Hivatkozások: személy, téma, állítás, bizonyíték, összevetés, ellentmondás, kérdés, opció, fejezet, tárgy; ismétlődő azonosítók és párok.
- Szigorú igazságosság: kérdésenként ≥ 2 diszjunkt `support` út.
- Könyvszinten (teszt): az `answers.json` végigjátszása eléri a legjobb verdiktet az időkereten belül, és a rossz utak a várt befejezésekhez vezetnek.
