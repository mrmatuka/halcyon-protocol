# Feketevíz – tartalomgenerátor (Időhurok). Futtatás: python3 tools/content/feketeviz.py adventures/feketeviz
import hashlib, json, os, sys

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)


def t(hu, en=None):
    return {'hu': hu, **({'en': en} if en else {})}


def w(name, data):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write('\n')


def hm(h, m=0):
    return h * 60 + m


START, RESET = hm(6, 10), hm(23, 59)
END = RESET  # a menetrendek vége


# ---------- Feltétel- és hatás-segédek ----------
def before(x): return {'type': 'clockBefore', 'time': x}
def not_(c): return {'type': 'not', 'condition': c}
def all_(*cs): return {'type': 'all', 'conditions': list(cs)}
def any_(*cs): return {'type': 'any', 'conditions': list(cs)}
def after(x): return not_(before(x))
def between(a, b): return all_(after(a), before(b))
def flag(f): return {'type': 'flag', 'flag': f}
def clue(c): return {'type': 'hasClue', 'clueId': c}
def item(i): return {'type': 'hasItem', 'itemId': i}
def loops(n): return {'type': 'counterAtLeast', 'counter': 'hurok', 'value': n}
def at(loc): return {'type': 'atLocation', 'location': loc}
def setflag(f): return {'type': 'setFlag', 'flag': f}
def add(c): return {'type': 'addClue', 'clueId': c}
def give(i): return {'type': 'addItem', 'itemId': i}
def clock(m): return {'type': 'advanceClock', 'minutes': m}

R = lambda x, y, w_, h_: {'type': 'rect', 'x': x, 'y': y, 'w': w_, 'h': h_}

# ---------- Manifest, hős, tárgyak ----------
w('manifest.json', {
    'version': 1, 'id': 'feketeviz',
    'title': t('Feketevíz', 'Blackwater'),
    'description': t(
        '1911. október 9. Rozs Dániel, a vasúti távírász a reggeli vonattal érkezik Feketevízre, a gát alatti bányászvárosba. Éjfél előtt egy perccel átszakad a gát. Dániel a víz hangjára… újra a vonaton ébred. Ugyanaz a nap, újra és újra. Csak az marad meg, amit megtudsz. Nagyon nehéz: tíz ember tíz napirendje, hat titok, és egy terv, amelynek az utolsó hurokban percre pontosan kell sikerülnie.',
        '9 October 1911. Dániel Rozs, a railway telegraphist, arrives in Blackwater, a mining town below a dam. One minute before midnight the dam bursts. At the roar of the water Dániel… wakes on the morning train again. The same day, over and over. Only what you learn stays. Very hard: ten people with ten routines, six secrets, and a plan that has to work to the minute in the final loop.'),
    'genre': t('Misztikus thriller, 1911', 'Mystery thriller, 1911'),
    'difficulty': 'hard', 'minutes': 600, 'cover': 'images/cover.svg', 'defaultLocale': 'hu',
    'statLabels': {'reflex': t('Lélekjelenlét', 'Presence of mind'), 'technika': t('Távírász-szakértelem', 'Telegraphy'),
                   'kitartas': t('Kitartás', 'Endurance'), 'szerencse': t('Szerencse', 'Luck')},
    'theme': {'background': '#111417', 'surface': '#1b2025', 'accent': '#d9a441', 'text': '#ecebe7', 'font': 'system'},
    'characterMode': 'preset',
    'clock': {'start': START, 'display': 'hhmm', 'deadlines': [
        {'id': 'deli_harang', 'at': hm(12), 'effects': [], 'text': t('Delet harangoznak. A toronyóra pontosan üt.'), 'once': True},
        {'id': 'vonat', 'at': hm(19), 'effects': [], 'text': t('Fütyül az esti vonat; Fodor mérnök-segéd elutazik vele.'), 'once': True},
        {'id': 'reccs', 'at': hm(23), 'effects': [], 'text': t('A gát felől mély, elnyújtott recsegés hallatszik.'), 'once': True},
        {'id': 'durranas', 'at': hm(23, 50), 'effects': [], 'text': t('Valami dörren a völgyben, a zsilip felől – vagy csak a gát nyög?'), 'once': True},
        {'id': 'szakadas', 'at': hm(23, 58), 'effects': [add('n_gatszakadas')], 'once': True},
    ]},
})
w('heroes.json', [{
    'id': 'daniel', 'name': 'Rozs Dániel', 'role': 'Vasúti távírász',
    'description': 'Huszonhét éves, a pesti távírdából helyezték ide. Gyors kéz, jó memória – most a memóriája az egyetlen, ami nem indul újra.',
    'stats': {'reflex': 7, 'technika': 9, 'kitartas': 7, 'szerencse': 6, 'eletero': 6},
    'card': {'id': 'ismetles', 'name': 'Már láttam ezt', 'description': 'Egy Lélekjelenlét-próba újradobható.', 'options': [{'type': 'reroll', 'stats': ['reflex']}]},
}])
w('items.json', [
    {'id': 'penztarkonyv', 'name': 'Szendrey pénztárkönyve', 'description': 'A gát építésének valódi kiadásai, Szendrey kézírásával.'},
    {'id': 'rozika_level', 'name': 'Rozika levele', 'description': 'Arató Rozália utolsó levele az apjának, 1909-ből. Felbontatlan.'},
    {'id': 'zsilipparancs', 'name': 'Zsilipnyitási parancs', 'description': 'A megyei mérnöki hivatal távirata: a zsilipet 22 órakor nyitni.'},
    {'id': 'pincekulcs', 'name': 'Pincekulcs', 'description': 'A Hollós fogadó pincéjének kulcsa.'},
])

