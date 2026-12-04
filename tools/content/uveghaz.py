# Az üvegház – tartalomgenerátor (a hash-ek és hivatkozások miatt generált JSON).
# Futtatás: python3 uveghaz.py <kimeneti könyvtár>
import hashlib, json, os, sys

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
SALT = 'c71e4a9d2b8f06e35a1c7d9b4e2f8a60'
H = lambda q, o: hashlib.sha256(f'{SALT}:{q}:{o}'.encode()).hexdigest()


def t(hu, en=None):
    return {'hu': hu, **({'en': en} if en else {})}


def w(name, data):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write('\n')


# ---------- Idő ----------
DAY = 1440
def at(day, hh, mm=0):
    return (day - 1) * DAY + hh * 60 + mm

D1, D2, D3 = at(1, 8), at(2, 8), at(3, 8)
END1, END2, END3 = at(1, 22), at(2, 22), at(3, 22)
HO_OLVAD = at(1, 12)
HANNA_EGET = at(2, 21)
BORBELY_INDUL = at(3, 14)

# ---------- Feltétel-segédek ----------
def before(time):
    return {'type': 'clockBefore', 'time': time}
def not_(c):
    return {'type': 'not', 'condition': c}
def all_(*cs):
    return {'type': 'all', 'conditions': list(cs)}
def any_(*cs):
    return {'type': 'any', 'conditions': list(cs)}
def flag(f, value=None):
    return {'type': 'flag', 'flag': f, **({'value': value} if value is not None else {})}
def clue(c):
    return {'type': 'hasClue', 'clueId': c}
def found(c):
    return {'type': 'contradictionFound', 'contradiction': c}
def heard(s):
    return {'type': 'heard', 'statement': s}
def hero(h):
    return {'type': 'hero', 'heroId': h}
def add(c):
    return {'type': 'addClue', 'clueId': c}
def setflag(f):
    return {'type': 'setFlag', 'flag': f}

OPEN = before(END3)  # a harmadik nap végéig lehet nyomozni

# ---------- manifest, hősök ----------
w('manifest.json', {
    'version': 1,
    'id': 'uveghaz',
    'title': t('Az üvegház', 'The Glasshouse'),
    'description': t(
        '1937 januárja, Svábhegy. A hóvihar három napra elzárja a Vértessy-villát. Reggel a háziasszonyt holtan találják a belülről zárt, kihűlt üvegházban, és eltűnik a legritkább orchideája. Hat ember, egy halott, és három nap, mielőtt a hó elolvad. Nehéz nyomozás: nem fér bele minden, és ami elveszett, nem jön vissza.',
        'January 1937, Svábhegy. A blizzard cuts off the Vértessy villa for three days. In the morning the lady of the house is found dead in the frozen glasshouse, locked from the inside, and her rarest orchid is gone. Six people, one body, and three days before the snow melts. A hard case: you cannot do everything, and what is lost stays lost.'),
    'genre': t('Krimi, 1937', 'Crime, 1937'),
    'difficulty': 'hard',
    'minutes': 360, 'cover': 'images/cover.svg',
    'defaultLocale': 'hu',
    'statLabels': {
        'reflex': t('Éberség', 'Alertness'),
        'technika': t('Szakértelem', 'Expertise'),
        'kitartas': t('Kitartás', 'Endurance'),
        'szerencse': t('Szerencse', 'Luck'),
    },
    'theme': {'background': '#14191a', 'surface': '#1f2627', 'accent': '#8fb996', 'text': '#eef2ee', 'font': 'system'},
    'characterMode': 'preset',
    'clock': {
        'start': D1,
        'display': 'hhmm',
        'deadlines': [
            {'id': 'akta', 'at': D1 + 1, 'effects': [add('e_akta')], 'once': True},
            {'id': 'ho_olvad', 'at': HO_OLVAD, 'effects': [setflag('ho_elolvadt')], 'once': True},
            {'id': 'nap1_vege', 'at': END1, 'effects': [], 'exit': {'type': 'goToChapter', 'chapterId': 'ejszaka', 'entry': 'elso_ejszaka'}, 'once': True},
            {'id': 'hanna_eget', 'at': HANNA_EGET, 'effects': [setflag('level_elegett')], 'once': True},
            {'id': 'nap2_vege', 'at': END2, 'effects': [], 'exit': {'type': 'goToChapter', 'chapterId': 'ejszaka', 'entry': 'masodik_ejszaka'}, 'once': True},
            {'id': 'borbely_indul', 'at': BORBELY_INDUL, 'effects': [setflag('borbely_elment')], 'once': True},
            {'id': 'nap3_vege', 'at': END3, 'effects': [], 'exit': {'type': 'goToChapter', 'chapterId': 'ejszaka', 'entry': 'utolso_ejszaka'}, 'once': True},
        ],
    },
})

w('heroes.json', [
    {
        'id': 'vera', 'name': 'Szalai Vera', 'role': 'Kárszakértő, Pannonia Biztosító',
        'description': 'Harmincegy éves, a biztosító legfiatalabb kárszakértője. Mindent felír, és semmit nem felejt el. A villába az orchidea biztosítása miatt jött – a vihar itt tartotta.',
        'stats': {'reflex': 8, 'technika': 9, 'kitartas': 6, 'szerencse': 5, 'eletero': 6},
        'card': {'id': 'vera_jegyzet', 'name': 'Precíz jegyzet', 'description': 'Egy Szakértelem-próba újradobható.', 'options': [{'type': 'reroll', 'stats': ['technika']}]},
    },
    {
        'id': 'bence', 'name': 'Kardos Bence', 'role': 'Kárszakértő, Pannonia Biztosító',
        'description': 'Vera kollégája, egykori rendőrtiszt. Az emberek megnyílnak neki – a cselédek különösen. Az iratokkal kevésbé türelmes.',
        'stats': {'reflex': 7, 'technika': 6, 'kitartas': 8, 'szerencse': 7, 'eletero': 7},
        'card': {'id': 'bence_bizalom', 'name': 'Bizalmas szó', 'description': 'Egy Kitartás-próba újradobható.', 'options': [{'type': 'reroll', 'stats': ['kitartas']}]},
    },
])

w('items.json', [
    {'id': 'zseblampa', 'name': 'Zseblámpa', 'description': 'Vera táskájából. Gyenge, de világít.'},
    {'id': 'csipesz', 'name': 'Hosszú csipesz', 'description': 'A kertészeti szerszámok közül.'},
    {'id': 'kulcscsomo', 'name': 'Hanna kulcscsomója', 'description': 'A szobák pótkulcsai.'},
])

w('chapters.json', {
    'start': 'bevezeto',
    'deathEndingId': 'lezaratlan',
    'chapters': [
        {'id': 'bevezeto', 'engine': 'story', 'file': 'bevezeto.json', 'title': t('Érkezés', 'Arrival')},
        {'id': 'villa', 'engine': 'exploration', 'file': 'villa.json', 'title': t('A villa', 'The villa')},
        {'id': 'nyomozas', 'engine': 'deduction', 'file': 'nyomozas.json', 'title': t('Nyomozás', 'Investigation')},
        {'id': 'ejszaka', 'engine': 'story', 'file': 'ejszaka.json', 'title': t('Éjszakák', 'Nights')},
        {'id': 'epilogus', 'engine': 'story', 'file': 'epilogus.json', 'title': t('Epilógus', 'Epilogue')},
    ],
    'flags': [
        {'id': 'ho_elolvadt'}, {'id': 'level_elegett'}, {'id': 'borbely_elment'}, {'id': 'borbely_feltartva'},
        {'id': 'fekete_takarit'}, {'id': 'kovetted_feketet'}, {'id': 'borond_nyitva'}, {'id': 'kulcs_engedely'},
    ],
})

LEZARATLAN = {'kind': 'ending', 'id': 'lezaratlan', 'title': 'Lezáratlan akta',
              'text': 'Az ügy lezáratlan maradt. A hó elolvadt, a csendőrök megérkeztek, és senki nem kérdezte meg tőled, mit láttál.',
              'endingType': 'death'}

# ---------- Bevezető (story) ----------
w('bevezeto.json', {
    'startNodeId': 'erkezes', 'deathEndingId': 'lezaratlan',
    'nodes': [
        {'kind': 'scene', 'id': 'erkezes', 'title': 'A fogaskerekű utolsó járata',
         'text': 'Január 13., este hét. A Svábhegyre kapaszkodó fogaskerekű az utolsó járat, amely aznap fölér: mögötted a sínek eltűnnek a hóban. A Pannonia Biztosító küldött ide, hogy felmérd Vértessy Ilona orchideagyűjteményét – a ritka Dendrobium vertessyanum biztosítását a gyűjtőnő maga kérte megemelni, ahogy az életbiztosítását is. A villa ablakai sárgán világítanak a viharban.',
         'choices': [{'id': 'be', 'text': 'Becsengetsz', 'target': 'vacsora'}]},
        {'kind': 'scene', 'id': 'vacsora', 'title': 'Vacsora hat vendéggel',
         'text': 'Az asztalfőn Vértessy Gáspár, a bankár: udvarias, fáradt, sokszor néz az órájára. Mellette Ilona – vékony, éles szemű asszony, aki a vacsora alatt kétszer is a szívére teszi a kezét. Dr. Fekete Ármin, a család régi orvosa, figyelmeztetően bólint: „A cseppjeit ne felejtse, Ilona.” Lenke, a „unokahúg”, festékfoltos ujjakkal piszkálja a levest, és nem szól senkihez. Borbély Elek, a gyűjtő, egész este az üvegházról kérdez. Hanna, a fiatal szobalány hordja fel a tálakat; Marosi, a kertész, egyszer bejön szólni, hogy a kazán rendben van, és bort szagol a levegő, amikor elmegy.',
         'choices': [{'id': 'figyel', 'text': 'Figyeled, ki kire néz', 'target': 'feszultseg'}]},
        {'kind': 'scene', 'id': 'feszultseg', 'title': 'Apró repedések',
         'text': 'Desszertnél Ilona letesz egy borítékot Hanna tálcájára, és halkan mond neki valamit. Fekete doktor elsápad, aztán nevet egy kicsit túl hangosan. Gáspár éjfélre pezsgőt ígér – „új év, új kezdet, ha megkésve is”. Borbély megkérdezi, megnézheti-e reggel a Dendrobiumot; Ilona azt feleli, a virág nem eladó, „sem pénzért, sem barátságért”. Lenke feláll, és szó nélkül kimegy. Fél tizenegykor mindenki visszavonul. A vihar egész éjjel üti az ablakot.',
         'choices': [{'id': 'alszik', 'text': 'Lefekszel', 'target': 'reggel'}]},
        {'kind': 'scene', 'id': 'reggel', 'title': 'Január 14., reggel nyolc',
         'text': 'Sikoltás. Hanna áll a folyosón, kezében egy tálca, a csésze a padlón. Az üvegházban Ilona fekszik a gyűjtemény közepén, hálóköntösben, mozdulatlanul. Az üveg belül zúzmarás; a kazán halott. Az ajtó belülről zárva, a kulcs a zárban, ráfagyva – Marosinak kell lefeszítenie. A Dendrobium helyén üres cserép. Gáspár a falnak dől. Fekete doktor letérdel, és kijelenti: szívroham, és a hideg. A telefonvonal halott, az utat elzárta a hó. Három nap, mondja Marosi, mire a hómarók feljutnak. Addig te vagy itt az egyetlen, aki nem tartozik a házhoz.',
         'choices': [{'id': 'nekilat', 'text': 'Nekilátsz: az üvegházzal kezded', 'target': 'chapter:villa#uveghaz'}]},
        LEZARATLAN,
    ],
})

