# Fejlesztői próbaváros az Időhurok motorhoz. Futtatás: python3 proba_varos.py adventures/_proba-varos
import hashlib, json, os, sys
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
t = lambda hu, en=None: {'hu': hu, **({'en': en} if en else {})}
def w(name, data):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2); f.write('\n')
R = lambda x, y, w_, h_: {'type': 'rect', 'x': x, 'y': y, 'w': w_, 'h': h_}
SALT = '9f3c2a1b0e8d7c6b5a4f3e2d1c0b9a8f'
H = lambda v: hashlib.sha256(f'{SALT}:{v}'.encode()).hexdigest()
START, RESET = 6 * 60, 23 * 60 + 59

w('manifest.json', {
    'version': 1, 'id': 'proba-varos', 'title': t('Próbaváros', 'Test town'),
    'description': t('Fejlesztői próbakönyv: egy nap, amely újra és újra kezdődik.', 'Developer test book: a day that keeps starting over.'),
    'genre': t('Időhurok', 'Time loop'), 'difficulty': 'easy', 'minutes': 10, 'defaultLocale': 'hu',
    'statLabels': {'reflex': t('Reflex'), 'technika': t('Technika'), 'kitartas': t('Kitartás'), 'szerencse': t('Szerencse')},
    'theme': {'background': '#16181d', 'surface': '#20232a', 'accent': '#7fb3d5', 'text': '#eef1f5', 'font': 'system'},
    'characterMode': 'preset',
    'clock': {'start': START, 'display': 'hhmm', 'deadlines': [
        {'id': 'harang', 'at': 12 * 60, 'effects': [], 'text': t('Delet harangoznak.'), 'once': True},
        {'id': 'gatszakadas', 'at': 23 * 60, 'effects': [], 'text': t('Valahol messze reccsen a gát.'), 'once': True},
    ]},
})
w('heroes.json', [{'id': 'tavirasz', 'name': 'Rozs Dániel', 'role': 'Távírász', 'description': 'A reggeli vonattal érkezett.',
    'stats': {'kitartas': 6, 'reflex': 6, 'technika': 7, 'szerencse': 6, 'eletero': 5},
    'card': {'id': 'k', 'name': 'Újrapróba', 'description': 'Egy Technika-próba újradobható.', 'options': [{'type': 'reroll', 'stats': ['technika']}]}}])
w('items.json', [])
w('chapters.json', {
    'start': 'prologus', 'deathEndingId': 'elarasztva',
    'chapters': [
        {'id': 'prologus', 'engine': 'story', 'file': 'prologus.json'},
        {'id': 'varos', 'engine': 'town', 'file': 'varos.json'},
        {'id': 'vege', 'engine': 'story', 'file': 'vege.json'},
    ],
    'counters': [{'id': 'hurok', 'scope': 'knowledge'}],
    'flags': [{'id': 'tudja_kodot', 'scope': 'knowledge'}, {'id': 'zsilip_nyitva'}],
    'loop': {'resetAt': RESET, 'restart': {'chapterId': 'varos', 'entry': 'allomas'}, 'counter': 'hurok'},
})
w('prologus.json', {'startNodeId': 'erkezes', 'deathEndingId': 'elarasztva', 'nodes': [
    {'kind': 'scene', 'id': 'erkezes', 'title': 'Reggel hat', 'text': 'Leszállsz a vonatról. A gát a völgy fölött magasodik.',
     'choices': [{'id': 'ki', 'text': 'Kilépsz az állomásra', 'target': 'chapter:varos#allomas'}]},
    {'kind': 'ending', 'id': 'elarasztva', 'title': 'Elárasztva', 'text': 'A víz mindent elvisz.', 'endingType': 'death'}]})
w('vege.json', {'startNodeId': 'megmentve', 'deathEndingId': 'elarasztva', 'nodes': [
    {'kind': 'ending', 'id': 'megmentve', 'title': 'Hajnal', 'text': 'A gát kitart. Reggel nyolckor a nap már nem kezdődik újra.', 'endingType': 'victory'},
    {'kind': 'ending', 'id': 'elarasztva', 'title': 'Elárasztva', 'text': 'A víz mindent elvisz.', 'endingType': 'death'}]})