# ---------- Fejezetek ----------
w('chapters.json', {
    'start': 'prologus', 'deathEndingId': 'utolso_ejszaka',
    'chapters': [
        {'id': 'prologus', 'engine': 'story', 'file': 'prologus.json', 'title': t('Érkezés', 'Arrival')},
        {'id': 'varos', 'engine': 'town', 'file': 'varos.json', 'title': t('Feketevíz', 'Blackwater')},
        {'id': 'epilogus', 'engine': 'story', 'file': 'epilogus.json', 'title': t('Éjfél', 'Midnight')},
    ],
    'counters': [{'id': 'hurok', 'scope': 'knowledge'}],
    'flags': [
        {'id': 'tudja_osvenyt', 'scope': 'knowledge'},
        {'id': 'tavirat_elkuldve'}, {'id': 'kovacs_jozan'}, {'id': 'hollosi_semleges'},
        {'id': 'szendrey_leleplezve'}, {'id': 'robbantas_meghiusitva'}, {'id': 'zsilip_nyitva'},
        {'id': 'kiurites'}, {'id': 'arato_elengedi'}, {'id': 'gyors'},
    ],
    'loop': {'resetAt': RESET, 'restart': {'chapterId': 'varos', 'entry': 'allomas'}, 'counter': 'hurok', 'keepClues': True, 'onDeath': 'reset'},
})

UTOLSO = {'kind': 'ending', 'id': 'utolso_ejszaka', 'title': 'Az utolsó éjszaka',
          'text': 'A toronyóra megáll. A hurok megszakad – és a gát éjfél előtt egy perccel átszakad, utoljára, végérvényesen. Nincs több reggel, nincs több vonat. Feketevíz a víz alatt marad, és te vele.',
          'endingType': 'death'}

w('prologus.json', {'startNodeId': 'vonat', 'deathEndingId': 'utolso_ejszaka', 'nodes': [
    {'kind': 'scene', 'id': 'vonat', 'title': 'A 6:10-es vonat',
     'text': 'Október 9., hétfő. A szerelvény nagyot zökken, és megáll a völgy alján. Az ablakból látod a gátat: szürke betonfal a hegyek közt, alatta a város füstölgő kéményei, a templomtorony órája, a bányatelep. Az állomásfőnök kezet ráz, és azt mondja, Szabó Anna postamesternő már vár a távírdában. Valahol a hátad mögött egy óra ketyeg – túl hangosan.',
     'choices': [{'id': 'leszall', 'text': 'Leszállsz a vonatról', 'target': 'chapter:varos#allomas'}]},
    UTOLSO]})

# Döntés az óránál: feltételes választások (kizárják egymást, és minden esetet lefednek).
G = all_(flag('zsilip_nyitva'), flag('robbantas_meghiusitva'))
K, S, A = flag('kiurites'), flag('szendrey_leleplezve'), flag('arato_elengedi')
TELJES = all_(G, K, S, A)


def ending(id_, title, text, kind='victory'):
    return {'kind': 'ending', 'id': id_, 'title': title, 'text': text, 'endingType': kind}


w('epilogus.json', {'startNodeId': 'dontes', 'deathEndingId': 'utolso_ejszaka', 'nodes': [
    {'kind': 'scene', 'id': 'dontes', 'title': 'A toronyóra',
     'text': 'A torony tetején vagy, a fogaskerekek között. Az idegen, csillogó szerkezet lassan forog, a nagymutató a tizenkettő felé araszol. Egy mozdulat, és az óra megáll – vele együtt a hurok is. Ami ezután jön, az már nem ismétlődik.',
     'choices': [
         {'id': 'hajnal', 'text': 'Leállítod az órát: a gát áll, a város biztonságban, mindenki tudja az igazat', 'condition': all_(TELJES, flag('gyors')), 'target': 'hajnal'},
         {'id': 'reggel', 'text': 'Leállítod az órát: a gát áll, a város biztonságban – végre', 'condition': all_(TELJES, not_(flag('gyors'))), 'target': 'reggel'},
         {'id': 'orok', 'text': 'Hagyod járni az órát', 'condition': TELJES, 'target': 'orok_oktober'},
         {'id': 'csendes', 'text': 'Leállítod az órát: a gát áll – a többi majd holnap', 'condition': all_(G, A, not_(all_(K, S))), 'target': 'csendes'},
         {'id': 'erovel', 'text': 'Arató nem engedi. Erővel állítod meg a szerkezetet', 'condition': all_(G, not_(A)), 'target': 'megtort'},
         {'id': 'kiuritve', 'text': 'Leállítod az órát. A gátat nem mentetted meg, de a völgy üres', 'condition': all_(not_(G), K), 'target': 'kiuritett'},
         {'id': 'vege', 'text': 'Leállítod az órát, akármi lesz', 'condition': all_(not_(G), not_(K)), 'target': 'utolso_ejszaka'},
     ]},
    ending('hajnal', 'Feketevíz hajnala',
           'A mutató átlép a tizenkettőn. Semmi nem történik – és ez a csoda. A gát áll, a víz a leeresztett zsilipen zúg le a mederben. A domboldalon a kiürített város népe virraszt, a csendőrök Szendreyt kísérik a kocsihoz. Arató a toronyablakban ül, Rozika levelével a kezében, és sír. Hajnalban, nyolc perccel hat után, nem jön vonat. Október 10. van.'),
    ending('reggel', 'Reggel',
           'Megmentetted a várost – de olyan sok hurok után, hogy már a saját arcodra sem emlékszel pontosan. Reggel kilépsz az állomásra. Október 10. Anna rád köszön, mintha először látna. Neked minden arc ismerős, és ez így marad életed végéig.'),
    ending('orok_oktober', 'Örök október',
           'Nem nyúlsz az órához. A gát áll, a város biztonságban, és ezt a napot most már ismered, mint a tenyeredet. Éjfél előtt egy perccel az óra üt – és te újra a vonaton ébredsz. Mosolyogsz. Arató is mosolyog majd a torony ablakában. Két ember, akinek elég egy jó nap. Örökké.'),
    ending('csendes', 'Csendes reggel',
           'A gát kitart, a hurok megszakad. De a városban senki nem tudja, mi történt majdnem: Szendrey reggel ugyanúgy beül az irodájába, és a következő gátat is ő építi majd. Megmentetted Feketevizet ma éjjel. Holnapra nem.'),
    ending('megtort', 'Megtört ember',
           'Feszítővassal töröd ki a szerkezetet. Arató nem véd meg; csak nézi, ahogy az óra megáll, aztán kimegy a toronyerkélyre. A gát áll, a város él. Reggel a torony alatt találják meg. A hurok véget ért, és vele az egyetlen ember, aki tudta, milyen volt.'),
    ending('kiuritett', 'Kiürített völgy',
           'Éjfél előtt egy perccel a gát átszakad. A víz falként zúdul le a völgybe, a házakat, a templomot, a bányatelepet viszi – de a hegyoldalon ott áll a város népe, élve, a harang hívására. Feketevíz nincs többé. A feketevíziek vannak.'),
    UTOLSO,
]})

