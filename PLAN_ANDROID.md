# Kalandpolc / Adventure Shelf – Android-portolási terv

**Első kiadás:** nyilvánosan letölthető, aláírt APK, Android 13-tól (minSdk 33). A játékos első telepítés után internet nélkül is megnyithatja az összes, az APK-kiadáshoz publikált könyvet. A React-felület és a TypeScript-játékmotor közös marad a webes kiadással. A fejlesztés első eredménye egy próba-APK, a végső átadás feltétele a bizonyított helyben frissítés.

## Kiindulási állapot

A vizsgált main commit `908bcbe` a `mrmatuka/halcyon-protocol` repóban. A célrepo neve `adventure-shelf`. A webes kiadás továbbra is main push után készül. A jelenlegi GitHub Pages útvonal a vite.config.ts-ben rögzített. A PR-ellenőrzés a .github/workflows/verify.yml-ben található. A repógyökér PLAN.md fájlja külön terv.

A src/platform/catalog.ts build közben fedezi fel a könyveket. A vizsgált négy forráskönyvtár az adventures/ alatt a csendes-jel, haromszor-ellopott-ora, lantern-keeper és orokolt-ejszaka. A referencia az adott kiadás ténylegesen elérhető játékosfelülete. A tesztleltárhoz használható a tests/e2e, a src/persistence, a src/platform/saves.ts és a src/platform/offlineBooks.ts. A korábban kivezetett szerkesztő és felhasználói ZIP-import/export kívül esik a porton.

## Elfogadott termékspecifikáció

| ID | Ellenőrizhető követelmény |
|---|---|
| R1 | A repó az átnevezés után egy helyen tartalmazza az Android-projektet, a webes forrást és a történeteket. A PWA továbbra is kiadható. |
| R2 | A Capacitor a helyi buildet tölti be. Az Android 13-as és a referencia-telefonos próba igazolja az egyezést a jelenlegi dizájnnal, játékmenettel és HU/EN felülettel. Az első APK önálló, üres játékosprofillal indul. |
| R3 | Az APK összes kiadáskori, publikált könyvéhez első indításkor helyben elérhető a történet, a borító és minden játék közbeni eszközfájl. |
| R4 | A nyilvánosan letölthető APK-t kizárólag a végleges GitHub Release publikálása indítja, annak tagjéből. A próba és a PR-tesztek saját tesztaláírású csomagot használhatnak. |
| R5 | A GitHub-kiadás a már telepített appból helyben frissíthető, felhasználói döntéssel és a szükséges Android-jóváhagyással. A mentés, karakter, beállítások és a már letöltött könyvek megmaradnak. |
| R6 | Az app megnyitáskor és hálózat mellett nagyjából naponta ellenőrzi a változásokat. Normál bezárás után is adhat rendszerértesítést új, letölthető APK-ról. A könyvkatalógus is frissül. |
| R7 | A tartalomszerző külön publikálhat könyvet. A polcon ekkor jelenik meg a borító, az első megnyitás vagy a könyv offline letöltése hozza le a teljes tartalmat. |
| R8 | A megkezdett játék a hozzá rögzített könyvkiadással folytatódik, új játék a legújabb kompatibilis publikált kiadást kapja. |
| R9 | A későbbi natív refaktoráláshoz rendelkezésre áll platformfüggetlen viselkedési referencia. A későbbi zárt Play-teszt tervezhető ugyanazzal az alkalmazásazonosítóval és kompatibilis aláírással. |

## Munkamód az agenteknek

Minden sor önállóan átadható feladat. Induláskor ellenőrizd a main aktuális állapotát és a hivatkozott meglévő teszteket. Először írd le az adott követelmény példáját adott állapot / művelet / várt eredmény formában. Új viselkedésnél előbb futtasd a tesztet és rögzítsd a várt hibát, majd készítsd el a legkisebb működő változást. A referenciafelvételeknél a jelenlegi működést igazoló zöld próba az alap. Refaktorálás csak zöld tesztek mellett történjen. Átadáskor add meg a követelményazonosítót, a futtatási parancsot, a tesztkörnyezetet és az eredményt. A készülékes próbánál csatolj képernyőképet vagy telepítési jegyzőkönyvet. A felhasználói folyamatot érintő PR ugyanabban a változtatásban frissítse a magyar és angol súgót (src/platform/helpContent.ts).

## Végrehajtási állapot