back = lambda to: {'id': 'vissza_' + to, 'label': t('Vissza'), 'to': to, 'area': R(0, 80, 20, 20), 'cost': {'minutes': 30}}
w('varos.json', {
    'start': 'allomas', 'map': True,
    'locations': [
        {'id': 'allomas', 'title': t('Állomás'), 'image': 'images/allomas.jpg', 'map': {'x': 15, 'y': 70},
         'exits': [{'id': 'terre', 'label': t('A főtérre'), 'to': 'ter', 'area': R(70, 30, 25, 40), 'cost': {'minutes': 20}}], 'hotspots': []},
        {'id': 'ter', 'title': t('Főtér'), 'image': 'images/ter.jpg', 'map': {'x': 50, 'y': 50},
         'exits': [{'id': 'allomasra', 'label': t('Az állomásra'), 'to': 'allomas', 'area': R(0, 30, 20, 40), 'cost': {'minutes': 20}},
                   {'id': 'gatra', 'label': t('Fel a gátra'), 'to': 'gat', 'area': R(75, 0, 25, 30), 'cost': {'minutes': 45}}], 'hotspots': []},
        {'id': 'gat', 'title': t('A gát'), 'image': 'images/gat.jpg', 'map': {'x': 80, 'y': 15},
         'exits': [{'id': 'le', 'label': t('Le a térre'), 'to': 'ter', 'area': R(0, 70, 25, 30), 'cost': {'minutes': 45}}],
         'hotspots': [{'id': 'h_zsilip', 'object': 'zsilip', 'area': R(30, 30, 40, 40)}]}],
    'objects': [{'id': 'zsilip', 'name': t('Zsilipkerék'), 'initial': 'zarva',
        'states': [{'id': 'zarva', 'text': t('A zsilipkerék lakatolt; számzár fogja.')}, {'id': 'nyitva', 'text': t('A zsilip nyitva, zúg a víz.')}],
        'interactions': [{'id': 'kod', 'verb': 'input', 'puzzle': 'zsilip_kod', 'state': 'zarva'}]}],
    'combinations': [],
    'puzzles': [{'id': 'zsilip_kod', 'kind': 'digits', 'length': 3, 'prompt': t('Háromjegyű kód.'), 'salt': SALT, 'hashes': [H('427')],
        'onSolve': {'text': t('A zsilip kinyílik; a víz leereszt.'), 'setState': 'nyitva',
                    'effects': [{'type': 'goToChapter', 'chapterId': 'vege', 'entry': 'megmentve'}]},
        'onFail': {'text': t('Nem nyílik.')}}],
    'npcs': [
        {'id': 'gatőr'.replace('ő', 'o'), 'name': t('Kovács, a gátőr'), 'role': t('Gátőr'),
         'schedule': [{'from': START, 'to': 14 * 60, 'at': 'ter', 'activity': t('A kocsmapultnál iszik.')},
                      {'from': 14 * 60, 'to': RESET, 'at': 'gat', 'activity': t('A gátőrházban alszik.')}],
         'topics': [{'id': 'kod', 'label': t('A zsilip'), 'statements': [
             {'id': 'g_kod', 'text': t('A kód? Négy-kettő-hét. Úgyis mindegy, holnapra elfelejtem.'),
              'effects': [{'type': 'setFlag', 'flag': 'tudja_kodot'}, {'type': 'addClue', 'clueId': 'n_kod'}]}]},
            {'id': 'hurok', 'label': t('Ismerősnek tűnik ez a nap?'), 'visible': {'type': 'counterAtLeast', 'counter': 'hurok', 'value': 1},
             'statements': [{'id': 'g_hurok', 'text': t('Ismerős? Fiam, minden nap ugyanilyen ebben a városban.')}]}]}],
    'notes': [{'id': 'n_kod', 'title': t('A zsilip kódja'), 'text': t('Kovács szerint: 427.')}],
})
w('answers.json', {'zsilip_kod': '427'})