# ---------- A város ----------
LOC = {
    'allomas': (t('Állomás és távírda', 'Station and telegraph office'), 12, 78),
    'ter': (t('Főtér', 'Main square'), 42, 62),
    'torony': (t('Toronyóra és órásműhely', 'Clock tower and workshop'), 48, 45),
    'fogado': (t('Hollós fogadó', 'The Raven inn'), 32, 52),
    'templom': (t('Szent Borbála-templom', 'St Barbara church'), 55, 70),
    'igazgatosag': (t('Bányaigazgatóság', 'Mine office'), 70, 60),
    'kolonia': (t('Bányászkolónia', 'Miners’ colony'), 82, 75),
    'gatorhaz': (t('Gátőrház', 'Dam keeper’s house'), 72, 25),
    'gat': (t('A gát koronája', 'The dam crest'), 58, 10),
}


def ex(id_, to, minutes, label=None, visible=None, area=None):
    e = {'id': id_, 'label': label or LOC[to][0], 'to': to, 'area': area or R(80, 40, 18, 25), 'cost': {'minutes': minutes}}
    if visible: e['visible'] = visible
    return e


def hs(obj, area, visible=None):
    return {'id': 'h_' + obj, 'object': obj, 'area': area, **({'visible': visible} if visible else {})}


def loc(id_, exits, hotspots):
    title, x, y = LOC[id_]
    return {'id': id_, 'title': title, 'image': f'images/{id_}.jpg', 'map': {'x': x, 'y': y}, 'exits': exits, 'hotspots': hotspots}


A1, A2, A3, A4 = R(2, 30, 15, 30), R(20, 70, 15, 25), R(80, 70, 18, 25), R(80, 5, 18, 25)
locations = [
    loc('allomas', [ex('a_ter', 'ter', 15, area=A3)],
        [hs('tavirogep', R(30, 35, 20, 25)), hs('valaszlap', R(55, 35, 12, 15), all_(flag('tavirat_elkuldve'), after(hm(21)))),
         hs('menetrend', R(5, 10, 15, 20))]),
    loc('ter', [ex('t_allomas', 'allomas', 15, area=A1), ex('t_fogado', 'fogado', 5, area=A2),
                ex('t_templom', 'templom', 5, area=R(40, 70, 15, 25)), ex('t_torony', 'torony', 5, area=R(45, 5, 15, 25)),
                ex('t_igazg', 'igazgatosag', 15, area=A3), ex('t_gator', 'gatorhaz', 45, label=t('Az országúton a gátőrházhoz'), area=A4)],
        [hs('hirdetotabla', R(20, 30, 15, 25))]),
    loc('torony', [ex('to_ter', 'ter', 5, area=A1),
                   ex('to_gat', 'gat', 30, label=t('A régi bányászösvényen a gáthoz'), visible=flag('tudja_osvenyt'), area=A4)],
        [hs('oraszerkezet', R(35, 10, 30, 35)), hs('rajzasztal', R(10, 55, 25, 25), between(hm(12), hm(13))),
         hs('rajzasztal_zart', R(10, 55, 25, 25), not_(between(hm(12), hm(13))))]),
    loc('fogado', [ex('f_ter', 'ter', 5, area=A1)],
        [hs('pinceajto', R(60, 50, 15, 30)), hs('dinamit', R(80, 60, 15, 20), {'type': 'objectState', 'object': 'pinceajto', 'state': 'nyitva'})]),
    loc('templom', [ex('te_ter', 'ter', 5, area=A1)],
        [hs('emlektabla', R(20, 25, 20, 25)), hs('korus', R(60, 5, 25, 20)), hs('terkep', R(75, 40, 15, 25))]),
    loc('igazgatosag', [ex('i_ter', 'ter', 15, area=A1), ex('i_kolonia', 'kolonia', 15, area=A3)],
        [hs('szef', R(60, 30, 20, 30))]),
    loc('kolonia', [ex('k_igazg', 'igazgatosag', 15, area=A1), ex('k_gator', 'gatorhaz', 30, label=t('A patak mentén a gátőrházhoz'), area=A4)],
        [hs('kut', R(40, 50, 15, 20))]),
    loc('gatorhaz', [ex('g_ter', 'ter', 45, label=t('Az országúton a főtérre'), area=A1), ex('g_kolonia', 'kolonia', 30, area=A2),
                     ex('g_gat', 'gat', 10, area=A4)],
        [hs('palack', R(50, 55, 10, 15)), hs('gatnaplo', R(25, 40, 15, 20))]),
    loc('gat', [ex('ga_gator', 'gatorhaz', 10, area=A2),
                ex('ga_torony', 'torony', 30, label=t('A régi bányászösvényen a toronyhoz'), visible=flag('tudja_osvenyt'), area=A1)],
        [hs('zsilip', R(40, 40, 25, 30)), hs('piller', R(70, 30, 15, 50))]),
]


def obj(id_, name, states, interactions, initial=None):
    return {'id': id_, 'name': name, 'initial': initial or states[0][0],
            'states': [{'id': s, 'text': tx} for s, tx in states], 'interactions': interactions}


def look(id_, text, effects=(), minutes=10, when=None, state=None, once=False, verb='examine'):
    i = {'id': id_, 'verb': verb, 'text': text, 'cost': {'minutes': minutes}, 'effects': list(effects)}
    if once: i['once'] = True
    if when: i['when'] = when
    if state: i['state'] = state
    return i