# ---------- A villa (exploration) ----------
R = lambda x, y, w_, h_: {'type': 'rect', 'x': x, 'y': y, 'w': w_, 'h': h_}
BORBELY_ITT = any_(flag('borbely_feltartva'), not_(flag('borbely_elment')))
HALL_EXIT = {'id': 'hallba', 'label': t('A hallba – kihallgatások', 'To the hall – interviews'), 'to': 'uveghaz',
             'area': R(0, 88, 22, 12), 'effects': [{'type': 'goToChapter', 'chapterId': 'nyomozas'}]}

def loc(id_, title, x, y, exits, hotspots):
    return {'id': id_, 'title': title, 'image': f'images/{id_}.jpg', 'map': {'x': x, 'y': y},
            'exits': exits + [dict(HALL_EXIT)], 'hotspots': hotspots}

TIME_X = 2  # a villa minden művelete ennyiszer tart a „természetes” időnél (nehézség)

def ex(id_, label, to, area, minutes=5, **extra):
    return {'id': id_, 'label': label, 'to': to, 'area': area, 'cost': {'minutes': minutes * TIME_X}, **extra}

def hs(obj, area, visible=None):
    return {'id': 'h_' + obj, 'object': obj, 'area': area, **({'visible': visible} if visible else {})}

def obj(id_, name, states, interactions, initial=None):
    return {'id': id_, 'name': name, 'initial': initial or states[0][0],
            'states': [{'id': s, 'text': tx} for s, tx in states], 'interactions': interactions}

def look(id_, text, clues=(), minutes=10, when=None, state=None, extra_effects=(), once=True, verb='examine'):
    i = {'id': id_, 'verb': verb, 'text': text, 'cost': {'minutes': minutes * TIME_X},
         'effects': [add(c) for c in clues] + list(extra_effects)}
    if once: i['once'] = True
    if when: i['when'] = when
    if state: i['state'] = state
    return i

locations = [
    loc('uveghaz', t('Az üvegház', 'The glasshouse'), 50, 20,
        [ex('u_kazan', t('A kazánházba'), 'kazanhaz', R(80, 55, 18, 30)),
         ex('u_haz', t('Vissza a házba (folyosó)'), 'folyoso', R(2, 55, 18, 30))],
        [hs('holttest', R(35, 55, 30, 25)), hs('ajtozar', R(5, 20, 12, 30)), hs('ures_polc', R(60, 15, 20, 25)),
         hs('gyuszuviragok', R(20, 15, 18, 25)), hs('homero', R(85, 10, 10, 15))]),
    loc('kazanhaz', t('A kazánház', 'The boiler room'), 80, 30,
        [ex('k_uveg', t('Az üvegházba'), 'uveghaz', R(2, 40, 18, 40)),
         ex('k_kert', t('Ki a kertbe (hátsó ajtó)'), 'kert', R(80, 40, 18, 40), 10)],
        [hs('kazan', R(35, 20, 30, 50)), hs('kazannaplo', R(70, 15, 10, 15)), hs('hatso_ajto', R(82, 5, 15, 30))]),
    loc('kert', t('A hátsó kert', 'The back garden'), 85, 60,
        [ex('kert_k', t('Vissza a kazánházba'), 'kazanhaz', R(2, 40, 18, 40), 10)],
        [hs('ho_nyomok', R(25, 55, 50, 30)), hs('szemetes', R(80, 60, 15, 25))]),
    loc('folyoso', t('Az emeleti folyosó', 'The upstairs corridor'), 40, 50,
        [ex('f_uveg', t('Le az üvegházba'), 'uveghaz', R(45, 80, 15, 18)),
         ex('f_halo', t('Ilona hálószobája'), 'haloszoba', R(2, 30, 15, 40)),
         ex('f_dolg', t('Gáspár dolgozószobája'), 'dolgozoszoba', R(20, 30, 15, 40)),
         ex('f_konyv', t('A könyvtár'), 'konyvtar', R(40, 30, 15, 40)),
         ex('f_mut', t('Lenke műterme (padlás)'), 'muterem', R(60, 5, 15, 30)),
         ex('f_vend', t('A vendégszárny'), 'vendegszarny', R(80, 30, 18, 40)),
         ex('f_konyha', t('Le a konyhába'), 'konyha', R(62, 80, 15, 18))],
        [hs('falioras', R(45, 10, 10, 15))]),
    loc('haloszoba', t('Ilona hálószobája', "Ilona's bedroom"), 20, 40,
        [ex('h_f', t('Vissza a folyosóra'), 'folyoso', R(85, 30, 13, 50))],
        [hs('mimozas_vaza', R(10, 20, 15, 25)), hs('ejjeliszekreny', R(30, 45, 15, 20)), hs('agy', R(45, 40, 35, 35)),
         hs('szonyeg', R(30, 80, 40, 15))]),
    loc('dolgozoszoba', t('Gáspár dolgozószobája', "Gáspár's study"), 25, 65,
        [ex('d_f', t('Vissza a folyosóra'), 'folyoso', R(85, 30, 13, 50))],
        [hs('iroasztal', R(30, 40, 35, 30)), hs('papucs', R(75, 70, 15, 15)), hs('eskuvoi_foto', R(10, 15, 15, 20)),
         hs('pancelszekreny', R(55, 10, 20, 25))]),
    loc('konyvtar', t('A könyvtár', 'The library'), 40, 75,
        [ex('kv_f', t('Vissza a folyosóra'), 'folyoso', R(85, 30, 13, 50))],
        [hs('uvegszekreny', R(20, 15, 30, 50)), hs('herbarium', R(60, 45, 20, 25))]),
    loc('muterem', t('Lenke műterme', "Lenke's studio"), 55, 85,
        [ex('m_f', t('Le a folyosóra'), 'folyoso', R(85, 30, 13, 50))],
        [hs('portre', R(30, 15, 30, 45)), hs('kave', R(70, 65, 15, 15)), hs('fiok', R(5, 60, 15, 20))]),
    loc('vendegszarny', t('A vendégszárny', 'The guest wing'), 70, 75,
        [ex('v_f', t('Vissza a folyosóra'), 'folyoso', R(2, 30, 13, 50))],
        [hs('borbely_cipo', R(20, 70, 15, 15), BORBELY_ITT), hs('borond', R(40, 55, 20, 25), BORBELY_ITT),
         hs('orvosi_taska', R(70, 50, 15, 20)), hs('receptkonyv', R(70, 25, 15, 15))]),
    loc('konyha', t('A konyha', 'The kitchen'), 60, 55,
        [ex('ko_f', t('Fel a folyosóra'), 'folyoso', R(2, 30, 13, 50))],
        [hs('teas_talca', R(30, 50, 20, 20)), hs('kandallo', R(65, 30, 25, 40)), hs('kulcstarto', R(5, 15, 12, 20))]),
]

