import { androidBuild } from './environment';
import type { ComponentProps } from 'react';
import type { ComicIcon } from '../ui/components/ComicIcon';

type Translation = readonly [hu: string, en: string];
type GuideTopic = {
  id?: string;
  webOnly?: boolean;
  title: Translation;
  steps: readonly {
    title: Translation;
    webOnly?: boolean;
    text: Translation;
    icon?: ComponentProps<typeof ComicIcon>['name'];
  }[];
};

export const helpTopics: readonly GuideTopic[] = [
  {
    id: 'pwa-install',
    webOnly: true,
    title: ['Telepítés alkalmazásként (PWA)', 'Install as a web app (PWA)'],
    steps: [
      {
        title: ['Mit ad a telepítés?', 'What does installing do?'],
        text: [
          'A Kalandpolcot közvetlenül a böngészőből telepítheted. Ezután a saját ikonjáról, külön ablakban és a szokásos böngészősáv nélkül nyithatod meg.',
          'You can install Adventure Shelf straight from your browser. Then launch it from its own icon in a separate window without the usual browser toolbar.',
        ],
      },
      {
        title: ['Android', 'Android'],
        text: [
          'Nyisd meg a Kalandpolcot Chrome-ban. A címsor melletti hárompontos menüben keresd a Telepítés és parancsikon létrehozása vagy a Hozzáadás a kezdőképernyőhöz menüpontot, majd válaszd a Telepítést. Brave-ben is a böngésző menüjében keresd az alkalmazás telepítését, ha felkínálja. Ezután koppints a Kalandpolc ikonjára a kezdőképernyőn vagy az alkalmazáslistában.',
          'Open Adventure Shelf in Chrome. In the three-dot menu next to the address bar, look for Install and create shortcut or Add to Home screen, then choose Install. In Brave, look for an app install option in the browser menu if available. Once installed, tap the Adventure Shelf icon on the home screen or in the app drawer.',
        ],
      },
      {
        title: ['iPhone és iPad', 'iPhone and iPad'],
        text: [
          'Nyisd meg a Kalandpolcot Safariban, és koppints a Megosztás ikonra. iPhone-on az Oldal menüből, iPaden a Továbbiak alatt is elérheted a megosztási műveleteket. Válaszd a Hozzáadás a Főképernyőhöz lehetőséget. Ha látszik a Megnyitás webalkalmazásként kapcsoló, kapcsold be, majd koppints a Hozzáadás gombra. Indítsd a Kalandpolcot a Főképernyőre került ikonról.',
          'Open Adventure Shelf in Safari and tap Share. On iPhone the Page Menu may contain Share. On iPad look under View More in the share sheet if needed. Choose Add to Home Screen, turn on Open as Web App if shown, and tap Add. Launch Adventure Shelf from the new Home Screen icon.',
        ],
      },
      {
        title: ['Számítógép', 'Computer'],
        text: [
          'Chrome-ban kattints a címsor telepítési ikonjára, ha megjelenik. A hárompontos menüben a Közvetítés, mentés és megosztás alatt keresd az oldal alkalmazásként való telepítését. Edge-ben a hárompontos menü Alkalmazások pontjában válaszd a webhely telepítését alkalmazásként. Safariban macOS Sonoma 14-től a Fájl menüben a Hozzáadás a Dockhoz lehetőséget válaszd. A megerősítés után az alkalmazás ikonjáról indíthatod.',
          'In Chrome, select the install icon in the address bar when available, or open the three-dot menu and choose Cast, save, and share, then Install page as app. In Edge, open the three-dot menu and select Apps, then Install this site as an app. In Safari on macOS Sonoma 14 or later, choose File, then Add to Dock. Confirm and launch from the app icon.',
        ],
      },
      {
        title: ['Ha nem találod a telepítést', 'If you cannot find the install option'],
        text: [
          'Ha az oldalt egy másik alkalmazás beépített böngészője nyitotta meg, másold át a címet a készülék önálló böngészőjébe. Próbáld normál böngészőlapon, és ellenőrizd, hogy van-e már Kalandpolc ikon az eszközön. A menüpont neve böngészőverziótól és nyelvtől függhet. A Kalandpolcot böngészőlapon is használhatod.',
          'If the page opened inside another app, copy its address into your regular browser. Try a normal browser tab and check whether Adventure Shelf already has an icon on your device. Menu labels can vary by browser version and language. You can also use Adventure Shelf in a browser tab.',
        ],
      },
      {
        title: ['Könyvek offline olvasása', 'Reading books offline'],
        text: [
          'Offline játékhoz még internetkapcsolattal nyisd meg egy beépített könyv adatlapját a borítójára koppintva, majd válaszd a Letöltés offline játékhoz gombot. Várd meg az Offline letöltve jelzést.',
          'To play offline, select a built-in book’s cover while you still have an internet connection, choose Download for offline play on its details page, and wait for the Downloaded for offline play badge.',
        ],
      },
    ],
  },
  {
    title: ['Tájékozódás a felületen', 'Finding your way'],
    steps: [
      {
        icon: 'book',
        title: ['Kalandpolc', 'Adventure Shelf'],
        text: [
          'Az alsó sáv bal oldali fülén találod a beépített és a saját könyvtáradba felvett kalandokat. Automatikus indításkor ez nyílik meg, ha nincs folyamatban lévő kalandod.',
          'The left tab in the bottom bar shows built-in adventures and books you added to your library. In Automatic mode, it opens at startup when you have no adventures in progress.',
        ],
      },
      {
        icon: 'play',
        title: ['Folytatás', 'Continue'],
        text: [
          'Az alsó sáv középső füle a megkezdett, folyamatban lévő kalandokat mutatja, a legutóbb mentettel elöl; az ikonon lévő szám a félbehagyott kalandok száma. Minden kártya kiírja a hős nevét, életerejét és a bejárt jelenetek számát, a mentett jelenetet, a mentés típusát és relatív idejét; a legutóbbi kaland borítóján Legutóbbi címke áll. A legutóbbi kaland kártyáján (ha a könyv már az eszközön van) a borító helyett az aktuális jelenet képe, a hős portréja és a Legutóbb: sor az utolsó választásoddal látszik. A fejléc görgetéskor felül marad. A borítón látható Folytatás gomb az adott kaland folyamatban lévő mentését tölti be. Automatikus indításkor ez a fül nyílik meg, ha van ilyen kalandod. Ha nincs folyamatban lévő kalandod, a fül a legrövidebb, még nem kezdett beépített könyvet ajánlja Kezdés gombbal.',
          'The middle tab in the bottom bar shows adventures in progress, most recently saved first; the number on its icon counts the unfinished adventures. Each card shows the hero’s name, health and scenes visited, the saved scene, the save type and how long ago it was saved; the most recent adventure’s cover carries a Latest tag. If the book is already on the device, the latest adventure’s card shows the current scene image, your hero’s portrait and a Last choice line instead of the cover. The heading stays at the top as you scroll. The Continue button on each cover loads that adventure’s in-progress save. In Automatic mode, this tab opens at startup when you have an adventure in progress. With nothing in progress, the tab suggests the shortest built-in book you have not started, with a Start button.',
        ],
      },
      {
        icon: 'settings',
        title: ['Beállítások', 'Settings'],
        text: [
          'Az alsó sáv harmadik ikonja a Beállítások fogaskerék. Az Alkalmazás csoportban koppints az Indítási nézet sorra, majd válaszd az Automatikus, Mindig Kalandpolc vagy Mindig Folytatás beállítást. Itt állíthatod át a nyelvet is. A Könyvespolc csoportban a polc elrendezését választhatod ki. Az Olvasás csoport Könyvek arculata sorában minden könyv megtarthatja a saját színeit, vagy mind egy közös palettát kap (Meleg szürke, Éjkék, Réz és tinta, Erdő, Bordó, Pergamen – világos). Közös palettánál a polc, a Folytatás, a Beállítások és az alsó sáv is ezeket a színeket veszi fel; itt állíthatod a betűméretet is. A Játék csoportban az Android-appban ki- vagy bekapcsolhatod a rezgést kockadobásnál, és itt nyithatod meg a Karaktereket. Amikor megnyitsz egy könyvet, az alsó sáv lecsúszik, és minden játéktípusnál ugyanaz a felső sáv látszik: bal oldalt a vissza gomb, jobb oldalt a Menü. A Menüben éred el a Beállításokat és a Vissza a Kalandpolcra pontot; ekkor az alsó sáv visszaúszik. Ha játék közben nyitottad meg a Beállításokat, a Vissza a játékhoz az aktuális kalandhoz visz vissza.',
          'Settings is the third icon in the bottom bar. In App, open the Startup view row, then choose Automatic, Always Adventure Shelf, or Always Continue. You can also change the language there. Use Bookshelf to pick a shelf layout. In Reading, Books’ look lets every book keep its own colours or gives them all one shared palette (Warm grey, Midnight blue, Brass and ink, Forest, Burgundy, Parchment – light). With a shared palette, the shelf, Continue, Settings and the bottom bar use those colours too; text size is set there too. In the Android app, Game also has a switch for vibration on dice rolls, and Characters is opened there. When you open a book, the bottom bar slides away and every game type shows the same top bar: back on the left, Menu on the right. Menu holds Settings and Back to Adventure Shelf, which brings the bottom bar back. If you opened Settings while playing, select Return to game to return to the current adventure.',
        ],
      },
      {
        icon: 'help',
        title: ['Súgó megnyitása', 'Opening Help'],
        text: [
          'Koppints a jobb felső kérdőjelre a Kalandpolc, a Folytatás vagy a Beállítások fülön. A Bezárás visszavisz ugyanarra a képernyőre. Játék közben a Beállítások fül jobb felső kérdőjelével éred el a Súgót.',
          'Tap the question mark at the top right of Adventure Shelf, Continue, or Settings. Close returns you to the same screen. While playing, open Settings and tap the question mark at the top right.',
        ],
      },
      ...(androidBuild
        ? ([
            {
              icon: 'settings' as const,
              title: ['Visszalépés és frissítés Androidon', 'Going back and updating on Android'],
              text: [
                'Böngészőben és telepített PWA-ként a böngésző Vissza gombja ugyanígy lép egy réteget vissza (adatlap, beállítások, kaland), nem hagyja el az appot. A rendszer Vissza gombja vagy gesztusa először a nyitott párbeszédablakot vagy az Indítási nézet választóját zárja be. A Polc elrendezése előnézetéből mentés nélkül tér vissza a Beállításokhoz. A Beállításokból az előző képernyőre visz. A játékból a könyv adatlapjára, onnan a polcra vagy a Folytatás fülre lép vissza. A GitHubról kiadott Android-app frissítéseit és a frissítési értesítéseket a Beállítások alján, az Alkalmazásfrissítés résznél találod.',
                'In the browser and as an installed PWA, the browser Back button steps back one layer the same way (book page, settings, adventure) instead of leaving the app. The Android Back button or gesture closes an open dialog or the Startup view chooser first. From the Shelf layout preview, it returns to Settings without saving. From Settings, it returns to the previous screen. From a game, it returns to the book details, then to the shelf or Continue. For the Android build distributed on GitHub, find updates and update notifications under App updates at the bottom of Settings.',
              ] as const,
            },
          ] as const)
        : []),
      {
        webOnly: true,
        title: ['Történetszerkesztő és játékosmentés', 'Story editor and player data'],
        text: [
          'A böngészős változatban a Beállítások Eszközök csoportjában nyithatod meg a Történetszerkesztőt, illetve exportálhatod és importálhatod a játékosadataidat.',
          'In the browser version, use Tools in Settings to open Story editor or export and import your player data.',
        ],
      },
    ],
  },
  {
    title: ['Időhurok', 'Time loops'],
    steps: [
      {
        title: ['Mi ez?', 'What is it?'],
        text: [
          'Az „Időhurok” címkés könyvekben ugyanaz a nap ismétlődik. Ha lejár az idő, vagy meghalsz, a világ visszaáll a nap elejére: a tárgyaid és minden, amit megváltoztattál, eltűnik. Csak az marad meg, amit megtudtál. A fejlécben a hurok sorszáma látszik.',
          'In books tagged “Time loop” the same day repeats. When time runs out, or you die, the world resets to the start of the day: your items and everything you changed are gone. Only what you learned stays. The header shows which loop you are in.',
        ],
      },
      {
        title: ['Emberek és menetrend', 'People and schedules'],
        text: [
          'Mindenki a maga napirendjét éli: adott időben adott helyen van. Aki veled egy helyen van, alakként a képen is áll: rákoppintva alulról felcsúszik a beszélgetése. Az eszközsor „Itt van” gombja mutatja, ki van itt, és miről kérdezheted (a pötty jelzi, ha valakinek van új mondanivalója); az „új” téma még mond valamit. Akivel találkozol, annak a helye és ideje a Napló gomb alatti Menetrendbe kerül, és a hurkokon át megmarad; ugyanott van az „Amit tudok” lista is. Az eszközsor Várakozás gombjával telik az idő, ha valakit meg akarsz várni.',
          'Everyone follows their own routine: they are at a given place at a given time. Anyone at the same place also stands in the picture: tap them and their conversation slides up. The toolbar’s Here button shows who is here and what you can ask about (a dot means someone has something new to say); a “new” topic still has something to say. Whoever you meet is noted in the Schedule under the Journal button with place and time, and it stays across loops; “What I know” is there too. Use the toolbar’s Wait button to let time pass when you want to wait for someone.',
        ],
      },
      {
        title: ['Amit tudok', 'What I know'],
        text: [
          'Az „Amit tudok” napló a hurkokon átívelő tudásodat gyűjti: kódokat, neveket, titkokat. A tudás új beszélgetéseket nyit: aki ismeri a jelszót, annak másképp felelnek. A Beszélgetések napló minden valaha hallott mondatot megőriz. A cél általában egy pontosan időzített terv egyetlen hurokban. A játék minden lépés után magától ment.',
          'The “What I know” journal keeps your knowledge across loops: codes, names, secrets. Knowledge opens new conversations: people answer differently when you know the password. The Conversations journal keeps every line you have ever heard. The goal is usually one precisely timed plan within a single loop. The game saves after every step.',
        ],
      },
    ],
  },
  {
    title: ['Nyomozás', 'Detective cases'],
    steps: [
      {
        title: ['Mi ez?', 'What is it?'],
        text: [
          'A „Nyomozás” címkés könyvekben egy bűnügyet kell megoldanod. A tetthelyen bizonyítékokat gyűjtesz, aztán a jegyzetfüzetben kihallgatod a szereplőket, és a végén az Ügytáblán vádat emelsz. Minden művelet időbe kerül, és a nap egyszer véget ér: nem fér bele minden, tervezz.',
          'Books tagged “Detective case” ask you to solve a crime. You gather evidence at the scene, question people in the notebook, and finally make your accusation on the Case board. Every action takes time and the day ends: you cannot do everything, so plan ahead.',
        ],
      },
      {
        title: ['Személyek: kérdezés és szembesítés', 'People: questions and confrontation'],
        text: [
          'A Személyek fülön a parafatáblára tűzött fényképek közül koppints valakire, majd egy témára a „Kérdezd erről” cetlik közül; az „új” jelölésű témának van még mondanivalója. Az elhangzott állítások szóbuborékban jelennek meg; alattuk a Szembesít gombbal egy bizonyítékot tarthatsz elé. Ha a bizonyíték megcáfolja az állítást, új vallomás hangzik el; ha nem, időt veszítesz és csökken a bizalma. A megcáfolt állítás áthúzva, „megcáfolva” bélyegzővel marad. Akinek elfogy a bizalma, egy ideig nem beszél veled.',
          'On the People tab tap someone’s photo pinned to the cork board, then a topic note under “Ask about”; topics marked “new” still have something to say. Statements appear as speech bubbles; under one, Confront lets you present a piece of evidence. If it disproves the statement, a new confession follows; if not, you lose time and their trust drops. A disproved statement stays crossed out with a “disproved” stamp. Someone with no trust left will not talk to you for a while.',
        ],
      },
      {
        title: ['Bizonyítékok: összevetés', 'Evidence: comparing'],
        text: [
          'A Bizonyítékok fülön a parafatáblára tűzött kártyák közül koppints kettőre: piros fonal köti össze őket, majd nyomd meg az Összevet gombot. A kártya színe a fajtáját jelzi (irat, vallomás, tárgy, következtetés). Ha a kettő együtt jelent valamit, új következtetést kapsz, amely maga is bizonyíték. A haszontalan összevetés csak időbe kerül.',
          'On the Evidence tab tap two of the cards pinned to the cork board: a red string links them, then press Compare. The card colour shows its kind (document, testimony, object, deduction). If the two mean something together you gain a new deduction, which is evidence in itself. A pointless comparison only costs time.',
        ],
      },
      {
        title: ['Ügytábla és vádemelés', 'Case board and accusation'],
        text: [
          'Az Ügytábla kartotékkártyáin minden kérdésnél koppints egy válasz-cetlire (bármikor módosíthatod; újra koppintva törlöd). Ha mind megvan, a Vádemelés gombbal és a megerősítéssel lezárod az ügyet; ezután nincs visszaút. A befejezés attól függ, hány kérdésre adtál jó választ, és kit vádoltál. A Segítség gomb tippet ad, de időbe kerül, és a végén számít. A játék minden lépés után magától ment.',
          'On the Case board index cards, tap an answer note for every question (you can change it any time; tap again to clear it). When all are set, Make the accusation and confirm to close the case; there is no going back. The ending depends on how many answers are right and whom you accused. Help gives a tip but costs time and counts at the end. The game saves after every step.',
        ],
      },
    ],
  },
  {
    title: ['Felfedezős kalandok', 'Exploration adventures'],
    steps: [
      {
        title: ['Mi ez?', 'What is it?'],
        text: [
          'A „Felfedezős kaland” címkés könyvekben a történet fejezetekből áll, és egyes fejezetekben szabadon járhatod be a helyszíneket. Nem döntések közül választasz, hanem körülnézel, tárgyakat veszel fel, kinyitsz, használsz és kódot adsz meg.',
          'Books tagged “Exploration adventure” are made of chapters, and in some of them you move freely between places. Instead of picking from choices, you look around, pick things up, open, use and enter codes.',
        ],
      },
      {
        title: ['Hogyan játszom?', 'How do I play?'],
        text: [
          'Koppints a képen egy tárgyra: alulról lap csúszik fel a lehetséges műveletekkel (Megvizsgál, Felvesz, Kinyit, Megmozdít); a × bezárja. A képen a ➜ jelű címkékkel lépsz át egy másik helyszínre; a szaggatott keretes kijárat zárva van. A jelenet címsorában a nagyító gomb (Mi kattintható?) másfél másodpercre megmutatja az összes kattintható tárgyat. A képernyő alján, a Tárgyaim sor alatt az eszközsor gombjai: Térkép, Napló (az eddig történtek) és Lista (minden tárgy és kijárat felsorolva, ha nem találsz valamit a képen). A Térképen koppints egy helyre (vagy a térkép alatti nevére): kiírja, mennyi idő odaérni, az Odamegyek gombbal pedig a legrövidebb úton odasétálsz. Álló telefonon a jelenet kitölti a képernyőt; ha a kép szélesebb, ujjal oldalra húzhatod, a szélén megjelenő nyíl mutatja, merre van még látnivaló.',
          'Tap an object in the picture: a sheet slides up from the bottom with the possible actions (Examine, Take, Open, Push); × closes it. Tap a label marked ➜ in the picture to go to another place; a dashed exit is locked. The magnifier button in the scene’s title bar (What can I tap?) shows every tappable object for a second and a half. At the bottom of the screen, under Items, the toolbar offers Map, Journal (what has happened so far) and List (every object and exit, if you cannot find something in the picture). On the Map, tap a place (or its name below the map) to see how long it takes to get there; Go there walks you along the shortest route. On a phone held upright the scene fills the screen; if the picture is wider, drag it sideways – an arrow at the edge shows where there is more to see.',
        ],
      },
      {
        title: ['Tárgyak kézben, kombinálás', 'Holding and combining items'],
        text: [
          'A Tárgyaim között koppints egy tárgyra: a kezedbe veszed (kiemelve látszik, és alatta kiírja, mi van a kezedben). Ezután koppints a képen arra, amin használni szeretnéd – például a kulcsot a zárra. Ha nem illik oda, a felirat jelzi. Ha kézben lévő tárgy mellé egy másik tárgyra koppintasz a Tárgyaim között, megpróbálod összekapcsolni őket. Ugyanarra a tárgyra újra koppintva leteszed.',
          'In Items, tap an item to hold it (it is highlighted, with a note below showing what you hold). Then tap what you want to use it on in the picture – for example the key on the lock. If it does not fit, the caption says so. While holding an item, tap another item in Items to try combining them. Tap the held item again to put it down.',
        ],
      },
      {
        title: ['Számzárak és szimbólumzárak', 'Dials and symbol locks'],
        text: [
          'Számzárnál minden számjegyet külön tárcsán állítasz a ▲ és ▼ gombbal, vagy beírod a mezőbe, majd a Kipróbálom gombbal próbálod ki. Szimbólumzárnál a szimbólumokat a helyes sorrendben nyomod meg, és a Megad gombbal adod be. A Súgó gomb időbe kerül.',
          'On a combination lock, set each digit on its own dial with ▲ and ▼ or type it into the box, then select Try it. On a symbol lock, press the symbols in the right order and select Submit. The Hint button costs time.',
        ],
      },
      {
        title: ['Idő, mentés, folytatás', 'Time, saving and resuming'],
        text: [
          'Egyes könyvekben óra látszik, és a határidők lejárhatnak: a cselekedeteid idővel járnak. A játék minden lépés után magától ment; a felső sáv Menü gombja alatti Mentések ablakban – ugyanúgy, mint a klasszikus könyveknél – három kézi mentési helyed van (Mentés, Betöltés, Törlés). A Menüben találod a Haladást, a Főmenüt és az Újrakezdést is; a könyv adatlapján a Betöltés gomb ugyanezt az ablakot nyitja. A Főmenüből a Folytatás listában tölthetsz be mentést.',
          'Some books show a clock, and deadlines can pass: your actions take time. The game saves itself after every step; the Saves dialog under the Menu button in the top bar gives you three manual slots (Save, Load, Delete), just like the classic books. The Menu also holds Progress, Main menu and Restart; Load on the adventure page opens the same dialog. Load a save from the Continue list in the main menu.',
        ],
      },
    ],
  },
  {
    title: ['Kaland keresése és indítása', 'Finding and starting an adventure'],
    steps: [
      {
        title: ['Offline könyvek', 'Offline books'],
        icon: androidBuild ? 'download' : undefined,
        text: androidBuild
          ? [
              'A Csendes Jel az alkalmazás része, és az első indításkor is játszható internet nélkül. A polcon a borító alján a Letölthető sáv (a csomag méretével, halványabb borítóval) jelzi, ha a könyv a katalógusból tölthető le; a félbehagyott játékú könyv borítóján a Folyamatban sáv látszik. A bal felső Új címke olyan könyvet jelöl, amelynek még nincs befejezése és nincs folyamatban lévő játéka. Nyisd meg a könyv adatlapját, és internetkapcsolat mellett koppints a Letöltés gombra. Letöltés előtt az adatlap kiírja a csomag méretét, letöltés közben pedig mutatja a haladást. Utána a sáv eltűnik, és a borító internet nélkül is látszik. Az adatlapon és a megkezdett könyv Folytatás kártyáján az Offline elérhető jelzés mutatja, hogy a könyv az alkalmazás újraindítása után is játszható internet nélkül.',
              'Silent Signal is included in the app and is available offline from the first launch. On the shelf, the Downloadable strip at the bottom of a cover (with the package size, on a dimmed cover) marks a book available to download from the catalog; a book with an unfinished game shows an In progress strip. The New tag in the top left marks a book with no recorded ending and no game in progress. Open the book details and select Download while connected to the internet. The details page shows the download size and progress. Once the book is downloaded, the strip disappears and the cover is available offline. Available offline on the book details page and on its Continue card means you can play without internet access after restarting the app.',
            ]
          : [
              'A beépített könyv adatlapján a Letöltés offline játékhoz gomb elmenti a könyvet a képeivel együtt, ha a böngésző támogatja. Ha a könyv folyamatban van, a Folytatás fül kártyáján is megjelenik az Offline letöltve jelzés. A letöltést a könyv adatlapján az Offline példány törlése gombbal távolíthatod el.',
              'On a built-in book’s details page, Download for offline play stores the book and its images when the browser supports it. If the book is in progress, its card in Continue also shows Downloaded for offline play. To remove the download, select Remove offline copy on the book’s details page.',
            ],
      },
      {
        icon: 'search',
        title: ['Keresés a polcon', 'Search the bookshelf'],
        text: [
          'A Kalandpolc címe mellett koppints a Szűrés ikonra. A Játéktípus sorban lapozós, felfedezős, nyomozós vagy időhurkos könyvekre szűkíthetsz, a Műfaj sorban műfajra; a Minden típus és a Minden műfaj törli az adott szűrőt. Bezárt panelnél a polc fölött a Szűrve sor mutatja az aktív szűrést, a Szűrés törlése gomb mindkettőt törli. A nagyító megnyitja és kijelöli a cím vagy műfaj szerinti keresőmezőt. Újabb koppintás törli a keresést.',
          'Select the Filter icon next to the Adventure Shelf heading. Game type narrows the shelf to gamebooks, exploration adventures, detective cases or time loops, and Genre narrows it by genre; All types and All genres clear that filter. With the panel closed, the Filtered line above the shelf shows the active filter, and Clear filter removes both. The magnifier opens and focuses the search field for titles and genres. Select it again to clear the search.',
        ],
      },
      {
        icon: 'settings',
        title: ['Polc elrendezése', 'Shelf layout'],
        text: [
          'A Beállítások → Könyvespolc → Polc elrendezése sor megnyitása után hat nézet közül választhatsz. Egy név megérintése rögtön frissíti a mintakönyveket mutató előnézetet. Az Alkalmazás elmenti a választást és visszavisz a Beállításokhoz. A bal felső Vissza gomb elveti a változtatást. Az Albumrács az alapértelmezett. A Lapozható polcon húzd oldalra a borítókat, használd a nyilakat, vagy koppints az alsó kis borítókra. A Kiemelt borító a találatok első könyvét mutatja nagyban, a további könyveket keskeny kijelzőn két oszlopban.',
          'In Settings → Bookshelf → Shelf layout, choose from six layouts. Selecting a name updates the sample books in the preview immediately. Apply saves the layout and returns you to Settings. The Back button at the top left discards the change. Album grid is the default. On Swipeable shelf, swipe sideways, use the arrows, or select a thumbnail. Featured cover shows the first matching book in a larger format and uses two columns for the remaining books on compact screens.',
        ],
      },
      {
        title: ['Borító és kaland adatlapja', 'Cover and adventure details'],
        text: [
          'A borítók mellett vagy alatt látható a műfaj, a nehézség és a játékidő. A cím elrendezéstől függően a borítón is megjelenhet. A cím és a műfaj legfeljebb két-két sort foglal. Koppints a borítóra a teljes leírás, az esetleges tartalmi jelzés és az indítómenü megnyitásához. Ha van mentésed, az adatlap Folytatás gombja betölti a legfrissebbet. A Betöltés gombbal másik mentést is választhatsz.',
          'The genre, difficulty, and play time appear next to or below the cover. Depending on the layout, the title may appear over the cover. The title and genre take up to two lines each. Select a cover to open the full description, any content advisory, and the start menu. When a save is available, Continue on the details page loads the latest one. Select Load to choose a different save.',
        ],
      },
      {
        title: ['Új játék', 'New game'],
        text: [
          'Minden könyv – a klasszikus lapozós, a felfedezős, a nyomozós és az időhurkos is – ugyanúgy indul és ugyanúgy kezelhető: a könyv saját színeiben, felül a ‹ Vissza gombbal (egy szinttel feljebb: játékból a könyv adatlapjára, onnan a polcra) és a Menüvel. A kaland adatlapján válaszd az Új játék gombot. A Karakterválasztás kártyáin láthatod a kaland hőseinek tulajdonságait értékkel és sávval (0–12 skálán) és képességét, de csak a kiválasztott hősnél; a többi hős egy sorban a két legerősebb tulajdonságát mutatja. Válassz közülük vagy koppints a hozzárendelt saját karakteredre. Saját karaktert a Beállítások → Játék → Karakterek nézetben hozhatsz létre. Állítsd be a Játékmódot. Könnyű módban +2, Nehéz módban −2 módosító jár a próbákhoz. A Haladó beállítások alatti opcionális Seed a véletlen dobások kezdőértéke. A kiválasztott hős nagy portréval, teljes sávos adatlappal és a képességével jelenik meg a lista tetején. A Kaland indítása gomb a hős nevét is mutatja, és lent, rögzített helyen áll. Koppints a Kaland indítása gombra.',
          'Every book – classic gamebook, exploration, detective or time loop – starts and works the same way: in the book’s own colours, with ‹ Back at the top (one level up: from play to the adventure page, from there to the shelf) and the Menu. Select New game on the adventure details page. The Choose a hero cards show each preset hero’s attributes as values with bars (on a 0–12 scale) and ability, but only for the selected hero; the other heroes show their two strongest attributes in one line. Select a preset or your assigned custom character. Create a custom character in Settings → Game → Characters. Then choose a Difficulty mode. Easy adds 2 to check results, and Hard subtracts 2. The optional Seed in Advanced settings sets the starting point for random rolls. The selected hero appears at the top with a large portrait, full attribute bars and ability. The Start adventure button shows the hero’s name and stays fixed at the bottom. Select Start adventure.',
        ],
      },
    ],
  },
  {
    title: ['Karakter létrehozása és hozzárendelése', 'Creating and assigning a character'],
    steps: [
      {
        title: ['Karaktergenerátor', 'Character creator'],
        text: [
          'A Beállítások Játék csoportjában nyisd meg a Karakterek nézetet, majd válaszd az Új karakter gombot. Írj be egy nevet és válassz kasztot. Az adottság, a pontok, a portré és a kalandok hozzárendelése a Haladó beállítások alatt nyitható meg. A Véletlen karakter gomb kitölti a nevet, a kasztot, az adottságot, a pontokat és a portrét.',
          'Open Characters from Settings and select New character. Enter a name and choose a class. Open Advanced settings for traits, points, portraits, and adventure assignments. Random character fills in the name, class, trait, points, and portrait.',
        ],
      },
      {
        title: ['Pontok és portré', 'Points and portrait'],
        text: [
          'Ossz el legfeljebb 4 pontot kézzel, vagy használd a Pontok sorsolása gombot. A megjelenített érték a kasztot, az adottságot és a kiosztott pontokat is tartalmazza, a felső határ 10. A Kasztportré cseréje a kaszt képei között vált. A Saját portré feltöltése JPEG-, PNG- vagy WebP-képet fogad, legfeljebb 8 MB és 16 megapixel méretben.',
          'Allocate up to 4 points manually or select Roll attributes. The displayed value includes class, trait, and allocated points, with a maximum of 10. Change class portrait switches between class images. Upload portrait accepts JPEG, PNG, or WebP images up to 8 MB and 16 megapixels.',
        ],
      },
      {
        title: ['Összes kaland és mentés', 'All stories and saving'],
        text: [
          'Az Összes kaland bejelölésével ez lesz a közös alapértelmezett karakter. Kikapcsolva pipáld be a kiválasztott kalandokat. Az űrlap tetején nyomd meg a Karakter mentése gombot. A mentett karakter a hozzárendelt könyvek Új játék képernyőjén jelenik meg.',
          'Check All stories to make this the shared default character. With it off, tick the adventures you want to assign. Select Save character at the top of the form. The saved character appears on the New game screen for the assigned adventures.',
        ],
      },
      {
        title: ['Karaktertár', 'Character library'],
        text: [
          'A kártyán a Szerkesztés, a Legyen alapértelmezett és a Törlés gombbal kezelheted a karaktert. A Kalandhoz rendelt karakterek listában kalandonként is választhatsz. Az egyedi hozzárendelés adja az Új játék képernyőn alapból kijelölt saját karaktert. Itt egy előre megírt hősre is válthatsz.',
          'Use Edit, Make default, or Delete on a character card. Adventure assignments lets you choose a character for each adventure. Your adventure assignment is selected by default on the New game screen. You can switch to a preset hero there.',
        ],
      },
    ],
  },
  {
    title: ['Jelenetek, döntések és próbák', 'Scenes, choices, and checks'],
    steps: [
      {
        title: ['Olvasómód és feladványsegítség', 'Reading mode and puzzle help'],
        text: [
          'A Beállításokban a Betűméret az olvasónézetet, a Könyvek arculata a könyvek színeit állítja. A Napló fejlécében az A− és A+ gombbal gyorsan átállíthatod a betűméretet. A Rejtvénysúgó alatt egyenként nyithatod meg a tippeket és külön a Megoldást. Egyes leletek a jelenetben megvizsgálhatók, és a Naplóban visszaolvashatók. Csatlakoztatott billentyűzettel az 1–9 gombok a megfelelő választást adják meg, egyetlen választásnál az Enter is elég.',
          'In Settings, Text size changes the reader and Books’ look changes the books’ colours. In the Journal header, A− and A+ change the text size quickly. In Puzzle hints, reveal hints one at a time or open Solution separately. Some evidence can be inspected in the scene and reread in the Journal. With a connected keyboard, keys 1-9 pick the matching choice, and Enter is enough when there is only one.',
        ],
      },
      {
        icon: 'next',
        title: ['Választás a jelenet végén', 'Making a choice'],
        text: [
          'Olvasd el a jelenetet, majd válassz az alatta lévő gombok közül. A válaszok más helyszínre vagy befejezéshez vezethetnek, és hatással lehetnek az életerődre, a tulajdonságaidra vagy a tárgyaidra. Néhány választás csak a feltételei teljesülésekor jelenik meg.',
          'Read the scene and select a choice below it. Choices can lead to different locations or endings and affect health, stats, or inventory. Some choices appear only when their conditions are met.',
        ],
      },
      {
        title: ['2d6-próba', '2d6 check'],
        text: [
          'A 2d6 jelölésnél a játék két hatoldalú kockával dob. A próba akkor sikeres, ha az összeg legfeljebb a tulajdonság értéke a tárgyak és a játékmód módosítóival együtt. A próbás választás alatt a célszámot és a kb. százalékos esélyt a dobás előtt is látod. A dobás után alulról felcsúszó panel mutatja a két kockát, az összeget, a célszámot, a Siker vagy Kudarc eredményt és az esélysávot; a Tovább a történetben gombbal, az Escape-pel vagy az Android vissza gombbal zárod be. Ha a próba megbukott, és a hős képességkártyája még használható rá, a panelen megjelenik a Kártya: … – újradobás gomb, amely ugyanabból a helyzetből, a kártyával dobja újra a próbát. Szerencse-próba után a Szerencse 1-gyel csökken, ha még van belőle. Egyes könyvek a feltételük miatt most nem elérhető választásokat is megmutatják szaggatott keretes, nem kattintható gombként, mellette a rövid feltétellel.',
          'A 2d6 badge means the game rolls two six-sided dice. The check succeeds at or below your stat plus item and difficulty modifiers. Under a choice with a check you also see the target and the approximate chance before you roll. After the roll, a panel slides up from the bottom with both dice, the total, the target, the Success or Failure result and a chance bar. Close it with Continue the story, Escape, or the Android back button. If the check failed and the hero card can still be used on it, the panel offers a Card: … – reroll button that replays the check from the same position with the card. A Luck check spends 1 Luck while you have any remaining. Some books also show choices that are unavailable for now as dashed, disabled buttons with the short requirement beside them.',
        ],
      },
      {
        title: ['Képességkártya és befejezés', 'Ability card and endings'],
        text: [
          'A Kártya gomb a mellette lévő döntést a kasztképességgel hajtja végre. Egy automatikus siker vagy egy tényleges újradobás elhasználja a képességet az adott játékban. A gyógyító képességet a Karakterlapon találod. Befejezés után az Új játék új próbálkozást indít, vagy visszaléphetsz a menübe.',
          'The Card button takes its associated choice using your class ability. An automatic success or an actual reroll spends the ability for that run. Healing abilities are on the character sheet. At an ending, choose New game to try again or return to the menu.',
        ],
      },
    ],
  },
  {
    title: ['Térkép és haladás', 'Map and progress'],
    steps: [
      {
        title: [
          'Felvonások, korábbi menetek és helyszínek',
          'Chapters, earlier runs and locations',
        ],
        text: [
          'Az Útvonallistát felvonásonként is csoportosíthatod. A Korábbi menetek felfedezései kapcsoló összevonja a rögzített útvonalakat a gráfon. A Csendes Jel Helyszíntérképe csak a bejárt állomásrészeket mutatja.',
          'You can group Route list by chapter. Discoveries from earlier runs combines your recorded routes on the graph. The Location map in Silent Signal shows only station areas you have visited.',
        ],
      },
      {
        icon: 'map',
        title: ['Bejárt útvonal', 'Route map'],
        text: [
          'Játék közben kattints a jelenet fölötti Térkép gombra, vagy nyisd meg a Napló Térkép fülét. Az Útvonallista legfelül mutatja az aktuális helyszínt, és minden visszatérést külön sorban jelez. Az Útvonalgráf csak az adott menetben meglátogatott jeleneteket és a ténylegesen bejárt kapcsolatokat rajzolja ki. A jelenet címére koppintva visszaolvashatod a szövegét, a játék helyzete közben megmarad.',
          'During play, select Map above the scene or open the Map tab in the Journal. Route list puts the current location first and lists repeat visits separately. Route graph draws only scenes visited in this run and the actual transitions between them. Select a scene title to reread the text while keeping your current position.',
        ],
      },
      {
        title: ['Felfedezett jelenetek', 'Scenes discovered'],
        text: [
          'A sáv azt mutatja, hány különböző jelenetet láttál a kaland összes jelenetéből. Egy visszatérés nem növeli a számlálót. A Befejezés elérve felirat külön jelzi, ha véget ért a játék, akkor is, ha más útvonalakon maradtak felfedezetlen jelenetek.',
          'The bar shows how many distinct scenes you have seen out of all scenes in the adventure. Revisits do not increase the count. Ending reached appears when your run ends, even if other routes still contain unexplored scenes.',
        ],
      },
      {
        title: ['Az útvonal mentése', 'Saving your route'],
        text: [
          'A kézi mentés és az automentés az útvonalat is tárolja. Régi mentés betöltésekor az útvonal rögzítése a betöltött helyszíntől indul, a sáv a rögzített jeleneteket számolja.',
          'Manual saves and autosaves include the route. When you load an older save, tracking starts at the loaded location and the bar counts the recorded scenes.',
        ],
      },
    ],
  },
  {
    title: ['Napló, felszerelés és mentések', 'Journal, equipment, and saves'],
    steps: [
      {
        webOnly: true,
        title: ['Hordozható mentés', 'Portable backup'],
        text: [
          'A Beállításokban nyisd meg a Játékosmentés exportálása és importálása részt. Az előnézetben látszanak a mentések dátumai. Az ütköző helyi mentések alapból megmaradnak. A saját kalandok csomagjait külön ZIP-ben viheted át.',
          'In Settings, open Export and import player data. The preview shows save dates. Conflicting local saves are kept by default. Transfer your own adventure packages separately as ZIPs.',
        ],
      },
      {
        title: ['Összefoglaló, dosszié és új ág', 'Recap, dossier and forks'],
        text: [
          'A Napló Jegyzetek fülén van az Eddig történt összefoglaló és a Bizonyítékdosszié. A Döntések történetében az Új ág innen az akkori állapotot nyitja meg. Az eredeti menethez kell egy szabad kézi mentéshely. A kaland adatlapján a Befejezésalbum mutatja az elért végeket. A befejezésnél az Összegzés a bejárt jeleneteket, a végső életerőt, a sikeres próbákat és a megtalált befejezéseket mutatja, a még nem megtaláltakat kérdőjellel. Innen új játékot indíthatsz ugyanazzal a hőssel, vagy a Vissza az elágazáshoz gombbal visszatérhetsz az utolsó olyan jelenethez, ahol másképp is dönthettél (ehhez szabad kézi mentéshely kell).',
          'Journal → Notes contains Story so far and the Evidence dossier. In Choice history, Fork from here restores that point in the run. The original run needs a free manual save slot. The Ending album on the adventure page lists discovered endings. At the ending, Summary shows scenes visited, final health, checks passed and endings found, with ? for the ones you have not found. From there you can start a new game with the same hero, or use Back to the branching point to return to the last scene where you could have chosen differently (this needs a free manual save slot).',
        ],
      },
      {
        icon: 'book',
        title: ['Napló játék közben', 'Journal during play'],
        text: [
          'Fekvő táblagépen a jelenet mellett jobb oldalon állandóan látszik a Karakterlap és a Felszerelés, ilyenkor az állapotsor el van rejtve. Az olvasó fejléce görgetéskor felül marad, és kissé áttetsző. A felső sáv Menü gombja alatt válaszd a Naplót, vagy koppints a kép alatti állapotsorra, amely az életerőt, a szerencsét és a képességkártya állapotát (Kész vagy Elhasználva) mutatja. A Karakter fülön látod a Karakterlapot, az életerőt és a képességet. A Felszerelés fül a tárgyakat mutatja. A Jegyzetek fülön láthatod a helyszínt és megnyithatod a mentéseket. A visszanyíl bezárja a Naplót.',
          'On a landscape tablet the character sheet and equipment stay visible beside the scene, and the status row is hidden. The reader header stays pinned and slightly translucent while you scroll. Choose Journal under the Menu button in the top bar, or tap the status row under the image, which shows health, luck and whether your ability card is Ready or Used. Character shows the character sheet, health, and ability. Equipment lists your items. Notes shows the location and gives access to saves. The back arrow closes the Journal.',
        ],
      },
      {
        title: ['Mentések', 'Saves'],
        text: [
          'A felső sáv Menü gombja alatti Mentések ponttal vagy a Napló Jegyzetek fülén nyisd meg a Mentések ablakot. Az Automentés a legutóbbi címkét viseli, a megtelt helyeken a jelenet bélyegképe, a hős, a helyszín és a mentés relatív ideje látszik, az üres helyen a Mentés ide: sor az aktuális jelenetet nevezi meg. A játék kalandonként egy automentést és három kézi helyet kezel. A Mentés felülírja a kiválasztott kézi helyet, a Betöltés visszaállítja az ott tárolt állást, a Törlés megerősítést kér, és a Mentés törlése gombbal ürül ki a hely; a Mégse, az Escape vagy az Android vissza gomb visszalép. A kaland indítómenüjében a Betöltés gombbal is elérheted a mentéseket.',
          'Open the Saves dialog with Saves under the Menu button in the top bar, or from the Journal’s Notes tab. The autosave carries a latest label, filled slots show the scene thumbnail, hero, location and relative time of the save, and an empty slot shows Save here: with the current scene. Each adventure has one autosave and three manual slots. Save overwrites the selected manual slot, Load restores that progress, and Delete asks you to confirm, then Delete save clears the slot; Cancel, Escape or the Android back button backs out. You can also reach saves from the adventure’s start menu using Load.',
        ],
      },
      {
        title: ['Hol vannak az adataim?', 'Where is my data?'],
        text: [
          'A mentések és a karakterek az adott böngészőprofilban tárolódnak. Másik eszközön vagy böngészőprofilban külön könyvtárad van. Ha az alkalmazás átmeneti tárhelyet jelez, az adatok újratöltéskor elveszhetnek. A régi mentés a mentéskori karaktert tölti vissza a Naplóba.',
          'Saves and characters are stored in this browser profile. Other devices and browser profiles have separate libraries. If the app reports temporary storage, data can be lost on reload. Loading an existing save restores the character as they were when it was saved.',
        ],
      },
    ],
  },
  {
    webOnly: true,
    title: [
      'Kaland szerkesztése, importálása és megosztása',
      'Editing, importing, and sharing adventures',
    ],
    steps: [
      {
        title: ['Jelenetkeresés és próbajáték', 'Scene search and playtest'],
        text: [
          'A Jelenetek keresése címre és azonosítóra szűr. A Felvonás szűrő és a Gráf megjelenítése segít eligazodni. Az Ide vezető döntések listázza a forrásokat. A Próbajáték innen alatt beállíthatod a hőst, a tárgyakat és az állapotot. A Feltételvizsgáló mutatja az elérhető és zárolt döntéseket.',
          'Search scenes filters by title and ID. The Chapter filter and Show graph help you navigate. Incoming choices lists the sources. Playtest from here lets you set the hero, items and state. Condition inspector lists available and locked decisions.',
        ],
      },
      {
        title: ['Történetszerkesztő', 'Story editor'],
        text: [
          'Nyisd meg a Beállításokat, majd a Történetszerkesztőt. Válaszd az Új kaland szerkesztése gombot, vagy egy meglévő kaland mellett a Szerkesztést. Beépített kaland másolatához adj új kalandazonosítót.',
          'Open Settings, then Story editor. Select Create an adventure or choose Edit beside an existing adventure. Use a new Adventure ID to save a copy of a built-in adventure.',
        ],
      },
      {
        title: ['Adatlap és kinézet', 'Details and theme'],
        text: [
          'Itt állíthatod be az azonosítót, a magyar és angol címet, leírást és műfajt, a játékidőt, a nehézséget, a közös tulajdonságok megfeleltetését, a borítót, a színeket és a betűtípust. Válaszd ki a kezdőcsomópontot és a nulla életerőhöz tartozó befejezést.',
          'Set the ID, Hungarian and English titles, descriptions and genres, play time, difficulty, shared attribute mappings, cover, colors, and typeface. Select the start node and the ending for zero health.',
        ],
      },
      {
        title: ['Történetgráf', 'Story graph'],
        text: [
          'Az Új jelenet és Új befejezés gombok bővítik a gráfot. A listában kattints egy elemre, majd töltsd ki a címet, a történetszöveget és opcionálisan a jelenetképet a leírásával. A Második nyelv szerkesztése kapcsolóval add meg a fordításokat. Befejezésnél válassz Túlélés vagy Halál típust.',
          'Add nodes with Add scene or Add ending. Select a node in the list, then enter its title, text, and optionally a scene image with a description. Use Edit secondary language to add translations. For an ending, choose Survival or Death.',
        ],
      },
      {
        title: ['Döntések és próbák szerkesztése', 'Editing choices and checks'],
        text: [
          'A Választás hozzáadása után írd be a gomb szövegét. Egyszerű választásnál egy Célt adj meg, próbánál válassz tulajdonságot, majd állítsd be külön a siker és a kudarc útvonalát. A Haladó adatok alatt a JSON megnyitása elérhetővé teszi többek között a tárgyakat, feltételeket és fordításokat. Az Alkalmazás gomb érvényesíti a JSON-módosítást.',
          'Select Add choice and enter the button text. A simple choice needs one Target. For a check, select an attribute and set separate routes for success and failure. Under Advanced data, Open JSON exposes items, conditions, translations, and more. Select Apply to use the JSON changes.',
        ],
      },
      {
        title: ['Ellenőrzés, mentés és ZIP', 'Validation, saving, and ZIP'],
        text: [
          'Az Ellenőrzés megmutatja a csomaghibákat. A Mentés a könyvtárba vagy a Mentés másolatként után a kaland megjelenik a Kalandpolcon. Megosztáshoz használd a ZIP letöltése gombot. A másik játékos a Történetszerkesztőben a ZIP importálása gombbal adhatja a csomagot a saját polcához. Az AI szerzői útmutató letölthető segítség új csomag készítéséhez.',
          'Validate reports package errors. Save to library or Save a copy makes the adventure appear on the Adventure Shelf. Use Download ZIP to share it. Another player can use Import ZIP in the Story editor to add the package to their shelf. The downloadable AI authoring guide covers creating new packages.',
        ],
      },
    ],
  },
];