SZENDREY_IRODABAN = any_(between(hm(7), hm(12)), between(hm(14), hm(18)), after(hm(21)))
objects = [
    obj('tavirogep', t('A távírógép', 'The telegraph'),
        [('alap', t('Morse-billentyű, papírszalag, a falon a hívókódok táblája – a megyei hivatalé hiányzik.'))],
        [{'id': 'kuld', 'verb': 'input', 'puzzle': 'hivokod', 'when': before(hm(12))},
         look('nez_delutan', t('Délután a megyei hivatal már nem veszi a táviratokat: holnap reggelig senki nem olvassa el.'), when=after(hm(12)))]),
    obj('valaszlap', t('Válaszlap a szalagon', 'Reply on the tape'),
        [('alap', t('A papírszalag kattog: válasz jött.'))],
        [{'id': 'elvesz', 'verb': 'take', 'cost': {'minutes': 5}, 'once': True,
          'text': t('„MEGYEI MERNOKI HIVATAL. ZSILIP 22 ORAKOR NYITANDO. GATOR KOVACS HAJTSA VEGRE.” Letéped, és zsebre teszed.'),
          'effects': [give('zsilipparancs')]}]),
    obj('menetrend', t('Menetrendtábla', 'Timetable'),
        [('alap', t('6:10 érkezés Pest felől. 19:00 indulás Pest felé. Más vonat nincs.'))], []),
    obj('hirdetotabla', t('Hirdetőtábla', 'Notice board'),
        [('alap', t('„Ma este bányabál a Hollósban!” Alatta: „A Szent Borbála-gát a haladás diadala. – Szendrey Viktor igazgató.”'))], []),
    obj('oraszerkezet', t('A toronyóra szerkezete', 'The clockwork'),
        [('alap', t('Óriási fogaskerekek. Középen egy idegen, csillogó szerkezet forog, amely nem illik a régi gépezetbe.'))],
        [look('nez', t('Közelebb hajolsz. A csillogó szerkezet tengelye nem a mutatókat hajtja, hanem önmagába fut vissza – mint egy kígyó, amely a farkába harap. Egy rézlapon gravírozás: „1909. IX. 14. – vissza”. Az óra csinálja. Ez tartja a napot.'),
              [add('n_ora_szerkezet')], 15),
         {'id': 'leallit_gyors', 'verb': 'push', 'when': all_(clue('n_ora_szerkezet'), {'type': 'counterBelow', 'counter': 'hurok', 'value': 20}),
          'cost': {'minutes': 15}, 'text': t('Megfogod a csillogó kereket.'),
          'effects': [setflag('gyors'), {'type': 'goToChapter', 'chapterId': 'epilogus', 'entry': 'dontes'}]},
         {'id': 'leallit', 'verb': 'push', 'when': clue('n_ora_szerkezet'), 'cost': {'minutes': 15},
          'text': t('Megfogod a csillogó kereket.'),
          'effects': [{'type': 'goToChapter', 'chapterId': 'epilogus', 'entry': 'dontes'}]}]),
    obj('rajzasztal', t('Arató rajzasztala', "Arató's drafting table"),
        [('alap', t('Tervrajzok, fogaskerék-vázlatok, egy kislány fényképe.'))],
        [look('nez', t('Arató ebédel – a műhely üres. A legfelső rajz egy „örökmozgó visszaszerkezet”; a margón: „Hogy Rozika ne menjen le aznap a tárnába. Még egyszer. Még egyszer.” A fénykép hátán: Rozália, 1909.'),
              [add('n_arato_rajz')], 15)]),
    obj('rajzasztal_zart', t('Arató rajzasztala', "Arató's drafting table"),
        [('alap', t('Arató az asztala mellett dolgozik, és a válla mögé sem enged nézni.'))], []),
    obj('pinceajto', t('A pince ajtaja', 'The cellar door'),
        [('zarva', t('Vaspántos pinceajtó, lakattal.')), ('nyitva', t('A pince nyitva.'))],
        [look('szimat', t('A résen kénes, keserű szag szivárog ki. A félhomályban ládák: az egyiken stencilbetűk – „DINAMIT. BÁNYAI HASZNÁLATRA.” Ez nem krumpli.'),
              [add('n_dinamit')], 10, state='zarva'),
         {'id': 'nyit', 'verb': 'use', 'item': 'pincekulcs', 'state': 'zarva', 'setState': 'nyitva', 'cost': {'minutes': 10},
          'text': t('A kulcs nyikorogva fordul. Lent tizenkét láda dinamit.')}], initial='zarva'),
    obj('dinamit', t('Dinamitos ládák', 'Crates of dynamite'),
        [('alap', t('Tizenkét láda, gyutacsokkal.'))],
        [{'id': 'elvisz', 'verb': 'take', 'cost': {'minutes': 20}, 'once': True,
          'text': t('A gyutacsokat egyenként kiszeded, és a fogadó mögötti patakba szórod. Ma éjjel itt senki nem robbant.'),
          'effects': [setflag('robbantas_meghiusitva')]}]),
    obj('emlektabla', t('Emléktábla', 'Memorial plaque'),
        [('alap', t('Márványtábla a mellékhajóban.'))],
        [look('nez', t('„Az 1909. szeptember 14-i tárnaomlás áldozatai” – tizenegy név. A hatodik: „Arató Rozália, élt 18 évet”. Alatta friss virág.'),
              [add('n_rozika'), add('n_szefkod')], 10)]),
    obj('korus', t('A kórus', 'The choir loft'),
        [('alap', t('Poros kórus, régi kottákkal.'))],
        [look('nez', t('Egy kottakötegben Szabó Anna régi kódkönyvének kitépett lapja: „Megyei Mérnöki Hivatal – hívókód: 3618”.'),
              [add('n_hivokod')], 20, when=clue('n_hivatal')),
         look('nez_ures', t('Kották, gyertyacsonkok. Nem tudod, mit keresel.'), minutes=10, when=not_(clue('n_hivatal')))]),
    obj('terkep', t('Régi bányatérkép', 'Old mine map'),
        [('alap', t('Bekeretezett, sárgult térkép a sekrestye ajtaja mellett.'))],
        [look('nez', t('A térképen szaggatott vonal: régi bányászösvény a templomtorony mögül egyenesen a gát koronájáig – feleannyi út, mint az országút.'),
              [setflag('tudja_osvenyt'), add('n_osveny')], 15)]),
    obj('szef', t('Szendrey páncélszekrénye', "Szendrey's safe"),
        [('zarva', t('Négyjegyű számzáras páncélszekrény az igazgatói irodában.')), ('nyitva', t('A szekrény nyitva.'))],
        [{'id': 'kod', 'verb': 'input', 'puzzle': 'szefkod', 'state': 'zarva', 'when': not_(SZENDREY_IRODABAN)},
         look('ott_van', t('Szendrey az íróasztalánál ül. Most nem nyúlhatsz a szekrényhez.'), minutes=5, when=SZENDREY_IRODABAN, state='zarva'),
         {'id': 'konyv', 'verb': 'take', 'state': 'nyitva', 'cost': {'minutes': 10},
          'text': t('A szekrényben a valódi pénztárkönyv: a gát betonjára kiírt cement fele soha nem érkezett meg. A különbség Szendrey és Hollósi őrmester között oszlik meg, rendszeres havi tételekben.'),
          'effects': [give('penztarkonyv'), add('n_sikkasztas')]}], initial='zarva'),
    obj('kut', t('A kolónia kútja', 'The colony well'),
        [('alap', t('Kőkút, körülötte asszonyok mosnak. Mindenki a bányabálról beszél.'))], []),
    obj('palack', t('Pálinkásüveg', 'Bottle of brandy'),
        [('alap', t('Félig üres üveg Kovács asztalán.')), ('ures', t('Az üveg üres.'))],
        [{'id': 'kiont', 'verb': 'take', 'state': 'alap', 'setState': 'ures', 'cost': {'minutes': 5}, 'when': before(hm(21, 30)),
          'text': t('Kiöntöd az ablakon. Kovács ma este józan marad – akár akarja, akár nem.'),
          'effects': [setflag('kovacs_jozan')]}]),
    obj('gatnaplo', t('Gátőri napló', "Keeper's log"),
        [('alap', t('Kovács gondos, ferde betűi.'))],
        [look('nez', t('Hetek óta ugyanaz: „Repedés a zsilipoldali pilléren, nő.” Mellette áthúzva: „Jelentés a megyei mérnöki hivatalnak – NEM KÜLDVE.”'),
              [add('n_kovacs_repedes'), add('n_hivatal')], 15)]),
    obj('zsilip', t('A zsilip', 'The sluice'),
        [('alap', t('A zsilipkerék lakatolva, a vízszint magasan.'))], []),
    obj('piller', t('A zsilipoldali pillér', 'The sluice-side pier'),
        [('alap', t('A pillér betonjában hajszálrepedések futnak.'))],
        [look('nez', t('A repedésekből víz szivárog. Megkopogtatod: a beton porlik, mint a kréta. Ha itt valaki robbant, az egész fal leomlik.'),
              [add('n_kovacs_repedes')], 15)]),
]