objects = [
    obj('holttest', t('Ilona holtteste', "Ilona's body"),
        [('alap', t('Ilona a hideg kövön fekszik, hálóköntösben. Az arca nyugodt; az ajka kékes.'))],
        [look('nez', t('Fölé hajolsz. A köntös szegélyén és a vállán sárga virágpor: mimóza. A sarkán a köntös ráncai felfelé gyűrődtek – mintha a vállánál fogva húzták volna. A keze ökölbe szorult, a körme alatt zöldes festék? Nem: növényi nedv.'),
              ['e_kontos_por', 'e_huzasnyom'], 20),
         look('nez_vera', t('Szakértő szemmel: a hullafoltok a hátán vannak, de a test oldalt fekszik. Órákig feküdt máshol, mielőtt ide hozták.'),
              ['e_hullafolt'], 15, when=hero('vera'))]),
    obj('ajtozar', t('Az üvegház ajtaja', 'The glasshouse door'),
        [('alap', t('Vastag üvegajtó, a zár most fel van feszítve.'))],
        [look('nez', t('A zár belső oldalán, a kulcs feje körül friss, fényes karcolások – mintha kívülről, a kulcslyukon át egy csipesszel forgatták volna el a kulcsot. A belülről zárt ajtó tehát nem bizonyít semmit.'),
              ['e_zar_karcolas'], 15)]),
    obj('ures_polc', t('Az üres polc', 'The empty shelf'),
        [('alap', t('A Dendrobium vertessyanum helye: üres cserép, körülötte tőzegmorzsák.'))],
        [look('nez', t('A tőzegmorzsák csíkban vezetnek a kazánház felé, nem a ház felé. Aki a virágot vitte, a hátsó úton ment ki.'),
              ['e_ures_polc'], 10)]),
    obj('gyuszuviragok', t('Gyűszűvirág-ágyás', 'Foxglove bed'),
        [('alap', t('Lila gyűszűvirágok sora. Ilona gyógynövényként tartotta.')),
         ('takaritva', t('A gyűszűvirág-ágyás rendezett – túlságosan is. Valaki éjjel elegyengette a földet, és a vágott szárakat eltüntette.'))],
        [look('nez', t('Több szárról frissen vágtak le leveleket – ollóval, nem tépve. A vágásokon még nedves a nedv. A gyűszűvirág levele: digitalis. Kis adagban szívgyógyszer, nagyban méreg.'),
              ['e_gyuszu_vagas'], 15, when=not_(flag('fekete_takarit'))),
         look('emlek', t('Itt guggolt éjjel Fekete doktor, és a földet egyengette. Felírod, amit láttál: ő tüntette el a vágásokat.'),
              ['e_fekete_ejjel'], 5, when=flag('kovetted_feketet'))]),
    obj('homero', t('Minimum-maximum hőmérő', 'Min–max thermometer'),
        [('alap', t('Higanyos hőmérő a falon, két jelzőpálcikával.'))],
        [look('nez', t('A minimum-jelző mínusz négy foknál áll. Az üvegház éjjel fagypont alá hűlt: a hideg miatt a halál időpontja a testből nem állapítható meg pontosan. Ha valaki ezt akarta, jól csinálta.'),
              ['e_homero'], 10)]),
    obj('kazan', t('A kazán', 'The boiler'),
        [('alap', t('Hideg vaskazán, a tűztér tele hamuval.'))],
        [look('nez', t('A tüzelőanyag nem fogyott el: a tűztér félig tele szénnel. A tápszelep kézzel elzárva, ütközésig. Ez nem üzemzavar: valaki leállította.'),
              ['e_szelep'], 15)]),
    obj('kazannaplo', t('A kazánnapló', 'The boiler log'),
        [('alap', t('Zsírfoltos füzet a kazán melletti szögön.'))],
        [look('nez', t('Marosi kerek, nehézkes betűi: „este 10 – feltöltve”. Alatta egy másik kéz, szálkás, dőlt írással: „1:10 – leállítva, szelephiba”. A szelep nem hibás.'),
              ['e_kazannaplo'], 10)]),
    obj('hatso_ajto', t('A kazánház hátsó ajtaja', 'The back door'),
        [('alap', t('A kertre nyíló vasajtó.'))],
        [look('nez', t('Nincs bereteszelve, pedig Marosi szerint minden este bezárja. A küszöbön olvadt hó és tőzeg.'),
              ['e_hatso_ajto'], 10)]),
    obj('ho_nyomok', t('Nyomok a hóban', 'Tracks in the snow'),
        [('alap', t('A hátsó kert friss havát tócsák és sár tarkítja.'))],
        [look('nez', t('Két mély, párhuzamos csík vezet a ház hátsó lépcsőjétől a kazánház ajtajáig – valakit vonszoltak. Mellettük nagy, lapos papucsnyomok. És egy harmadik nyomsor: cipő, hajnalban, a kazánháztól a vendégszárny ablaka alá.'),
              ['e_vonszolas_nyom', 'e_cipo_nyom'], 15, when=not_(flag('ho_elolvadt')))]),
    obj('szemetes', t('Kerti szemetes', 'Garden bin'),
        [('alap', t('Fedeles bádogkuka a fal tövében.'))],
        [look('nez', t('Egy összegyűrt papírzacskó, zöld foltokkal, és benne egy kis darab gyűszűvirág-levél. A zacskón patikai pecsét: „Dr. F. Á. – rendelő”.'),
              ['e_zacsko'], 10, when=flag('kovetted_feketet'))]),
    obj('falioras', t('Az álló falióra', 'The grandfather clock'),
        [('alap', t('Öreg álló óra a folyosó végén. Pontosan jár.'))],
        [look('nez', t('Hanna szerint a tea fél tizenegykor ment fel – ezt az óra ütése szerint tudja. Az óra hibátlanul jár: az idők, amiket a ház népe mond, egymáshoz mérhetők.'),
              [], 5, once=False)]),
    obj('mimozas_vaza', t('Mimózás váza', 'Vase of mimosa'),
        [('alap', t('Sárga mimóza a komódon – a házban csak itt van ilyen.'))],
        [look('nez', t('A mimóza szirmai a komódról a szőnyegre hullottak, mintha valaki nekiment volna a komódnak. Ugyanez a virágpor van a halott köntösén.'),
              ['e_mimoza'], 10)]),
    obj('ejjeliszekreny', t('Az éjjeliszekrény', 'The bedside table'),
        [('alap', t('Olvasólámpa, egy könyv, egy szívcseppes üveg kanállal.'))],
        [look('nez', t('A szívcseppes üveg félig üres. A címke dr. Fekete kézírása: „Ilona – esténként 15 csepp”, keltezés: 1936. november 2. A folyadék zöldes, és keserű, földes szaga van.'),
              ['e_cseppek'], 15),
         look('vera', t('Megszagolod a kanalat, és a lámpa fényénél megnézed: apró, zöld rostok az alján. Ez nem patikai készítmény – ezt otthon áztatták.'),
              ['e_rostok'], 10, when=hero('vera'))]),
    obj('agy', t('Ilona ágya', "Ilona's bed"),
        [('alap', t('Az ágy felhajtva, a párna a padlón.'))],
        [look('nez', t('A takaró félrecsúszott, a párnahuzaton nyál és egy kis, sárgás folt – hányás. Ilona itt lett rosszul. A papucsai az ágy mellett: mezítláb vitték el innen.'),
              ['e_agy'], 15)]),
    obj('szonyeg', t('A szőnyeg', 'The rug'),
        [('alap', t('Perzsaszőnyeg az ágy és az ajtó között.'))],
        [look('nez', t('A rojtok az ajtó felé gyűrődtek, egy csíkban. Valakit az ágytól az ajtóig húztak.'),
              ['e_szonyeg'], 10)]),
    obj('iroasztal', t('Gáspár íróasztala', "Gáspár's desk"),
        [('alap', t('Rendezett asztal, iratok, töltőtoll.'))],
        [look('nez', t('A bank felszólítása: január 20-ig fedezetet kell felmutatni, különben csőd. Mellette egy levél vázlata Gáspár szálkás, dőlt kézírásával.'),
              ['e_csod', 'e_gaspar_iras'], 15)]),
    obj('papucs', t('Papucs a radiátoron', 'Slippers on the radiator'),
        [('alap', t('Gáspár bőrpapucsa a radiátoron szárad.'))],
        [look('nez', t('A talpán még nedves a bőr, a varrásban tőzegmorzsa és hókása. Ebben a papucsban valaki éjjel kint járt a kertben.'),
              ['e_papucs'], 10)]),
    obj('eskuvoi_foto', t('Esküvői fénykép', 'Wedding photograph'),
        [('alap', t('Ezüstkeretes fénykép a falon: Ilona fiatalon, egy bajuszos férfi oldalán – nem Gáspár.')),
         ('megforditva', t('A kép hátoldala: „Halmi Kornél és Ilona, 1916. Kornél † 1919. XI. 12.”'))],
        [{'id': 'fordit', 'verb': 'push', 'state': 'alap', 'setState': 'megforditva', 'cost': {'minutes': 5},
          'text': t('Leveszed a falról és megfordítod. A hátoldalon Ilona kézírása: „Halmi Kornél és Ilona, 1916. Kornél † 1919. XI. 12.” Ilona első férje. Erről a vacsoránál senki nem beszélt.'),
          'effects': [add('e_kornel')]}]),
    obj('pancelszekreny', t('Páncélszekrény', 'Safe'),
        [('alap', t('Falba süllyesztett páncélszekrény, nyitva.'))],
        [look('nez', t('Benne a Pannonia új életbiztosítási kötvénye Ilona nevére: a biztosítási összeg a duplája a réginek, hatályos 1937. január 14., 0 óra 0 perctől. Kedvezményezett: Vértessy Gáspár.'),
              ['e_kotveny'], 15)]),
    obj('uvegszekreny', t('Az üveges könyvszekrény', 'Glass bookcase'),
        [('zarva', t('Zárt üveges szekrény, négyjegyű számzárral. Benne orvosi könyvek és egy köteg irat.')),
         ('nyitva', t('A szekrény nyitva.'))],
        [{'id': 'kod', 'verb': 'input', 'puzzle': 'szekreny_kod', 'state': 'zarva'},
         look('olvas', t('Az iratok közt egy boncolási jegyzőkönyv másolata, 1919. november: Halmi Kornél. A halál oka: morfinmérgezés. Mellette a hivatalos halotti bizonyítvány: „szívbénulás” – aláírás: dr. Fekete Ármin. A kettő közül csak az egyik lehet igaz. Ilona ceruzával aláhúzta a morfint.'),
              ['e_boncolas'], 20, state='nyitva')], initial='zarva'),
    obj('herbarium', t('Ilona herbáriuma', "Ilona's herbarium"),
        [('alap', t('Vaskos, préselt növényekkel teli mappa.'))],
        [look('nez', t('A Digitalis purpurea lapján Ilona jegyzete: „Szívre: 1 levél forrázata hatásos. 5–6 levél: halálos. Íze keserű, a forrázat zöld. Ármin szerint veszélyes a házban tartani.”'),
              ['e_herbarium'], 15)]),
    obj('portre', t('Ilona portréja', "Ilona's portrait"),
        [('alap', t('Félkész olajportré a festőállványon.')), ('megforditva', t('A vászon hátoldala, ceruzával teleírva.'))],
        [{'id': 'fordit', 'verb': 'push', 'state': 'alap', 'setState': 'megforditva', 'cost': {'minutes': 5},
          'text': t('Megfordítod a vásznat. A hátoldalon Ilona sietős sorai, január 10-ei dátummal: „Ármin hazudott Kornélról. Láttam a boncolást. Holnap levelet írok neki: vagy maga megy el a hatósághoz, vagy én viszem.” Lenke valószínűleg sosem fordította meg.'),
          'effects': [add('e_festmeny')]}]),
    obj('kave', t('Két kávéscsésze', 'Two coffee cups'),
        [('alap', t('Két csésze az ablakpárkányon; az egyiken rúzsnyom.'))],
        [look('nez', t('Az egyik csésze peremén Hanna rúzsa – ugyanaz a halvány rózsaszín, amit a konyhában is láttál. A zaccban még nedvesség: éjjel itta valaki.'),
              ['e_kave'], 10)]),
    obj('fiok', t('Lenke fiókja', "Lenke's drawer"),
        [('zarva', t('Zárt fiók.')), ('nyitva', t('Nyitott fiók, levelekkel.'))],
        [{'id': 'nyit', 'verb': 'use', 'item': 'kulcscsomo', 'state': 'zarva', 'setState': 'nyitva', 'cost': {'minutes': 5},
          'text': t('Hanna pótkulcsa nyitja. Egy születési anyakönyvi kivonat: Lenke anyja „Halmi Ilona”. Lenke nem unokahúg – Ilona lánya, akit örökbe adtak. Az örökösök listája ezzel megváltozik.'),
          'effects': [add('e_orokbe')]}], initial='zarva'),
    obj('borbely_cipo', t('Borbély cipője', "Borbély's shoes"),
        [('alap', t('Drága, angol bőrcipő az ajtó mellett.'))],
        [look('nez', t('A cipő éle vizes foltos, a varrásban sötét tőzegmorzsa – ugyanaz, mint az üres polc körül. A cipőkanál mellett egy marék hókása olvad.'),
              ['e_tozeg_cipo'], 10)]),
    obj('borond', t('Borbély bőröndje', "Borbély's suitcase"),
        [('zarva', t('Nehéz bőr bőrönd, lakattal.')), ('nyitva', t('A bőrönd nyitva, a kettős fenék kiemelve.'))],
        [{'id': 'nez_zarva', 'verb': 'examine', 'state': 'zarva', 'cost': {'minutes': 5},
          'text': t('Lakattal zárva. Erőszakkal nem nyitod fel – ehhez Borbély beleegyezése kell, vagy egy jó ok.')},
         {'id': 'nyit', 'verb': 'open', 'state': 'zarva', 'when': flag('borond_nyitva'), 'setState': 'nyitva', 'cost': {'minutes': 10},
          'text': t('Borbély kinyitja a lakatot. A bőrönd kettős feneke alatt, nedves tőzegbe és újságpapírba csavarva: a Dendrobium vertessyanum. Él.'),
          'effects': [add('e_orchidea')]}], initial='zarva'),
    obj('orvosi_taska', t('Fekete orvosi táskája', "Fekete's medical bag"),
        [('alap', t('Kopott fekete orvosi táska az asztalon.'))],
        [look('nez', t('Sztetoszkóp, fecskendők, üvegcsék. Egy kis porcelán mozsár – a mozsártörő mélyedésében zöld nedv száradt be. Orvos ritkán hord mozsarat vizitre.'),
              ['e_mozsar'], 15)]),
    obj('receptkonyv', t('Fekete receptkönyve', "Fekete's prescription book"),
        [('alap', t('Kis bőrkötéses receptkönyv.'))],
        [look('nez', t('December 20.: „Vértessy Ilona – szívcsepp, új üveg, 15 csepp esténként.” Az éjjeliszekrényen lévő üveg címkéje novemberi. A decemberi üveg nincs a hálószobában.'),
              ['e_recept'], 15)]),
    obj('teas_talca', t('Hanna teás tálcája', "Hanna's tea tray"),
        [('alap', t('Ezüsttálca két csészével és egy jegyzetlappal.'))],
        [look('nez', t('Hanna ceruzás cédulája: „Asszonyom teája 22.30 – fel, cseppek is.” A cseppes kanalat Hanna hozta le reggel: zöldes maradék tapad rá.'),
              ['e_talca'], 10)]),
    obj('kandallo', t('A konyhai kandalló', 'The kitchen hearth'),
        [('alap', t('A kandallóban hamu.')), ('egett', t('Friss hamu, papírfoszlányokkal.'))],
        [look('nez', t('A hamuban egy félig elégett levél sarka: „…a boncolást… Kornél… vagy feljelentem…” A többi elégett.'),
              ['e_hamu'], 10, when=all_(flag('level_elegett'), not_(clue('e_level'))))]),
    obj('kulcstarto', t('Kulcstartó tábla', 'Key board'),
        [('alap', t('A konyhaajtó mellett a ház pótkulcsai lógnak.')), ('ures', t('A pótkulcsok helye üres.'))],
        [{'id': 'elvesz', 'verb': 'take', 'state': 'alap', 'setState': 'ures', 'cost': {'minutes': 5},
          'when': flag('kulcs_engedely'),
          'text': t('Hanna bólint: viheted. A pótkulcscsomó nálad van.'),
          'effects': [{'type': 'addItem', 'itemId': 'kulcscsomo'}]}]),
]