- [x] 01 · Webes referencia. A 393 × 760-as Playwright-próba 10 képet ment a hat polcnézetről, a karakterválasztásról, az olvasóról, a térképről és a Folytatás fülről. Rögzített játékút: A ködlámpás őre → Felfutsz a toronyba → A hideg lámpa. Újratöltés után ugyanaz a jelenet nyílik meg.
- [x] 02 · Web build. A gyökér és a Pages-alútvonal buildje helyben és a #26-os PR GitHub Actions-futásában is sikeres. Chromiumban mindkét buildnél betöltött a négy borító és a manifest, az offline worker a megfelelő útvonal alá regisztrált.
- [ ] 03 · Repó / Pages. Az átnevezés az új buildkonfiguráció mainre kerülése után ellenőrizhető. A jelenlegi https://mrmatuka.github.io/halcyon-protocol/ HTTP 200-at adott. A telepített PWA offline újranyitása és a régi cím viselkedése az átnevezési ellenőrzés része.
- [x] 04 · Játékmotor. A tests/fixtures/android-engine-reference.json rögzített döntéssort, kockadobást és köztes mentést tartalmaz. A replay teszt ellenőrzi az ismételhetőséget.
- [x] 05 · Android shell. A Capacitor debug APK Android 13-as minimumra elkészült. Tiszta API 33 telepítés után, repülő módban megnyílt a polc, működött a HU/EN súgó, újratöltés után folytatódott a mentett játék, és a Csendes Jel eljutott a Szállítmány befejezésig. [CI-futás](https://github.com/mrmatuka/halcyon-protocol/actions/runs/46478192658) · [Próba-APK](https://github.com/mrmatuka/halcyon-protocol/actions/runs/46478192658/artifacts/15406066992)
- [ ] 06 · Mobil QA. A 320 × 616 px-es API 33 próbán mind a hat polcnézet elfér, és a mentés teljes bezárás után folytatódik. Az S23 Ultra visszajelzése alapján a fejléc címe és a gombcsoport szükség esetén külön sorba kerül, a Műfaj felirat egy sorban marad. Az Android Vissza először a nyitott panelt zárja be, majd az olvasóból a könyv adatlapjára és a polcra navigál. A polcon az app nyitva marad. A javítás API 33-on átment. A Kalandpolc QA külön csomagazonosítót és saját mentéstárat kapott a meglévő próbaapp mellé. A külön QA-csomag API 33-as futása is sikeres. Az S23 Ultra újrapróbája nyitott. [Emulátoros képek és mérések](https://github.com/mrmatuka/halcyon-protocol/actions/runs/46482923391/artifacts/15408473405) · [Kalandpolc QA](https://github.com/mrmatuka/halcyon-protocol/actions/runs/46483490784/artifacts/15407908736)
- [x] 07 · Tartalommodell. A könyvazonosító, a manifest sémaverziója, a SHA-256 tartalomverzió és a motor minimális verziója külön ellenőrzött.
- [ ] 08 · Könyvkiadás. A külön, kézzel indítható GitHub Actions workflow és a helyi publikálási próba elkészült. A repón elsőként a mainre kerülés után indítható.
- [ ] 09 · APK-tartalom. A négy eredeti könyv ellenőrzött snapshotból épül be. A build kizárja a piszkozatokat és visszautasítja a snapshothoz képest módosított fájlokat. A publikált katalógussal egyeztetett kiadási tag és az összes könyvet külön megnyitó készülékpróba hátravan.
- [ ] 10 · Katalógus és offline tárolás. Playwrightban új könyv jelenik meg, hiányos csomag után újrapróbálható, és sikeres letöltés után offline is megnyitható. A valódi katalógussal futó APK-próba hátravan.
- [ ] 11 · Mentések. A letöltött kiadások saját mentéstárat kapnak. A Playwright teszt új kiadás érkezése után is a korábbi kiadás mentését folytatja offline. A csomagolt könyv első megnyitáskor a képeivel együtt helyi archívumba kerül. Szimulált APK-snapshotcsere után a teszt az eltávolított, archivált kiadás mentését folytatta. A tényleges APK N→N+1 próba hátravan.
- [ ] 12 · Aláírás. A stabil tagből képzett, növekvő Android-verziókód tesztelt. A kiadási build konfigurálható alkalmazásazonosítót és aláírókulcsot használ. A tényleges kiadási azonosító, kulcs és frissítési próba nyitott.
- [ ] 13 · GitHub Release. A workflow stabil kiadásból épít, ellenőrzi a csomagazonosítót, az aláírást és az API 33 telepítést, majd feltölti az APK-t és a frissítési metaadatot. A repó release-beállítás és az első éles futás ellenőrzendő.
- [ ] 14–16 · Frissítő, háttérmunka és átadás.

**Webes lefedettség.** A polcot a shelf-layouts és az android-reference teszt fedi. A smoke ellenőrzi az indítófül és beállítások megtartását. A platform teszt a karaktereket, nyelvváltást és mentést, a gameplay és journey a választásokat, térképet és folytatást, a help és welcome a kétnyelvű súgót és az első indítást ellenőrzi. A jelenlegi webes kiadás regressziós tesztjei igazolják a történetszerkesztő és a mentésimport/export elérhetőségét. Az Android-hatókör megerősítve. Az Android játékosfelületből kimarad a történetszerkesztő, a kalandok ZIP-importja és -exportja, valamint a játékosmentés importja és exportja. A kézi mentések és az automentés elérhetők.

**Refaktorálási határok.** A src/engine kezeli a szabályokat, az RNG-t és a mentés szerializálását. A src/platform/catalog.ts felel a tartalom betöltéséért, a src/persistence a mentéstárért. A React komponensek kezelik a játékosfelületet. A Capacitor-integráció a platform határán csatlakozzon. A JSON-referencia másik futtatókörnyezetből is felhasználható a viselkedés ellenőrzésére.

## Feladatok és függőségek

| Feladat · felelős terület | Előfeltétel | Első teszt vagy próba | Kész állapot |
|---|---|---|---|
| 01 · QA · R2 · Webes referencia | — | Tiszta és megkezdett játékkal futtasd a meglévő Playwright útvonalakat. | Lefedettségi lista a tényleges menükhöz, mind a hat polcnézethez, Polc/Folytatás kezdőfülhöz, karakterekhez, térképhez, beállításokhoz, nyelvekhez és súgóhoz. Egységes mobil nézetméretű képernyőképek és megismételhető játékút áll rendelkezésre. |
| 02 · Web build · R1 | 01 | Külön webes projektútvonalon és helyi APK-gyökérrel ellenőrizd az assetek, manifest és offline worker címeit. | A build célja határozza meg az útvonalat. A Pages és az Android-build egyaránt működik CI-ben. |
| 03 · Repó / Pages · R1 | 02 | Dokumentáld a jelenlegi URL-t és egy már telepített PWA indulását. Nézd át a névhivatkozásokat és az átállási lehetőségeket. | A jóváhagyott névre átállás után tényleges új URL-es betöltés, offline újranyitás és main deploy ellenőrizve. A régi könyvjelző és telepítés viselkedése dokumentálva. |
| 04 · Játékmotor · R2/R9 | 01 | Rögzített kezdőállapottal, választásokkal és véletlen bemenetekkel készíts hordozható bemenet/kimenet példát. | A jelenlegi motor reprodukálja a jelenetet, karakterállapotot és mentést. A motor, a tartalomolvasás, a tárhely és az Android-integráció határa dokumentált. Csak a porthoz ténylegesen szükséges határon vezess be adaptert. |
| 05 · Android shell · R2/R3 | 02 | API 33 emulátoron tiszta telepítés, hálózat kikapcsolása még első indítás előtt. | Verziókezelt android/ projekt, megismételhető Capacitor/Gradle build. A helyi polc betölt és egy könyv végigjátszható. |
| 06 · Mobil QA · R2 | 04, 05 | Futtasd a 01-es referenciát a telepített APK-ban, azonos nyelvvel, nézetmérettel és játékállással. | API 33 emulátoron és Galaxy S23 Ultrán ellenőrzött játékmenet, szövegméret, görgetés, rendszerterületek, Vissza gesztus, bezárás és folytatás. Az eltéréseket képernyőképpel és hatással add át. Ez a próba-APK döntési pontja. |
| 07 · Tartalommodell · R3/R7/R8 | 04 | Azonos könyvazonosító két kiadása és egy újabb motort igénylő könyv legyen a tesztadat. | A katalógus megkülönbözteti a könyv-, séma- és tartalomverziót. A borító, kompatibilitás és teljes tartalom ellenőrizhető. A régi manifest verziómező jelentése megmarad. |
| 08 · Könyvkiadás · R7 | 07 | Készülő könyv mainre kerül, majd külön publikálás történik. Szimulálj hibát a tartalom feltöltése közben is. | Csak teljes és validált kiadás válik láthatóvá. A verziózott történetfájlok és képek után frissül a publikus katalógus. A korábbi verzió elérhető marad. Újrafuttatás azonos tartalommal biztonságos. |
| 09 · APK-tartalom · R3 | 05, 07, 08 | Tiszta, offline első indításkor járd be az összes publikált könyvet és ellenőrizd a hivatkozott képeket. | A release tag reprodukálható katalóguspillanatképet tartalmaz. A build nem emel be piszkozatot és nem igényel első indításkori hálózatot. |
| 10 · Katalógus / offline tárhely · R6/R7 | 07, 08 | Telepített korábbi APK mellett publikálj új könyvet. Szakítsd meg a letöltést és próbáld újra. | A borító egyszer jelenik meg, csak teljes és ellenőrzött helyi könyv kap offline jelölést. Korrupt, inkompatibilis vagy félbehagyott tartalom mellett a korábbi könyvek használhatók. A letölthető könyv adat és média, a futtatható motor az APK része. |
| 11 · Mentések · R5/R8 | 09, 10 | Kezdj játékot v1-ben, publikálj a jelenetet módosító v2-t, majd indíts új játékot és nyisd meg a régi mentést offline. | A két játék a saját verzióját használja APK-frissítés után is. Az APK-ban korábban mellékelt v1 is megmarad, amikor az új APK már csak v2-t csomagol. PWA-mentések átvitele kívül esik az első kiadáson. |
| 12 · Aláírás és verziózás · R4/R5/R9 | 06 | Két tesztkulccsal és ismétlődő vagy kisebb verziókóddal ellenőrizd a hibás frissítés elutasítását. | Stabil applicationId, növekvő versionCode, ellenőrzött aláírás. Az első publikus kiadás előtt Mátéval véglegesített azonosító, kulcstulajdonos és helyreállítási eljárás. Kulcsanyag és jelszó a repón kívül. |
| 13 · GitHub Actions · R4 | 09, 12 | Eseménytábla main push, tag push, draft, prerelease, stabil publikálás és prerelease stabilra emelése esetére. | Kizárólag stabil publikálás épít nyilvános APK-t, a kiadási tag commitjából. Teszt, aláírás-ellenőrzés és telepíthetőségi próba után csatolja ugyanahhoz a release-hez. Ellenőrizd a repó release-beállításainál a publikálás utáni csatolhatóságot. Sikertelen vagy ismételt futás nem hirdet hiányos APK-t. |
| 14 · Android-frissítő · R5 | 11, 12, 13 | Telepíts N-et, ments játékot. Ellenőrizd a még üres release-t, a letöltés megszakítását, a telepítés elutasítását, végül az N+1-re frissítést. | Az app csak kész, megfelelő csomagazonosítójú, újabb, megbízhatóan aláírt APK-t ajánl. A játékos elindíthatja vagy elhalaszthatja a rendszertelepítést. Az N+1 ugyanazt a mentést és a helyi könyvtárat nyitja. |
| 15 · Háttérmunka · R6 | 10, 14 | Ugyanazt a változást lássa az előtér és egy WorkManager-futás. Próbáld hálózat nélkül és megtagadott értesítési engedéllyel is. | Megnyitáskori és egyedi, nagyjából napi háttérmunka frissít. Azonos APK-verzióról egy jelzés érkezik. Android 13+ engedélykezelés, normál bezárás, késleltetés és kényszerített leállítás utáni újranyitás ellenőrzött. |
| 16 · Átadás · R1–R9 | 03, 06, 09–15 | Telepítsd a kiadásjelöltet új API 33-as környezetbe, majd próbáld a helyben frissítést az S23 Ultrán. | A bizonyítékcsomag tartalmazza a webes regressziót, vizuális összevetést, offline játékot, tartalom- és APK-frissítést, mentésmegőrzést, HU/EN súgót és a release-ből letöltött APK ellenőrzését. |

**Párhuzamosíthatóság.** A 01 után a webes útvonalak és a játékmotor referenciája külön munkaterület. A próba-APK és a tartalommodell saját tesztadatokkal fejleszthető. Az Android-frissítési és tartalomfrissítési út a közös, teljes készülékes átadásnál találkozik.

## Nyitott részletek a megvalósításhoz

- Az új APK-ról kért rendszerértesítés és az új könyvek automatikus polcfrissítése elfogadott. Külön rendszerértesítés új könyvről még nyitott kérdés. Ezt a 15-ös feladat felületi specifikációja előtt tisztázni kell.
- A külön könyvpublikálás felülete és a verziózott fájlok tárhelye a 08-as feladat előtti döntés. A megvalósítás kézzel indítható GitHub Actions workflow-t és a book-catalog ágon tárolt statikus katalógust használ. Az első éles futás még nyitott. Lásd a docs/android-book-publication.md útmutatót.
- A Play zárt teszt későbbi mérföldkő. Előkészítésekor ellenőrizni kell az aktuális Play-követelményeket, az AAB-t és a csatornaváltást meglévő játékállással. A GitHubos APK-telepítő és annak jogosultsága csak a GitHub-változatba kerüljön. A Play-változat frissítését a Play kezelje.
- A későbbi natív refaktor első lépése lehet egy képernyő vagy adapter cseréje. A 04-es viselkedési példák és a 06-os vizuális referencia mérik az egyezést. Teljes újraírásról a próba eredménye és konkrét termékigény alapján érdemes dönteni.

## Műszaki hivatkozások

[Capacitor Android](https://capacitorjs.com/docs/android) · [WorkManager háttérmunka](https://developer.android.com/develop/background-work/background-tasks/persistent/getting-started/define-work) · [Android értesítési engedély](https://developer.android.com/develop/ui/compose/notifications/notification-permission) · [Alkalmazás-aláírás](https://developer.android.com/studio/publish/app-signing) · [GitHub Release események](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#release)