HIVOKOD_SALT = '1d3f5a7c9e0b2d4f6a8c0e2a4c6e8a0b'
SZEFKOD_SALT = '7a9c1e3b5d7f9a1c3e5b7d9f1a3c5e7b'
puzzles = [
    {'id': 'hivokod', 'kind': 'digits', 'length': 4, 'title': t('Hívókód', 'Call code'),
     'prompt': t('A megyei mérnöki hivatal hívókódja. Ezzel adható fel a távirat (csak délig).', 'The county engineering office call code (before noon only).'),
     'salt': HIVOKOD_SALT, 'hashes': [hashlib.sha256(f'{HIVOKOD_SALT}:3618'.encode()).hexdigest()],
     'hints': [t('Ki tud a megyei hivatalról? Ki tartja a kódkönyvet, és hol felejtett el egy lapot?'), t('Anna régi kódkönyvének lapja a templom kórusán van.')],
     'hintCost': {'minutes': 60},
     'onSolve': {'text': t('Leadod: „GAT ZSILIPOLDALI PILLER REPEDT. AZONNALI LEERESZTES SZUKSEGES. ROZS TAVIRASZ FEKETEVIZ.” A gép visszakopogja: vették. Választ estére ígérnek.'),
                 'effects': [setflag('tavirat_elkuldve')]},
     'onFail': {'text': t('A vonal túloldaláról zavaros kopogás: ismeretlen állomás.')}},
    {'id': 'szefkod', 'kind': 'digits', 'length': 4, 'title': t('Számzár', 'Combination'),
     'prompt': t('Négyjegyű számzár. Szendreynek mi lehet fontos? Hónap és nap.', 'A four-digit lock. Month and day.'),
     'salt': SZEFKOD_SALT, 'hashes': [hashlib.sha256(f'{SZEFKOD_SALT}:0914'.encode()).hexdigest()],
     'hints': [t('Szendrey egyetlen napot nem felejt el: amikor a tárna beomlott.'), t('A templom emléktáblája: szeptember tizennegyedike.')],
     'hintCost': {'minutes': 60},
     'onSolve': {'text': t('Kattan a zár.'), 'setState': 'nyitva'},
     'onFail': {'text': t('A zár nem enged.')}},
]


# ---------- Emberek ----------
def st(id_, text, visible=None, effects=None, lie=False):
    s = {'id': id_, 'text': text}
    if visible: s['visible'] = visible
    if effects: s['effects'] = effects
    if lie: s['lie'] = True
    return s


def topic(id_, label, statements, visible=None, minutes=None):
    tp = {'id': id_, 'label': label, 'statements': statements}
    if visible: tp['visible'] = visible
    if minutes: tp['cost'] = {'minutes': minutes}
    return tp


def sched(*entries):
    return [{'from': a, 'to': b, 'at': l, **({'activity': act} if act else {})} for a, b, l, act in entries]


def npc(id_, name, role, schedule, topics, present=None):
    n = {'id': id_, 'name': name, 'role': role, 'portrait': f'images/arc_{id_}.jpg', 'schedule': schedule, 'topics': topics}
    if present: n['present'] = present
    return n