# V4.1: kóddal rajzolt jelenetek és tárgyképek (tools/content/uveghaz_scenes.py).
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import uveghaz_scenes  # noqa: E402
uveghaz_scenes.cover(OUT)
uveghaz_scenes.apply(locations, objects, OUT)

w('villa.json', {
    'start': 'uveghaz', 'map': True,
    'locations': locations, 'objects': objects, 'combinations': [],
    'puzzles': [{
        'id': 'szekreny_kod', 'kind': 'digits', 'length': 4,
        'title': t('Számzár', 'Combination lock'),
        'prompt': t('Négyjegyű számzár. Ilona számára fontos dátum lehet – hónap és nap.', 'A four-digit lock. Probably a date that mattered to Ilona – month and day.'),
        'salt': '5e0b9a7c3d1f2e4a6b8c0d2e4f6a8b0c',
        'hashes': [hashlib.sha256(b'5e0b9a7c3d1f2e4a6b8c0d2e4f6a8b0c:1112').hexdigest()],
        'hints': [t('Ki halt meg ebben a családban, és mikor? Nézz körül a dolgozószobában.'),
                  t('Hónap, aztán nap: november tizenkettő.')],
        'hintCost': {'minutes': 60},
        'onSolve': {'text': t('Kattan a zár. A szekrény nyitva.'), 'setState': 'nyitva'},
        'onFail': {'text': t('A zár nem enged.')},
    }],
})

# ---------- Nyomozás (deduction) ----------
def st(id_, text, lie=False, visible=None, effects=None):
    s = {'id': id_, 'text': text}
    if lie: s['lie'] = True
    if visible: s['visible'] = visible
    if effects: s['effects'] = effects
    return s

def topic(id_, label, statements, visible=None, minutes=None):
    tp = {'id': id_, 'label': label, 'statements': statements}
    if visible: tp['visible'] = visible
    if minutes: tp['cost'] = {'minutes': minutes}
    return tp

def person(id_, name, role, topics, present=None, absent=None, trust=None):
    p = {'id': id_, 'name': name, 'role': role, 'topics': topics, 'portrait': f'images/arc_{id_}.jpg'}
    p['present'] = all_(OPEN, present) if present else OPEN
    p['absentText'] = absent or t('Most nem tud veled beszélni.')
    if trust: p['trust'] = trust
    return p