npcs = [
    npc('anna', t('Szabó Anna'), t('Postamesternő'), sched(
        (hm(6), hm(18), 'allomas', t('A postapultnál válogatja a leveleket.')),
        (hm(18), hm(20), 'templom', t('A kórussal énekel.'))), [
        topic('munka', t('A távírda'), [
            st('an_munka', t('Én kezelem a távírót, de csak hivatalos táviratot adok fel, hívókóddal. A kódkönyvem… valahol elkallódott egy lapja.')),
        ]),
        topic('hivatal', t('A megyei mérnöki hivatal'), [
            st('an_hivatal_nem', t('Ahhoz külön kód kell, fiam, és az nincs a kezemben.'), lie=True),
            st('an_hivatal', t('…Ha a gát tényleg ilyen, akkor nem a szabályzat a fontos. A hívókód: három-hat-egy-nyolc. Délig adja fel, délután már senki nem olvassa.'),
               visible=any_(clue('n_tervrajz'), clue('n_sikkasztas')), effects=[add('n_hivokod')]),
        ], visible=clue('n_hivatal')),
        topic('ismeros', t('Láttuk már egymást?'), [
            st('an_ismeros', t('Furcsa… mintha tegnap is ezt kérdezte volna. Pedig ma jött.')),
        ], visible=loops(2)),
    ]),
    npc('arato', t('Arató Lőrinc'), t('Órásmester'), sched(
        (hm(6), hm(12), 'torony', t('A toronyban dolgozik.')),
        (hm(12), hm(13), 'fogado', t('Egyedül ebédel a sarokasztalnál.')),
        (hm(13), END, 'torony', t('A toronyban dolgozik; este a nagymutatót nézi.'))), [
        topic('ora', t('A toronyóra'), [
            st('ar_ora', t('Pontosabb, mint valaha. Tavaly javítottam meg. Senki nem nyúlhat hozzá rajtam kívül.')),
        ]),
        topic('nap', t('Ismerős ez a nap?'), [
            st('ar_nap_nem', t('Nem tudom, miről beszél. Menjen innen, dolgom van.'), lie=True),
            st('ar_emlekszik', t('…Ön is emlékszik. Hányadszor? Én a háromszázadiknál abbahagytam a számolást. Rozika miatt csináltam. Hogy még egyszer odaérjek a tárnához, mielőtt lemegy. Sosem érek oda. Az óra csak a napot hozza vissza, a szeptembert nem.'),
               visible=clue('n_arato_rajz'), effects=[add('n_arato_emlekszik')]),
        ], visible=loops(1)),
        topic('gat', t('A gát'), [
            st('ar_gat', t('A gát minden éjjel leszakad. Én nem tudom megállítani – csak az időt. A torony mögül régi ösvény visz fel a gátra, Rozika járt rajta, ha fát vitt az apámnak.'),
               effects=[setflag('tudja_osvenyt'), add('n_osveny')]),
        ], visible=clue('n_arato_emlekszik')),
        topic('rozika', t('Rozika levele'), [
            st('ar_level', t('(Sokáig olvassa. Aztán összehajtja.) „Ne haragudj, apa, hogy nem várlak meg. Holnap jövök haza.” …Két éve olvasom ugyanazt a napot. Elég. Állítsa meg az órát. Én nem tudom.'),
               effects=[setflag('arato_elengedi')]),
        ], visible=all_(clue('n_arato_emlekszik'), item('rozika_level'))),
    ]),
    npc('szendrey', t('Szendrey Viktor'), t('Bányaigazgató'), sched(
        (hm(7), hm(12), 'igazgatosag', t('Az irodájában telefonál.')),
        (hm(12), hm(14), 'fogado', t('Ebédel, bort iszik.')),
        (hm(14), hm(18), 'igazgatosag', t('Az irodájában.')),
        (hm(18), hm(21), 'fogado', t('A bányabálon szónokol.')),
        (hm(21), END, 'igazgatosag', t('Az irodában iratokat rendez – egyedül.'))), [
        topic('gat', t('A gát'), [
            st('sz_gat', t('A Szent Borbála-gát a haladás diadala. Biztonságosabb, mint a bankom. Kérdése van még?'), lie=True),
        ]),
        topic('konyv', t('A pénztárkönyv'), [
            st('sz_hollosi', t('Őrmester! Ez az ember lopott tőlem! – Hollósi megragad, és a csendőrlaktanya fogdájába zár. Négy órába telik, mire elenged.'),
               visible=not_(flag('hollosi_semleges')), effects=[clock(240)]),
            st('sz_beismer', t('(Elsápad, körülnéz; Hollósi nem mozdul.) …Mit akar? Rendben. A kolóniát kiürítem, a bányát leállítom. Holnap reggel a megyére megyek. Csak ne itt, ne most.'),
               visible=flag('hollosi_semleges'), effects=[setflag('szendrey_leleplezve')]),
        ], visible=item('penztarkonyv')),
    ]),
    npc('kovacs', t('Kovács Imre'), t('Gátőr'), sched(
        (hm(6), hm(10), 'fogado', t('Reggeli pálinkát iszik.')),
        (hm(10), END, 'gatorhaz', t('A gátőrházban ül, a vízmércét nézi.'))), [
        topic('gat', t('A gát'), [
            st('ko_gat', t('Repedések vannak a zsilipoldali pillérben. Hetek óta nőnek. Szóltam Szendreynek, azt mondta, ha még egyszer szólok, mehetek.'),
               effects=[add('n_kovacs_repedes')]),
        ]),
        topic('hivatal', t('Kinek kellene jelenteni?'), [
            st('ko_hivatal', t('A megyei mérnöki hivatalnak. Csak távírón lehet, és csak Anna tudja a kódot. Én meg… én nem merem.'),
               effects=[add('n_hivatal')]),
        ], visible=clue('n_kovacs_repedes')),
        topic('parancs', t('A zsilipnyitási parancs'), [
            st('ko_parancs', t('Hivatalos parancs? Akkor kinyitom, Szendrey ide vagy oda. (Kimegy a zsilipházba; fél óra, mire a kerék enged. A víz zúgva indul a mederbe.)'),
               effects=[clock(30), setflag('zsilip_nyitva')]),
        ], visible=item('zsilipparancs')),
    ], present=any_(before(hm(21, 30)), flag('kovacs_jozan'))),
    npc('balla', t('Balla Péter'), t('Bányász, szakszervezeti szervező'), sched(
        (hm(14, 30), hm(18), 'kolonia', t('A barakk előtt a többiekkel suttog.')),
        (hm(18), hm(20), 'fogado', t('A bálon, a fal mellett, nem táncol.')),
        (hm(20), hm(22), 'kolonia', t('Egy zsákot pakol.')),
        (hm(22), hm(23, 50), 'gat', t('A zsilip mellett guggol, kanóccal.'))), [
        topic('banya', t('A bánya'), [
            st('ba_banya', t('Tizennégy óra a föld alatt, éhbérért, Szendrey zsebébe. Két éve tizenegy embert temettünk el, mert spórolt a dúcfán.')),
        ]),
        topic('ejjel', t('Mit csinálsz itt éjjel?'), [
            st('ba_robbant', t('Tűnj el innen, távírász. Tíz perccel éjfél előtt repül a zsilip. Hadd lássák végre, mit épített Szendrey.'),
               effects=[add('n_robbantas')]),
        ], visible=at('gat')),
        topic('terv', t('A robbantás'), [
            st('ba_tagad', t('Miféle robbantás? Mi csak bálozni jöttünk.'), lie=True),
            st('ba_meggyozve', t('A zsilipoldali pillér… az tartja az egészet? Akkor nem a zsilip repül, hanem az egész fal. És a kolónia van alatta. (Leteszi a zsákot.) Nem robbantunk. Szólok a többieknek.'),
               visible=any_(clue('n_tervrajz'), all_(clue('n_kovacs_repedes'), clue('n_sikkasztas'))),
               effects=[setflag('robbantas_meghiusitva')]),
        ], visible=any_(clue('n_robbantas'), clue('n_dinamit'))),
    ]),
    npc('terez', t('Mészáros Teréz'), t('Fogadósné'), sched(
        (hm(6), END, 'fogado', t('A pult mögött.'))), [
        topic('fogado', t('A fogadó'), [
            st('te_fogado', t('Ma bál van, kedves, nincs szabad szoba. Ha éhes, van gulyás.')),
        ]),
        topic('pince', t('A pince'), [
            st('te_tagad', t('Krumpli van a pincében, meg bor. Mit keresne ott?'), lie=True),
            st('te_kulcs', t('…Péter kérte, hogy rejtsem el. Azt mondta, csak a zsilipet viszi el. Ha az egész gát… Itt a kulcs. Vigye, mielőtt meggondolom.'),
               visible=any_(clue('n_tervrajz'), clue('n_kovacs_repedes')), effects=[give('pincekulcs')]),
        ], visible=any_(clue('n_dinamit'), clue('n_robbantas'))),
    ]),
    npc('hollosi', t('Hollósi Gyula'), t('Csendőr őrmester'), sched(
        (hm(6), hm(9), 'allomas', t('A peronon áll, mindenkit végigmér.')),
        (hm(9), hm(12), 'ter', t('A kút mellett pödri a bajszát.')),
        (hm(12), hm(14), 'igazgatosag', t('Szendrey irodája előtt vár – borítékra.')),
        (hm(14), hm(20), 'ter', t('Járőrözik.')),
        (hm(20), END, 'fogado', t('A bálon iszik.'))), [
        topic('rend', t('A rend'), [
            st('ho_rend', t('Feketevízen rend van. Én gondoskodom róla. Maga ne gondoskodjon semmiről, távírász.')),
        ]),
        topic('penz', t('A pénztárkönyv tételei'), [
            st('ho_semleges', t('(Belenéz, és elvörösödik.) Honnan van ez? …Jó. Én nem láttam semmit, maga sem. Ma este nem tartóztatok le senkit.'),
               effects=[setflag('hollosi_semleges')]),
        ], visible=item('penztarkonyv')),
    ]),
    npc('vida', t('Vida Antal'), t('Plébános'), sched(
        (hm(6), hm(12), 'templom', t('Misére készül.')),
        (hm(12), hm(14), 'kolonia', t('A betegeket látogatja.')),
        (hm(14), END, 'templom', t('A templomban imádkozik.'))), [
        topic('harang', t('Félreverni a harangot'), [
            st('vi_nem', t('Nem verhetem félre a harangot egy rossz álom miatt, fiam. Fél várost a hegyre küldenék a bál éjszakáján.'),
               visible=all_(before(hm(22)), not_(clue('n_arato_emlekszik')))),
            st('vi_igen', t('Hallja? A gát nyög… Félreverem. (Kötélhez lép; a harang zúgása betölti a völgyet. Az emberek kitódulnak az utcára, és a hegyoldal felé indulnak.)'),
               visible=any_(after(hm(22)), clue('n_arato_emlekszik')), effects=[setflag('kiurites')]),
        ], visible=clue('n_gatszakadas')),
        topic('arato', t('Arató Lőrinc'), [
            st('vi_arato', t('Szegény Lőrinc. Két éve minden nap gyónni jön, és mindig ugyanazt mondja: „Atyám, ma is elkéstem.” Mintha minden nap aznap lenne.')),
        ], visible=loops(1)),
    ]),
    npc('jolan', t('Nagy Jolán'), t('Varrónő'), sched(
        (hm(8), hm(10), 'templom', t('Gyertyát gyújt az emléktáblánál.')),
        (hm(10), hm(17), 'kolonia', t('Az ablakban varr.')),
        (hm(17), hm(19), 'ter', t('Bevásárol.')),
        (hm(19), END, 'kolonia', t('Otthon.'))), [
        topic('rozika', t('Arató Rozália'), [
            st('jo_rozika', t('Rozika a legjobb barátnőm volt. Az utolsó levelét nekem adta, hogy adjam oda az apjának, ha… Sosem mertem. Két éve hordom. Vigye el maga. Maga idegen, magától talán elfogadja.'),
               effects=[give('rozika_level')]),
        ], visible=clue('n_rozika')),
        topic('osveny', t('A torony és a gát'), [
            st('jo_osveny', t('Rozikával a torony mögötti régi bányászösvényen jártunk fel a gátra. Feleannyi, mint az országút, csak sötétben ne menjen.'),
               effects=[setflag('tudja_osvenyt'), add('n_osveny')]),
        ], visible=clue('n_rozika')),
    ]),
    npc('fodor', t('Fodor Márk'), t('Mérnök-segéd'), sched(
        (hm(6), hm(12), 'gat', t('Méricskél a gát koronáján.')),
        (hm(12), hm(16), 'fogado', t('Iratokat pakol a szobájában.')),
        (hm(16), hm(19), 'allomas', t('A peronon várja az esti vonatot.'))), [
        topic('gat', t('A gát'), [
            st('fo_gat', t('Kiváló mű, a terveknek megfelelően épült. Én csak a méréseket végzem.'), lie=True),
        ]),
        topic('terv', t('A repedések'), [
            st('fo_terv', t('(Körülnéz.) Igaza van. A tervrajz szerint a zsilipoldali pillér hordja a terhet, és a betonba feleannyi cement került, mint kellett volna. Itt a másolat. Ma este elutazom, és nem jövök vissza.'),
               effects=[add('n_tervrajz')]),
        ], visible=clue('n_kovacs_repedes')),
    ]),
]