persons = [
    person('gaspar', t('Vértessy Gáspár'), t('A férj, bankár'), [
        topic('ejszaka', t('Hol volt éjjel?'), [
            st('g_aludt', t('Fél tizenegykor lefeküdtem, és reggelig aludtam. Altatót vettem be – a bank miatt napok óta nem alszom.'), lie=True),
            st('g_beismer_kazan', t('…Jó. Egykor felébredtem. Átmentem hozzá. Hideg volt már. Azt hittem, a szíve – Ármin mindig mondta, hogy egyszer így lesz. Levittem az üvegházba. Leállítottam a kazánt. Bezártam az ajtót, a kulcsot csipesszel fordítottam el kívülről. Nem öltem meg. Csak… kellett még néhány óra.'),
               visible=any_(found('c_gaspar_naplo'), found('c_gaspar_papucs'))),
        ]),
        topic('ilona', t('Ilona egészsége'), [
            st('g_sziv', t('Évek óta szívbeteg. Ármin kezelte, cseppeket kapott. Tegnap este is fájt a szíve, láttad.')),
        ]),
        topic('bank', t('A bank és a pénz'), [
            st('g_bank_rendben', t('A bankkal minden rendben. Átmeneti nehézség, semmi több.'), lie=True),
            st('g_bank_beismer', t('Csőd szélén állunk. Január huszadikáig fedezet kell. Ilona tudta. Ő maga javasolta a kötvényt – azt mondta, ha vele történne valami, legalább engem ne vigyen el az adósság.'),
               visible=found('c_gaspar_csod')),
        ]),
        topic('kotveny', t('Az új életbiztosítás'), [
            st('g_kotveny_nem', t('Biztosítás? Azt Ilona intézte. Nem tudom, mikor lép hatályba.'), lie=True),
            st('g_kotveny_ok', t('Éjféltől élt. Ha éjfél előtt halt meg, a régi, fele akkora összeg jár, és az nem menti meg a házat. Ezért kellett a hideg. Hogy senki ne tudja megmondani, mikor.'),
               visible=found('c_gaspar_kotveny')),
        ], visible=any_(clue('e_kotveny'), clue('e_akta'))),
        topic('borbely', t('Borbély Elek'), [
            st('g_borbely', t('Borbély évek óta akarja a Dendrobiumot. Tegnap negyvenezer pengőt ajánlott. Ilona kinevette.')),
        ]),
    ], present=not_(any_(before(at(1, 15)), all_(not_(before(at(2, 14))), before(at(2, 17))))),
        absent=t('Gáspár a szobájában fekszik – Fekete doktor nyugtatót adott neki. Első nap délután háromtól, második nap öt után beszélhetsz vele; második nap kettőtől ötig alszik.'), trust=2),

    person('fekete', t('dr. Fekete Ármin'), t('Háziorvos, régi barát'), [
        topic('halal', t('A halál oka'), [
            st('f_szivroham', t('Szívroham, kétségtelenül. Ilona szíve gyenge volt, és a hideg megadta a kegyelemdöfést. Megírom a halotti bizonyítványt, amint lejutunk.')),
        ]),
        topic('este', t('Hol volt este?'), [
            st('f_aludt', t('Tíz órakor már a szobámban voltam, és aludtam. A vihartól ugyan nehezen.'), lie=True),
            st('f_ido_beismer', t('Rendben, igen, benéztem hozzá háromnegyed tizenegykor. Panaszkodott a szívére. Megnéztem a pulzusát, és megmondtam, hogy vegye be a cseppjeit. Ennyi. Nem akartam, hogy rossz fényt vessen rám.'),
               visible=found('c_fekete_ido')),
        ]),
        topic('cseppek', t('Ilona szívcseppjei'), [
            st('f_cseppek', t('Digitalis-készítmény, patikai. Tizenöt csepp esténként. Decemberben írtam fel új üveget.')),
            st('f_cseppek_rossz', t('…A novemberi üveg? Talán ő töltötte újra. Ilona értett a növényekhez, mindig kísérletezett. Talán ő maga keverte túl erősre.'),
               visible=found('c_fekete_uveg')),
        ]),
        topic('kez', t('A bekötött ujja'), [
            st('f_kez', t('Ez? Megvágtam magam borotválkozás közben. Semmiség.'), lie=True),
            st('f_kez_beismer', t('…Az üvegházban vágtam meg. Az ollóval. Gyűszűvirágot szedtem – Ilonának, a gyógyszeréhez. Ő kérte.'),
               visible=found('c_fekete_kez')),
        ], visible=heard('f_szivroham')),
        topic('kornel', t('Halmi Kornél'), [
            st('f_kornel', t('Kornél? Ilona első férje. Régen volt. Szívbénulás, ha jól emlékszem. Szomorú történet, nem szívesen beszélek róla.'), lie=True),
            st('f_kornel_beismer', t('Tizennyolc éve hibáztam. Túl sok morfint adtam Kornélnak, és megijedtem. Szívbénulást írtam. Ilona sosem tudta – egészen a múlt hétig. Levelet írt: vagy feljelentem magam, vagy ő teszi meg. Harminc év praxis. A nevem. Én… én csak a cseppjeit erősítettem meg. Tudtam, mit csinálok.'),
               visible=any_(found('c_fekete_level'), found('c_fekete_festmeny'), found('c_fekete_boncolas'))),
        ], visible=any_(clue('e_kornel'), clue('e_boncolas'), clue('e_festmeny'), clue('e_level'), clue('e_hamu'))),
    ], trust=3),

    person('lenke', t('Vértessy Lenke'), t('A „unokahúg”, festő'), [
        topic('este', t('Hol volt este?'), [
            st('l_muterem', t('A műteremben festettem. Hannával. Kávéztunk, beszélgettünk éjfélig. Kérdezze meg őt.')),
        ]),
        topic('ilona', t('Milyen volt Ilonával?'), [
            st('l_ilona', t('Nagynéném volt. Szigorú. Nem szeretett – vagy nem tudta megmutatni. Mindegy már.'), lie=True),
            st('l_anya', t('Az anyám volt. Tizenkilenc éves koromban tudtam meg, egy véletlen levélből. Ő sosem mondta ki. Kornél halála után adott örökbe, mert nem bírt volna egy gyereket. Most már sosem fogja kimondani.'),
               visible=found('c_lenke_orokbe')),
        ]),
        topic('festmeny', t('A portré'), [
            st('l_festmeny', t('Ilona ült nekem, az utolsó héten minden délután. Furcsa volt, ideges, sokat írt valamit. A vászon hátára is firkált, de nem néztem meg – az ő dolga.')),
        ]),
        topic('fekete', t('dr. Fekete'), [
            st('l_fekete', t('Ármin bácsi? Gyerekkorom óta ismerem. Az utolsó héten Ilona kerülte. Egyszer hallottam, hogy azt mondja neki: „Tudom, mit tettél.”')),
        ], visible=heard('l_festmeny')),
    ], present=not_(before(at(1, 16))), absent=t('Lenke bezárkózott a szobájába. Az első nap délután négy előtt senkit nem enged be.'), trust=2),

    person('marosi', t('Marosi János'), t('Kertész'), [
        topic('kazan', t('A kazán'), [
            st('m_kazan', t('Este tízkor feltöltöttem, ahogy mindig. Szénnel, rendesen, reggelig elég. Beírtam a naplóba.'),
               effects=[add('e_marosi_vallomas')]),
            st('m_szelep', t('A szelep? Az nem romlik el, kérem. Azt elzárni kell, kézzel, erővel.'), visible=clue('e_szelep')),
        ]),
        topic('ejszaka', t('Mit csinált éjjel?'), [
            st('m_aludt', t('Aludtam a kertészlakban. Nem hallottam semmit.'), lie=True),
            st('m_bevallja', t('…Ittam. Egy kicsit. Egy óra körül kimentem a budira, és láttam: a gazda húzott valamit a hóban, a kazánház felé. Egy hosszú, világos valamit. Azt hittem, részeg vagyok. Reggel tudtam meg, mi volt.'),
               visible=found('c_marosi_ital')),
        ]),
        topic('hatso_ajto', t('A hátsó ajtó'), [
            st('m_ajto', t('Minden este bereteszelem. Tegnap is. Ha nyitva volt, valaki kinyitotta belülről.')),
        ], visible=clue('e_hatso_ajto')),
        topic('gyuszu', t('A gyűszűvirágok'), [
            st('m_gyuszu', t('Az asszony gyógynövénynek tartotta. A doktor úr mindig mondta, hogy veszélyes. Tegnap délután a doktor úr maga kért tőlem ollót az üvegházhoz.'),
               visible=any_(clue('e_gyuszu_vagas'), clue('e_herbarium'), flag('fekete_takarit'))),
        ]),
    ], present=not_(any_(
        all_(not_(before(at(1, 18))), before(at(2, 8))),
        all_(not_(before(at(2, 18))), before(at(3, 8))),
        not_(before(at(3, 18))))),
        absent=t('Marosi este hat után a kertészlakban iszik. Reggel nyolckor beszélhetsz vele.'), trust=3),

    person('hanna', t('Pap Hanna'), t('Szobalány'), [
        topic('tea', t('Az esti tea'), [
            st('h_tea', t('Fél tizenegykor vittem fel az asszonyom teáját és a cseppjeit. Akkor még élt. Azt mondta, keserű a cseppje, és fintorgott.'),
               effects=[add('e_hanna_tea')]),
            st('h_fekete_latta', t('Háromnegyed tizenegykor, amikor lejöttem a műteremből egy csészéért, láttam a doktor urat kijönni az asszonyom szobájából. Az ajtót nagyon halkan húzta be.'),
               visible=any_(heard('h_alibi'), hero('bence')), effects=[add('e_hanna_fekete')]),
        ]),
        topic('lenke', t('Lenke kisasszony'), [
            st('h_alibi', t('Tíztől éjfélig a műteremben voltam vele. Kávéztunk. Szegény kisasszony sírt – az asszonyomról beszélt. Egyszer lejöttem egy tiszta csészéért, de csak egy percre.'),
               effects=[add('e_hanna_alibi')]),
        ]),
        topic('level', t('A boríték a tálcán'), [
            st('h_level_nem', t('Boríték? Nem emlékszem semmilyen borítékra, kérem.'), lie=True),
            st('h_level', t('…Az asszonyom adta. Azt mondta, ha vele bármi történik, égessem el, ne kerüljön senki kezébe. Itt van nálam. Nem olvastam el. Ha akarja, odaadom – de ma este meg kell tennem, amit ígértem.'),
               visible=all_(any_(found('c_hanna_level'), found('c_hanna_level2'), hero('bence')), not_(flag('level_elegett'))),
               effects=[add('e_level')]),
            st('h_level_elegett', t('…Volt egy levél. Az asszonyom adta, hogy ha bármi történik vele, égessem el. Tegnap este elégettem, ahogy ígértem. A hamu még a kandallóban van. Bocsásson meg.'),
               visible=all_(any_(found('c_hanna_level'), found('c_hanna_level2'), hero('bence')), flag('level_elegett'))),
            st('h_kulcsok', t('Ha kell, a pótkulcsokat is viheti a konyhából. Mindent, csak derüljön ki, mi történt.'),
               visible=any_(found('c_hanna_level'), found('c_hanna_level2'), hero('bence')),
               effects=[setflag('kulcs_engedely')]),
        ]),
        topic('hajnal', t('Látott valakit hajnalban?'), [
            st('h_hajnal', t('Ötkor keltem tüzet rakni. A vendégszárny felől valaki ment a kazánház felé, kabátban, hóna alatt egy dobozzal. Borbély úr kabátja volt, a prémes gallérú.'),
               effects=[add('e_hanna_borbely')]),
        ], visible=any_(heard('h_tea'), heard('h_alibi'))),
    ], trust=4),

    person('borbely', t('Borbély Elek'), t('Gyűjtő, vendég'), [
        topic('orchidea', t('Az orchidea'), [
            st('b_orchidea', t('Tragédia. A világ legritkább Dendrobiuma, és most elfagyott vagy ellopták. Én tegnap ajánlatot tettem rá, ez igaz, de Ilona nemet mondott. Elfogadtam.')),
            st('b_ejjel', t('Éjjel? Ki sem mozdultam a szobámból. Reggelig aludtam.'), lie=True),
            st('b_beismer', t('Rendben. Hajnalban lementem. A kazánház ajtaja nyitva volt, az üvegház hideg, és Ilona… ott feküdt. Halott volt, nem én öltem meg. A virág megfagyott volna. Elvittem. Megmentettem. A bőröndben van, nézze meg, ha akarja.'),
               visible=any_(found('c_borbely_cipo'), found('c_borbely_hanna')),
               effects=[setflag('borbely_feltartva'), setflag('borond_nyitva')]),
        ]),
        topic('ilona', t('Ilona és Ön'), [
            st('b_ilona', t('Riválisok voltunk, de tiszteltük egymást. Ő mindig nyert. Ha valaki ártott neki, az nem én voltam – nekem élve kellett, hogy eladja.')),
        ]),
        topic('fekete', t('Fekete doktor'), [
            st('b_fekete', t('A doktor? Hajnalban, amikor lementem, a gyűszűvirágok közt egy olló feküdt a földön. Akkor nem gondoltam semmire.'),
               visible=heard('b_beismer'), effects=[add('e_borbely_ollo')]),
        ]),
    ], present=any_(flag('borbely_feltartva'), not_(flag('borbely_elment'))),
        absent=t('Borbély elindult gyalog a hóban a falu felé, a bőröndjével. Elment.'), trust=3),
]

def evid(id_, title, text, cat):
    return {'id': id_, 'title': title, 'text': text, 'category': cat}

evidence = [
    evid('e_akta', t('A Pannonia aktája'), t('A te aktád: Vértessy Ilona életbiztosítását és az orchidea biztosítását január 14-től emelték. Kérelmező: Ilona.'), 'document'),
    evid('e_kontos_por', t('Virágpor a köntösön'), t('Sárga mimózapor a halott köntösén. Az üvegházban nincs mimóza.'), 'observation'),
    evid('e_huzasnyom', t('Gyűrött köntös'), t('A köntös felfelé gyűrődött: a vállánál fogva húzták.'), 'observation'),
    evid('e_hullafolt', t('Hullafoltok'), t('A hullafoltok a hátán, a test oldalt fekszik: órákig máshol feküdt.'), 'observation'),
    evid('e_zar_karcolas', t('Karcolások a záron'), t('A kulcsot kívülről, csipesszel is el lehetett fordítani.'), 'object'),
    evid('e_ures_polc', t('Tőzegcsík az üres polcnál'), t('A virágot a kazánház felé vitték ki.'), 'observation'),
    evid('e_gyuszu_vagas', t('Vágott gyűszűvirág'), t('Ollóval vágott, friss digitalis-levelek hiányoznak.'), 'observation'),
    evid('e_homero', t('Mínusz négy fok'), t('Az üvegház éjjel fagypont alá hűlt: a halál ideje a testből nem állapítható meg.'), 'object'),
    evid('e_szelep', t('Elzárt szelep'), t('A kazánt kézzel állították le; szén volt bőven.'), 'object'),
    evid('e_kazannaplo', t('Kazánnapló'), t('„este 10 – feltöltve” (Marosi). „1:10 – leállítva, szelephiba” (szálkás, dőlt írás).'), 'document'),
    evid('e_hatso_ajto', t('Nyitott hátsó ajtó'), t('A kazánház kerti ajtaja nem volt bereteszelve; tőzeg a küszöbön.'), 'observation'),
    evid('e_vonszolas_nyom', t('Vonszolás nyoma a hóban'), t('Két csík a ház hátsó lépcsőjétől a kazánházig, mellette lapos papucsnyomok.'), 'observation'),
    evid('e_cipo_nyom', t('Hajnali cipőnyomok'), t('Cipőnyomok a kazánháztól a vendégszárny ablaka alá.'), 'observation'),
    evid('e_zacsko', t('Zöld foltos zacskó'), t('Papírzacskó gyűszűvirág-levéllel; pecsét: „Dr. F. Á. – rendelő”.'), 'object'),
    evid('e_mimoza', t('Mimóza a hálószobában'), t('A házban csak a hálószobában van mimóza; a szirmok a szőnyegen.'), 'observation'),
    evid('e_cseppek', t('A szívcseppes üveg'), t('Fekete novemberi címkéje; zöldes, keserű, földszagú folyadék.'), 'object'),
    evid('e_rostok', t('Zöld rostok a kanálon'), t('Házilag áztatott növényi kivonat, nem patikai szer.'), 'observation'),
    evid('e_agy', t('Az ágy'), t('Ilona az ágyában lett rosszul (hányás a párnán); mezítláb vitték el.'), 'observation'),
    evid('e_szonyeg', t('A szőnyeg rojtjai'), t('Valakit az ágytól az ajtóig húztak.'), 'observation'),
    evid('e_csod', t('A bank felszólítása'), t('Január 20-ig fedezet kell, különben csőd.'), 'document'),
    evid('e_gaspar_iras', t('Gáspár kézírása'), t('Szálkás, dőlt betűk.'), 'document'),
    evid('e_papucs', t('Gáspár nedves papucsa'), t('Hókása és tőzeg a talpán: éjjel kint járt benne.'), 'object'),
    evid('e_kornel', t('Az esküvői fénykép'), t('„Halmi Kornél és Ilona, 1916. Kornél † 1919. XI. 12.”'), 'document'),
    evid('e_kotveny', t('Az új kötvény'), t('Kétszeres összeg, hatályos 1937. január 14., 0:00-tól. Kedvezményezett: Gáspár.'), 'document'),
    evid('e_boncolas', t('A boncolás és a bizonyítvány'), t('Halmi Kornél, 1919: boncolás szerint morfinmérgezés; Fekete bizonyítványa szerint szívbénulás.'), 'document'),
    evid('e_herbarium', t('A herbárium lapja'), t('Digitalis: 1 levél gyógyít, 5–6 öl. Keserű, zöld forrázat.'), 'document'),
    evid('e_festmeny', t('A portré hátoldala'), t('Ilona, jan. 10.: „Ármin hazudott Kornélról… vagy maga megy el a hatósághoz, vagy én viszem.”'), 'document'),
    evid('e_kave', t('Két kávéscsésze'), t('Hanna rúzsa az egyiken; éjjel itták.'), 'object'),
    evid('e_orokbe', t('Lenke anyakönyvi kivonata'), t('Lenke anyja: Halmi Ilona.'), 'document'),
    evid('e_tozeg_cipo', t('Tőzeg Borbély cipőjén'), t('Ugyanaz a tőzeg, mint az üres polcnál.'), 'object'),
    evid('e_orchidea', t('Az orchidea a bőröndben'), t('A Dendrobium vertessyanum Borbély bőröndjének kettős fenekében – él.'), 'object'),
    evid('e_mozsar', t('Mozsár Fekete táskájában'), t('Zöld nedv száradt be a mozsárba.'), 'object'),
    evid('e_recept', t('A receptkönyv'), t('Dec. 20.: új üveg szívcsepp. Az éjjeliszekrényen a novemberi üveg áll.'), 'document'),
    evid('e_talca', t('Hanna cédulája'), t('„Asszonyom teája 22.30 – fel, cseppek is.”'), 'document'),
    evid('e_hamu', t('Elégett levél maradéka'), t('„…a boncolást… Kornél… vagy feljelentem…”'), 'document'),
    evid('e_level', t('Ilona levele Feketének'), t('„Ármin, láttam Kornél boncolását. Holnap estig adok időt: vagy feljelented magad, vagy én viszem a hatósághoz.” – Jan. 13.'), 'document'),
    evid('e_marosi_vallomas', t('Marosi: tízkor feltöltötte'), t('A kertész este tízkor feltöltötte a kazánt, és beírta.'), 'testimony'),
    evid('e_hanna_tea', t('Hanna: 22:30-kor élt'), t('Ilona 22:30-kor még élt; keserűnek mondta a cseppjét.'), 'testimony'),
    evid('e_hanna_fekete', t('Hanna: Fekete 22:45-kor'), t('Fekete háromnegyed tizenegykor jött ki Ilona szobájából.'), 'testimony'),
    evid('e_hanna_alibi', t('Lenke alibije'), t('Hanna tíztől éjfélig Lenkével volt a műteremben.'), 'testimony'),
    evid('e_hanna_borbely', t('Hanna: Borbély hajnalban'), t('Ötkor Borbély kabátban, dobozzal ment a kazánház felé.'), 'testimony'),
    evid('e_borbely_ollo', t('Olló a gyűszűvirágok közt'), t('Borbély hajnalban ollót látott a gyűszűvirág-ágyásban.'), 'testimony'),
    evid('e_fekete_ejjel', t('Fekete éjjel az üvegházban'), t('Az első éjjel Fekete az üvegházban eltüntette a gyűszűvirágon a vágásokat.'), 'observation'),
    # Összevetésekből
    evid('k_gaspar_naplo', t('A napló hamis sora Gáspáré'), t('A „szelephiba” bejegyzést Gáspár írta – és a szelep nem hibás.'), 'observation'),
    evid('k_nem_uveghaz', t('Nem az üvegházban halt meg'), t('A mimózapor és a hullafoltok szerint a hálószobában halt meg, és utána vitték át.'), 'observation'),
    evid('k_digitalis', t('Digitalis-kivonat a cseppekben'), t('A cseppekben házilag áztatott gyűszűvirág-kivonat volt – halálos adag.'), 'observation'),
    evid('k_fekete_keszitette', t('Fekete készítette a kivonatot'), t('A vágott gyűszűvirág és Fekete mozsara: a kivonatot ő áztatta.'), 'observation'),
    evid('k_idoablak', t('Az időablak'), t('22:30-kor élt; 22:45-kor Fekete nála volt; egykor Gáspár halva találta.'), 'observation'),
    evid('k_kotveny_ok', t('Miért kellett a hideg'), t('A kétszeres kötvény éjféltől élt, a csőd fenyegetett: a halálnak „éjfél után” kellett történnie.'), 'observation'),
    evid('k_borbely_ut', t('Borbély vitte a virágot'), t('A polc tőzege Borbély cipőjén, és hajnali nyomai a kazánháztól.'), 'observation'),
]

def syn(id_, a, b, gives, text):
    return {'id': id_, 'a': a, 'b': b, 'gives': gives, 'text': text}

syntheses = [
    syn('s_naplo_iras', 'e_kazannaplo', 'e_gaspar_iras', 'k_gaspar_naplo',
        t('A „szelephiba” betűi – a szálkás, dőlt írás – Gáspár levélvázlatáéval azonosak. A kazánt Gáspár állította le, és hazudott róla a naplóban.')),
    syn('s_por_mimoza', 'e_kontos_por', 'e_mimoza', 'k_nem_uveghaz',
        t('A köntösön lévő mimózapor csak a hálószobából származhat. Ilona ott halt meg, és utána vitték le.')),
    syn('s_hullafolt_agy', 'e_hullafolt', 'e_agy', 'k_nem_uveghaz',
        t('A hullafoltok és az ágy: Ilona órákig a hátán feküdt a hálószobában, mielőtt oldalt fektetve az üvegházba került.')),
    syn('s_cseppek_herbarium', 'e_cseppek', 'e_herbarium', 'k_digitalis',
        t('Zöld, keserű, földszagú – pontosan, ahogy Ilona a herbáriumban a gyűszűvirág forrázatát leírta. A cseppekben nem patikai szer volt, hanem házi kivonat.')),
    syn('s_rostok_talca', 'e_rostok', 'e_talca', 'k_digitalis',
        t('Ugyanaz a zöld maradék a kanálon és a tálca kanalán: Ilona este ebből a kivonatból kapott.')),
    syn('s_gyuszu_mozsar', 'e_gyuszu_vagas', 'e_mozsar', 'k_fekete_keszitette',
        t('Ollóval vágott gyűszűvirág, és egy mozsár, amelyben zöld nedv száradt be. Fekete itt, a házban áztatta a kivonatot.')),
    syn('s_zacsko_fekete', 'e_zacsko', 'e_fekete_ejjel', 'k_fekete_keszitette',
        t('Amit éjjel eltüntetett, azt a kukába dobta – a saját rendelője zacskójában. Fekete tüntette el a gyűszűvirág nyomait, mert ő szedte.')),
    syn('s_ido', 'e_hanna_tea', 'e_hanna_fekete', 'k_idoablak',
        t('Fél tizenegykor élt és keserűnek mondta a cseppet; negyedórával később Fekete jött ki a szobájából. A méreg este fél tizenegy és tizenegy között jutott belé.')),
    syn('s_kotveny_csod', 'e_kotveny', 'e_csod', 'k_kotveny_ok',
        t('A régi kötvény fele akkora, és nem menti meg a bankot; az új éjféltől él. Gáspárnak az kellett, hogy Ilona „éjfél után” haljon meg – ezért a hideg, ezért az üvegház.')),
    syn('s_akta_csod', 'e_akta', 'e_csod', 'k_kotveny_ok',
        t('A biztosítás 14-étől emelt összege és a 20-ai csőd: Gáspárnak minden azon múlt, hogy a halál éjfél utánra essen.')),
    syn('s_tozeg', 'e_tozeg_cipo', 'e_ures_polc', 'k_borbely_ut',
        t('A cipőn ugyanaz a sötét tőzeg, mint az üres polc körül, és a csík a kazánház felé vezet. Borbély ott járt, ahol a virág eltűnt.')),
    syn('s_nyomok', 'e_cipo_nyom', 'e_hatso_ajto', 'k_borbely_ut',
        t('A hajnali cipőnyomok a nyitva hagyott kazánházi ajtótól a vendégszárny ablakáig vezetnek. A virágot ezen az úton vitték.')),
]