notes = [
    {'id': 'n_gatszakadas', 'title': t('A gát átszakad'), 'text': t('Éjfél előtt egy perccel a gát átszakad, és a víz elönti a várost. Aztán reggel hat óra tíz van, és a vonaton ülsz.')},
    {'id': 'n_ora_szerkezet', 'title': t('Az óra hozza vissza a napot'), 'text': t('A toronyóra csillogó szerkezete tartja a hurkot. Meg lehet állítani – de ami utána jön, már nem ismétlődik.')},
    {'id': 'n_arato_rajz', 'title': t('Arató rajza'), 'text': t('„Hogy Rozika ne menjen le aznap a tárnába. Még egyszer.” Arató építette a szerkezetet. (A műhely csak 12 és 13 között üres.)')},
    {'id': 'n_arato_emlekszik', 'title': t('Arató is emlékszik'), 'text': t('Arató is átéli a hurkokat – háromszáznál is többet. Rozika, a lánya miatt csinálta.')},
    {'id': 'n_rozika', 'title': t('Arató Rozália'), 'text': t('1909. szeptember 14-én halt meg a tárnaomlásban, tizennyolc évesen.')},
    {'id': 'n_szefkod', 'title': t('A tárnaomlás napja'), 'text': t('1909. szeptember 14. – Szendrey ezt a napot nem felejti.')},
    {'id': 'n_kovacs_repedes', 'title': t('Repedt pillér'), 'text': t('A zsilipoldali pillér betonja porlik és reped. Kovács hetek óta jelzi.')},
    {'id': 'n_hivatal', 'title': t('A megyei mérnöki hivatal'), 'text': t('Ők rendelhetik el a zsilip nyitását. Csak távírón érhetők el, hívókóddal.')},
    {'id': 'n_hivokod', 'title': t('A hivatal hívókódja'), 'text': t('3618 – a távírón délig adható fel; a válasz este kilenckor érkezik.')},
    {'id': 'n_tervrajz', 'title': t('Fodor tervrajza'), 'text': t('A pillér hordja a gátat, és feleannyi cement került bele. Ha ott robbantanak, az egész fal leomlik.')},
    {'id': 'n_sikkasztas', 'title': t('Szendrey pénztárkönyve'), 'text': t('A cement fele soha nem érkezett meg; a különbség Szendrey és Hollósi zsebébe vándorolt.')},
    {'id': 'n_robbantas', 'title': t('Robbantás 23:50-kor'), 'text': t('Balla Péter és a bányászok tíz perccel éjfél előtt felrobbantják a zsilipet.')},
    {'id': 'n_dinamit', 'title': t('Dinamit a Hollós pincéjében'), 'text': t('Tizenkét láda dinamit Teréz pincéjében.')},
    {'id': 'n_osveny', 'title': t('A bányászösvény'), 'text': t('A torony mögül 30 perc a gát koronája – az országúton 55.')},
]