def con(id_, statement, evidence_, text, reveals=None, effects=None):
    c = {'id': id_, 'statement': statement, 'evidence': evidence_, 'text': text}
    if reveals: c['reveals'] = reveals
    if effects: c['effects'] = effects
    return c

contradictions = [
    con('c_gaspar_naplo', 'g_aludt', 'k_gaspar_naplo',
        t('— Aludt? Akkor ki írta be egy óra tízkor a kazánnaplóba, hogy „szelephiba”? Mert az ön keze írása, és a szelep nem hibás.'),
        ['g_beismer_kazan']),
    con('c_gaspar_papucs', 'g_aludt', 'e_papucs',
        t('— A papucsa a radiátoron szárad. Hókása és tőzeg van a talpán. Aki aludt, nem sétál éjjel a kertben.'),
        ['g_beismer_kazan']),
    con('c_gaspar_marosi', 'g_aludt', 'e_vonszolas_nyom',
        t('— A hóban vonszolás nyoma vezet a hátsó lépcsőtől a kazánházig, és mellette lapos papucsnyomok. Ön volt az.'),
        ['g_beismer_kazan']),
    con('c_gaspar_csod', 'g_bank_rendben', 'e_csod',
        t('— Január huszadikáig fedezet kell, vagy csőd. Ezt nevezi átmeneti nehézségnek?'), ['g_bank_beismer']),
    con('c_gaspar_kotveny', 'g_kotveny_nem', 'k_kotveny_ok',
        t('— Pontosan tudta, hogy az új kötvény éjféltől él. Azért zárta a hidegbe, hogy senki ne tudja megmondani, mikor halt meg.'),
        ['g_kotveny_ok']),
    con('c_fekete_ido', 'f_aludt', 'e_hanna_fekete',
        t('— Hanna látta önt háromnegyed tizenegykor kijönni Ilona szobájából. Ekkor aludt?'), ['f_ido_beismer']),
    con('c_fekete_ido2', 'f_aludt', 'k_idoablak',
        t('— Fél tizenegykor élt, és ön negyedórával később ott volt nála. Ne mondja, hogy aludt.'), ['f_ido_beismer']),
    con('c_fekete_uveg', 'f_cseppek', 'e_recept',
        t('— Decemberben új üveget írt fel. Akkor miért a novemberi üveg állt az éjjeliszekrényen, zöldes lével?'), ['f_cseppek_rossz']),
    con('c_fekete_uveg2', 'f_cseppek', 'k_digitalis',
        t('— A cseppekben nem patikai szer volt. Házi gyűszűvirág-kivonat, halálos adagban.'), ['f_cseppek_rossz']),
    con('c_fekete_kez', 'f_kez', 'e_gyuszu_vagas',
        t('— A gyűszűvirágokat ollóval vágták, tegnap. Ön pedig borotválkozás közben vágta meg az ujját?'), ['f_kez_beismer']),
    con('c_fekete_kez2', 'f_kez', 'e_borbely_ollo',
        t('— Borbély hajnalban egy ollót látott a gyűszűvirágok közt. Ugyanazt, amit Marosi adott önnek délután.'), ['f_kez_beismer']),
    con('c_fekete_level', 'f_kornel', 'e_level',
        t('— „Ármin, láttam Kornél boncolását.” Ilona írta önnek, két nappal ezelőtt.'), ['f_kornel_beismer']),
    con('c_fekete_festmeny', 'f_kornel', 'e_festmeny',
        t('— A portré hátára Ilona azt írta: „Ármin hazudott Kornélról.” Mit hazudott?'), ['f_kornel_beismer']),
    con('c_fekete_boncolas', 'f_kornel', 'e_boncolas',
        t('— Kornél boncolása morfinmérgezést mondott. Az ön bizonyítványa szívbénulást.'), ['f_kornel_beismer']),
    con('c_lenke_orokbe', 'l_ilona', 'e_orokbe',
        t('— „Anyja: Halmi Ilona.” Nem a nagynénje volt.'), ['l_anya']),
    con('c_marosi_ital', 'm_aludt', 'e_vonszolas_nyom',
        t('— Valaki egy óra körül vonszolt valamit a hóban, az ön ablaka alatt. Tényleg semmit nem hallott?'), ['m_bevallja']),
    con('c_marosi_ital2', 'm_aludt', 'e_kazannaplo',
        t('— Tízkor feltöltötte, egy óra tízkor pedig valaki „leállította”. Ha aludt, honnan tudja, hogy nem ön volt?'), ['m_bevallja']),
    con('c_hanna_level', 'h_level_nem', 'e_festmeny',
        t('— Ilona azt írta, levelet ír Feketének. Tegnap este egy borítékot tett a tálcájára. Hol van az a levél, Hanna?'),
        ['h_level', 'h_level_elegett', 'h_kulcsok']),
    con('c_hanna_level2', 'h_level_nem', 'e_boncolas',
        t('— Ilona megtalálta Kornél boncolását. Tegnap este egy borítékot adott önnek. Kinek szólt?'),
        ['h_level', 'h_level_elegett', 'h_kulcsok']),
    con('c_borbely_cipo', 'b_ejjel', 'k_borbely_ut',
        t('— Az üres polc tőzege az ön cipőjén van, és a nyomai a kazánháztól az ablakáig vezetnek.'), ['b_beismer']),
    con('c_borbely_hanna', 'b_ejjel', 'e_hanna_borbely',
        t('— Hanna hajnali ötkor látta önt, prémes gallérú kabátban, egy dobozzal a kazánház felé menni.'), ['b_beismer']),
]
# Az ellentmondások `reveals`-e mindig ugyanannak a személynek az állítása (a h_kulcsok is Hannáé).

# ---------- Ügytábla ----------
def q(id_, prompt, options, right, support):
    return {'id': id_, 'prompt': prompt, 'options': [{'id': o, 'label': l} for o, l in options],
            'solution': [H(id_, right)], 'support': support}

SUSPECTS = [('gaspar', t('Vértessy Gáspár')), ('fekete', t('dr. Fekete Ármin')), ('lenke', t('Vértessy Lenke')),
            ('marosi', t('Marosi János')), ('hanna', t('Pap Hanna')), ('borbely', t('Borbély Elek'))]
questions = [
    q('tettes', t('Ki ölte meg Vértessy Ilonát?'), SUSPECTS + [('senki', t('Senki – természetes halál'))], 'fekete',
      [['c_fekete_ido', 'k_fekete_keszitette'], ['c_fekete_uveg2', 'c_fekete_kez2']]),
    q('modszer', t('Hogyan halt meg?'),
      [('sziv', t('Szívroham')), ('fagy', t('Megfagyott az üvegházban')), ('digitalis', t('Gyűszűvirág-kivonat (digitalis) a szívcseppjeiben')),
       ('arzen', t('Arzén (rágcsálóirtó) a teájában')), ('fojtas', t('Megfojtották'))], 'digitalis',
      [['s_cseppek_herbarium'], ['c_fekete_uveg', 'e_hanna_tea']]),
    q('hely', t('Hol halt meg?'),
      [('uveghaz', t('Az üvegházban')), ('haloszoba', t('A hálószobájában')), ('konyvtar', t('A könyvtárban')), ('kazanhaz', t('A kazánházban'))], 'haloszoba',
      [['s_por_mimoza'], ['e_agy', 'e_szonyeg']]),
    q('ido', t('Mikor kapta a halálos adagot?'),
      [('este', t('Este 22 és 23 óra között')), ('ejfel', t('23 és 1 óra között')), ('hajnal', t('Hajnalban, 1 és 5 között')), ('reggel', t('Reggel, 5 után'))], 'este',
      [['s_ido'], ['e_talca', 'f_ido_beismer']]),
    q('indok', t('Miért ölték meg?'),
      [('orokseg', t('Az örökségért')), ('biztositas', t('A biztosítási összegért')), ('orchidea', t('Az orchideáért')),
       ('kornel', t('Hogy ne derüljön ki egy régi bűn – Halmi Kornél halála')), ('elbocsatas', t('Bosszúból, elbocsátás miatt'))], 'kornel',
      [['c_fekete_level'], ['c_fekete_festmeny', 'e_kornel'], ['c_fekete_boncolas', 'e_hamu']]),
    q('rendezo', t('Ki vitte a holttestet az üvegházba és zárta be?'), SUSPECTS + [('senki', t('Senki – ott halt meg'))], 'gaspar',
      [['c_gaspar_naplo'], ['c_gaspar_papucs', 'e_zar_karcolas'], ['c_gaspar_marosi']]),
    q('rendezes_oka', t('Miért rendezték meg az üvegházat?'),
      [('elterel', t('Hogy elterelje a gyanút a gyilkosról')), ('kotveny', t('Hogy a halál „éjfél utánra” essen – az új kötvény miatt')),
       ('orokseg', t('Hogy az örökösödés megváltozzon')), ('lopas', t('Hogy eltakarja a lopást'))], 'kotveny',
      [['c_gaspar_kotveny'], ['s_akta_csod', 'g_bank_beismer']]),
    q('orchidea', t('Hová lett a Dendrobium vertessyanum?'),
      [('borbely', t('Borbély ellopta – hajnalban, a holttest felfedezése előtt')), ('marosi', t('Marosi eladta')),
       ('elfagyott', t('Elfagyott, és kidobták')), ('ilona', t('Ilona maga adta el korábban')), ('lenke', t('Lenke elrejtette'))], 'borbely',
      [['c_borbely_cipo', 'e_orchidea'], ['c_borbely_hanna']]),
]

def verdict(id_, text, entry, **cond):
    v = {'id': id_, 'text': text, 'exit': {'type': 'goToChapter', 'chapterId': 'epilogus', 'entry': entry}}
    v.update(cond)
    return v

verdicts = [
    verdict('igazsag', t('Leteszed a jegyzetfüzetet. Minden darab a helyén van.'), 'igazsag', minCorrect=8),
    verdict('felig', t('A gyilkost megnevezted. De nem minden szál ért össze.'), 'felig', correct=['tettes'], minCorrect=6),
    verdict('gyanu', t('A gyilkost megnevezted – de a bizonyításod lyukas.'), 'gyanu', correct=['tettes']),
    verdict('kenyelmes', t('Gáspár felé fordulsz. Minden ellene szól – túlságosan is.'), 'kenyelmes', answers=[{'question': 'tettes', 'option': 'gaspar'}]),
    verdict('termeszetes', t('Lezárod: természetes halál. Fekete doktor megkönnyebbülten bólint.'), 'termeszetes', answers=[{'question': 'tettes', 'option': 'senki'}]),
    verdict('vakvagany', t('Kimondod a nevet. A szobában csend lesz.'), 'vakvagany'),
]