# V4.2: kóddal rajzolt városjelenetek, tárgyképek és szereplőalakok (tools/content/feketeviz_scenes.py).
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import feketeviz_scenes  # noqa: E402
feketeviz_scenes.cover(OUT)
feketeviz_scenes.apply(locations, objects, npcs, OUT)

w('varos.json', {
    'start': 'allomas', 'map': True, 'highlight': 'button',
    'locations': locations, 'objects': objects, 'combinations': [], 'puzzles': puzzles,
    'npcs': npcs, 'notes': notes, 'waits': [10, 30, 60],
})
w('answers.json', {'hivokod': '3618', 'szefkod': '0914'})

# ---------- Végigjátszás (megoldókulcs, nem kerül a csomagba) ----------
def mv(exit_id): return {'type': 'move', 'exitId': exit_id}
def look_(o): return {'type': 'interact', 'objectId': o, 'verb': 'examine'}
def take(o): return {'type': 'interact', 'objectId': o, 'verb': 'take'}
def talk(n, tp): return {'type': 'talk', 'npc': n, 'topic': tp}
def until(h, m=0): return {'type': 'waitUntil', 'time': hm(h, m)}

walk = [
    # 1. hurok: felderítés
    {'type': 'choose', 'choiceId': 'leszall'},
    mv('a_ter'), mv('t_torony'), look_('oraszerkezet'),
    mv('to_ter'), mv('t_templom'), look_('emlektabla'), look_('terkep'),
    mv('te_ter'), mv('t_gator'), look_('gatnaplo'),
    mv('g_ter'), mv('t_templom'), look_('korus'),
    mv('te_ter'), mv('t_torony'), mv('to_gat'), talk('fodor', 'terv'),
    mv('ga_torony'), until(12), look_('rajzasztal'),
    mv('to_gat'), until(22), talk('balla', 'ejjel'),
    until(23, 59),
    # 2. hurok: a terv
    {'type': 'input', 'objectId': 'tavirogep', 'puzzleId': 'hivokod', 'value': '3618'},
    mv('a_ter'), mv('t_igazg'),
    {'type': 'input', 'objectId': 'szef', 'puzzleId': 'szefkod', 'value': '0914'},
    take('szef'),
    mv('i_ter'), mv('t_templom'), until(8), talk('jolan', 'rozika'),
    mv('te_ter'), until(9), talk('hollosi', 'penz'),
    mv('t_gator'), take('palack'),
    mv('g_ter'), mv('t_fogado'), talk('terez', 'pince'),
    {'type': 'interact', 'objectId': 'pinceajto', 'verb': 'use', 'itemId': 'pincekulcs'},
    take('dinamit'),
    until(12), talk('szendrey', 'konyv'), talk('arato', 'nap'), talk('arato', 'rozika'),
    mv('f_ter'), mv('t_templom'), until(14), talk('vida', 'harang'),
    mv('te_ter'), mv('t_allomas'), until(21), take('valaszlap'),
    mv('a_ter'), mv('t_gator'), talk('kovacs', 'parancs'),
    mv('g_gat'), mv('ga_torony'),
    {'type': 'interact', 'objectId': 'oraszerkezet', 'verb': 'push'},
    {'type': 'choose', 'choiceId': 'hajnal'},
]
w('walkthrough.json', {'ending': 'hajnal', 'steps': walk})