hints = [
    {'id': 'sg1', 'when': not_(clue('e_kazannaplo')), 'text': t('A kazán nem magától állt le. Nézd meg a kazánházat: a naplót és a szelepet.')},
    {'id': 'sg2', 'when': not_(clue('k_nem_uveghaz')), 'text': t('Hol halt meg valójában? Vesd össze azt, ami a köntösén van, azzal, ami a házban csak egy helyen található.')},
    {'id': 'sg3', 'when': not_(any_(found('c_gaspar_naplo'), found('c_gaspar_papucs'), found('c_gaspar_marosi'))), 'text': t('Gáspár azt mondja, aludt. Kinek az írása a napló utolsó sora? Keress tőle írásmintát.')},
    {'id': 'sg4', 'when': not_(clue('k_digitalis')), 'text': t('A szívcsepp zöld és keserű. Ilona herbáriuma leírja, milyen a gyűszűvirág forrázata.')},
    {'id': 'sg5', 'when': not_(any_(found('c_fekete_ido'), found('c_fekete_ido2'))), 'text': t('Ki látta Ilonát utoljára élve, és ki ment be hozzá utána? Hanna sokat lát – kérdezd az estéről és Lenkéről.')},
    {'id': 'sg6', 'when': not_(any_(clue('e_level'), clue('e_festmeny'), clue('e_boncolas'), clue('e_hamu'))), 'text': t('Ki volt Halmi Kornél? A dolgozószoba fényképe dátumot rejt – a könyvtár szekrénye dátumra nyílik.')},
    {'id': 'sg7', 'when': not_(any_(found('c_borbely_cipo'), found('c_borbely_hanna'))), 'text': t('A virág a kazánház felé tűnt el. Nézd meg, kinek a cipőjén van tőzeg – és mielőtt elmegy.')},
    {'id': 'sg8', 'when': not_(found('c_gaspar_kotveny')), 'text': t('Miért kellett Gáspárnak a hideg? Nézd meg, mikor lép hatályba a kötvény, és mi vár rá január 20-án.')},
]

uveghaz_scenes.portraits(persons, OUT)

w('nyomozas.json', {
    'title': t('Az üvegház', 'The Glasshouse'),
    'intro': t('Három nap, hat ember, egy halott.'),
    'days': [
        {'id': 'nap1', 'title': t('Január 14., csütörtök', 'Thursday, 14 January'), 'start': D1},
        {'id': 'nap2', 'title': t('Január 15., péntek', 'Friday, 15 January'), 'start': D2},
        {'id': 'nap3', 'title': t('Január 16., szombat', 'Saturday, 16 January'), 'start': D3},
        {'id': 'vademeles', 'title': t('Január 17., hajnal', 'Sunday, 17 January, dawn'), 'start': at(4, 6)},
    ],
    'costs': {'ask': 35, 'confront': 25, 'wrongConfront': 40, 'synthesize': 25, 'wrongSynthesis': 25, 'hint': 60, 'sulk': 240},
    'fairness': 'strict',
    'persons': persons,
    'evidence': evidence,
    'syntheses': syntheses,
    'contradictions': contradictions,
    'locations': [{'id': 'villa', 'label': t('A villa átkutatása', 'Search the villa'), 'chapter': 'villa', 'cost': {'minutes': 10}, 'visible': OPEN}],
    'board': {'salt': SALT, 'questions': questions},
    'verdicts': verdicts,
    'hints': hints,
})

# ---------- Éjszakák (story) ----------
w('ejszaka.json', {
    'startNodeId': 'elso_ejszaka', 'deathEndingId': 'lezaratlan',
    'nodes': [
        {'kind': 'scene', 'id': 'elso_ejszaka', 'title': 'Az első éjszaka',
         'text': 'Tíz óra. A ház elcsendesedik. Ébren fekszel, és végiggondolod a napot. Éjfél után léptek a folyosón: valaki a vendégszárny felől halkan lemegy a lépcsőn, az üvegház felé. Papír zizeg.',
         'choices': [
             {'id': 'kovet', 'text': 'Utánamész, mezítláb', 'target': 'kovetes',
              'effects': [setflag('fekete_takarit'), setflag('kovetted_feketet')]},
             {'id': 'marad', 'text': 'Maradsz: fáradt vagy, és holnap is nap lesz', 'target': 'reggel2', 'effects': [setflag('fekete_takarit')]},
         ]},
        {'kind': 'scene', 'id': 'kovetes', 'title': 'Árnyék az üvegházban',
         'text': 'Az üvegház ajtaja résnyire nyitva. A holdfényben Fekete doktor guggol a gyűszűvirág-ágyás mellett, és kézzel egyengeti a földet; a levágott szárakat egy papírzacskóba gyűri. Aztán kimegy a kazánházon át a kertbe. Visszaosonsz, mielőtt észrevenne.',
         'choices': [{'id': 'tovabb', 'text': 'Visszafekszel, és reggelig nem alszol', 'target': 'reggel2'}]},
        {'kind': 'scene', 'id': 'reggel2', 'title': 'Január 15., reggel',
         'text': 'Tovább havazik. A hómarók híre sincs. A reggelinél senki nem néz senkire.',
         'choices': [{'id': 'nap2', 'text': 'Folytatod a nyomozást', 'target': 'chapter:nyomozas#nap2'}]},
        {'kind': 'scene', 'id': 'masodik_ejszaka', 'title': 'A második éjszaka',
         'text': 'Kilenckor füstszag jön a konyhából. Hanna a kandalló előtt térdel, a tűzbe bámul. Azt mondja, megtette, amit megígért. Késő éjjel Lenke kopog nálad, egy pohár borral. Leül az ágyad szélére, és sokáig hallgat. Aztán azt mondja: „Ha megtudja, ki tette, nekem mondja meg először.” Elmegy, mielőtt felelhetnél.',
         'choices': [{'id': 'harmadik_reggel', 'text': 'Elalszol', 'target': 'reggel3'}]},
        {'kind': 'scene', 'id': 'reggel3', 'title': 'Január 16., reggel',
         'text': 'Megállt a hó. Délben a hómarók zaja hallatszik a völgyből: holnap hajnalban itt lesznek a csendőrök. Ma kell döntened.',
         'choices': [{'id': 'nap3', 'text': 'Az utolsó nap', 'target': 'chapter:nyomozas#nap3'}]},
        {'kind': 'scene', 'id': 'utolso_ejszaka', 'title': 'Az utolsó éjszaka',
         'text': 'Tíz óra. Nincs több kérdés. Hajnalban megérkeznek a csendőrök, és az őrmester tőled kérdezi majd meg, mi történt. Kiteríted a jegyzeteidet a könyvtár asztalán.',
         'choices': [{'id': 'tabla', 'text': 'Az ügytáblához', 'target': 'chapter:nyomozas#vademeles'}]},
        LEZARATLAN,
    ],
})

# ---------- Epilógus (story) ----------
def ending(id_, title, text, kind='victory'):
    return {'kind': 'ending', 'id': id_, 'title': title, 'text': text, 'endingType': kind}

w('epilogus.json', {
    'startNodeId': 'igazsag', 'deathEndingId': 'lezaratlan',
    'nodes': [
        ending('igazsag', 'Az igazság',
               'A könyvtárban mindenki előtt rakod ki: a mimózapor, a szívcsepp, a háromnegyed tizenegy, a boncolás. Fekete doktor nem tagad. Leül, leveszi a szemüvegét, és azt mondja: „Harminc évig gyógyítottam. Egy hibáért.” Gáspár a falnak fordul, amikor a kötvényről beszélsz; a csendőrség a biztosítási csalásért is felel majd. Borbély szó nélkül hozza le a bőröndöt, és a Dendrobium visszakerül az üvegházba – ahol Lenke, Ilona lánya, másnap reggel újra begyújtja a kazánt. A Pannonia nem fizet. A te jelentésed lesz az, amit a bíróságon felolvasnak.'),
        ending('felig', 'Félig tiszta ügy',
               'Fekete doktort elviszik. Az ügy fő vonala áll. De amit nem raktál össze, az a te jelentésedből is hiányzik: valaki a házban megússza azt, amit tett, és a Pannonia jogászai hónapokig kérdezgetnek majd arról, amit nem tudtál megmondani.'),
        ending('gyanu', 'A gyanú árnyéka',
               'Feketét megvádolják – a te szavad alapján. A bizonyításod azonban lyukas, és egy jó ügyvéd minden lyukon átbújik. Fél év múlva olvasod az újságban: felmentették. A doktor továbbra is rendel a Krisztinavárosban.'),
        ending('kenyelmes', 'A kényelmes bűnös',
               'Gáspár ellen minden szól: a kötvény, a csőd, a kazánnapló, a papucs. Letartóztatják. A tárgyaláson nem védekezik – talán mert azt hiszi, valóban megölte, amikor a hidegbe vitte. Fekete doktor tanúként vall ellene, és a halotti bizonyítványon a „szívroham” helyett „mérgezés” áll, aláírás: dr. Fekete Ármin.'),
        ending('termeszetes', 'Természetes halál',
               'A jelentésedben szívroham és a hideg áll. Fekete aláírja a bizonyítványt. A Pannonia a régi, fele akkora összeget fizeti ki, Gáspár bankja januárban összeomlik. Lenke tavasszal elköltözik. Te pedig sokáig nem tudod kiverni a fejedből a zöldes, keserű cseppet.'),
        ending('vakvagany', 'Vakvágány',
               'Kimondod a nevet, és látod az arcán, hogy tévedtél. Az epilógus nem a tiéd: hónapokkal később egy kórházi orvos jelentése hozza fel újra az ügyet – egy gyűszűvirággal mérgezett beteget, és egy idős doktort, akinek a neve ismerős. Addigra a hó régen elolvadt a Svábhegyen.'),
        LEZARATLAN,
    ],
})

# ---------- Megoldókulcs (nem kerül a csomagba) ----------
w('answers.json', {
    'szekreny_kod': '1112',
    **{f'board.{qq["id"]}': r for qq, r in zip(questions, ['fekete', 'digitalis', 'haloszoba', 'este', 'kornel', 'gaspar', 'kotveny', 'borbely'])},
})
