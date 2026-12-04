import json, hashlib, os, sys
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
SALT = 'a3f19c0b7e2d4c6a8b1e5f7d9c0a2b4e'
H = lambda q, o: hashlib.sha256(f'{SALT}:{q}:{o}'.encode()).hexdigest()
t = lambda hu, en=None: {'hu': hu, **({'en': en} if en else {})}
def w(name, data):
    with open(os.path.join(out, name), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2); f.write('\n')

w('manifest.json', {
  "version": 1, "id": "proba-ugy",
  "title": t("Próbaügy", "Test case"),
  "description": t("Fejlesztői próbakönyv: egy rövid nyomozás a jegyzetfüzettel.", "Developer test book: a short investigation with the notebook."),
  "genre": t("Nyomozás", "Detective"),
  "difficulty": "easy", "minutes": 10, "defaultLocale": "hu",
  "statLabels": {"reflex": t("Reflex"), "technika": t("Technika"), "kitartas": t("Kitartás"), "szerencse": t("Szerencse")},
  "theme": {"background": "#1d1a16", "surface": "#29241e", "accent": "#c9a227", "text": "#f3ede2", "font": "system"},
  "characterMode": "preset",
  "clock": {"start": 480, "display": "hhmm", "deadlines": [
    {"id": "nap1_vege", "at": 1320, "effects": [], "exit": {"type": "goToChapter", "chapterId": "vege", "entry": "idovege"}, "once": True}
  ]}
})
w('heroes.json', [{
  "id": "nyomozo", "name": "Szalai Vera", "role": "Kárszakértő", "description": "Éles szemű biztosítási nyomozó.",
  "stats": {"kitartas": 6, "reflex": 6, "technika": 7, "szerencse": 6, "eletero": 6},
  "card": {"id": "jegyzet", "name": "Jegyzetfüzet", "description": "Egy Technika-próba újradobható.", "options": [{"type": "reroll", "stats": ["technika"]}]}
}])
w('items.json', [])
w('chapters.json', {"start": "bevezeto", "deathEndingId": "idovege", "chapters": [
  {"id": "bevezeto", "engine": "story", "file": "bevezeto.json"},
  {"id": "tetthely", "engine": "exploration", "file": "tetthely.json"},
  {"id": "nyomozas", "engine": "deduction", "file": "nyomozas.json"},
  {"id": "vege", "engine": "story", "file": "vege.json"}]})
w('bevezeto.json', {"startNodeId": "erkezes", "deathEndingId": "idovege", "nodes": [
  {"kind": "scene", "id": "erkezes", "title": "Reggel a villában",
   "text": "A gazdasszonyt holtan találták a hideg üvegházban. A férje és a kertész a hallban vár. Először nézz körül, aztán beszélj velük.",
   "choices": [{"id": "korulnez", "text": "Körülnézel a kazánházban", "target": "chapter:tetthely#kazanhaz"}]},
  {"kind": "ending", "id": "idovege", "title": "Este lett", "text": "Lejárt a nap, az ügy lezáratlan maradt.", "endingType": "death"}]})
full = {"type": "rect", "x": 10, "y": 10, "w": 30, "h": 40}
right = {"type": "rect", "x": 60, "y": 10, "w": 30, "h": 40}
door = {"type": "rect", "x": 40, "y": 60, "w": 20, "h": 35}
w('tetthely.json', {
  "start": "kazanhaz", "map": True,
  "locations": [
    {"id": "kazanhaz", "title": t("Kazánház", "Boiler room"), "image": "images/kazanhaz.jpg", "map": {"x": 30, "y": 50},
     "exits": [
       {"id": "fel", "label": t("A hálószobába"), "to": "haloszoba", "area": door, "cost": {"minutes": 5}},
       {"id": "hall", "label": t("Vissza a hallba (kihallgatás)"), "to": "kazanhaz", "area": {"type": "rect", "x": 0, "y": 85, "w": 20, "h": 15}, "effects": [{"type": "goToChapter", "chapterId": "nyomozas", "entry": "nap1"}]}],
     "hotspots": [{"id": "h_naplo", "object": "naplo", "area": full}]},
    {"id": "haloszoba", "title": t("Hálószoba", "Bedroom"), "image": "images/haloszoba.jpg", "map": {"x": 70, "y": 30},
     "exits": [{"id": "le", "label": t("Le a kazánházba"), "to": "kazanhaz", "area": door, "cost": {"minutes": 5}}],
     "hotspots": [{"id": "h_vaza", "object": "vaza", "area": right}]}],
  "objects": [
    {"id": "naplo", "name": t("Kazánnapló", "Boiler log"), "initial": "alap",
     "states": [{"id": "alap", "text": t("Kopott füzet a kazán mellett.")}],
     "interactions": [{"id": "olvas", "verb": "examine", "once": True, "cost": {"minutes": 10},
        "text": t("Az utolsó bejegyzés: „1:10 – leállítva.” Az írás szálkás, nem a kertészé."),
        "effects": [{"type": "addClue", "clueId": "b_naplo"}, {"type": "addClue", "clueId": "b_iras"}]}]},
    {"id": "vaza", "name": t("Mimózás váza", "Vase of mimosa"), "initial": "alap",
     "states": [{"id": "alap", "text": t("Mimóza a komódon, a szirmok szétszórva.")}],
     "interactions": [{"id": "nez", "verb": "examine", "once": True, "cost": {"minutes": 10},
        "text": t("A szőnyegen sárga virágpor – ugyanaz, ami a halott köntösén volt."),
        "effects": [{"type": "addClue", "clueId": "b_virag"}]}]}],
  "combinations": [], "puzzles": []})
w('nyomozas.json', {
  "title": t("Próbaügy", "Test case"),
  "days": [{"id": "nap1", "title": t("Első nap", "Day one"), "start": 480}],
  "persons": [
    {"id": "kertesz", "name": t("Marosi, a kertész"), "role": t("Kertész"),
     "present": {"type": "clockBefore", "time": 1200}, "absentText": t("A kertész este nyolckor hazament."),
     "topics": [
       {"id": "este", "label": t("Mit csinált éjjel?"), "statements": [
          {"id": "k_aludt", "text": t("Egész éjjel aludtam, semmit nem hallottam."), "lie": True},
          {"id": "k_kazan", "text": t("Este tízkor még én töltöttem fel a kazánt."), "effects": [{"type": "addClue", "clueId": "b_vallomas"}]},
          {"id": "k_bevallja", "text": t("Jól van… Egykor felkeltem. A gazdát láttam a kazánnál, ő zárta el a szelepet."),
           "visible": {"type": "contradictionFound", "contradiction": "c_kertesz"}, "effects": [{"type": "addClue", "clueId": "b_tanu"}]}]}]},
    {"id": "ferj", "name": t("Vértessy Gáspár"), "role": t("A férj"), "trust": 2,
     "topics": [
       {"id": "ejjel", "label": t("Az éjszaka"), "statements": [
          {"id": "f_aludt", "text": t("Aludtam. Reggel tudtam meg, mi történt."), "lie": True},
          {"id": "f_beismer", "text": t("Rendben. Bevittem az üvegházba. Azt hittem, a szíve… A kötvény éjféltől élt."),
           "visible": {"type": "contradictionFound", "contradiction": "c_ferj"}}]}]}],
  "evidence": [
    {"id": "b_naplo", "title": t("Kazánnapló"), "text": t("„1:10 – leállítva.”"), "category": "document"},
    {"id": "b_iras", "title": t("Szálkás kézírás"), "text": t("A napló utolsó sora nem a kertész írása."), "category": "observation"},
    {"id": "b_vallomas", "title": t("A kertész vallomása"), "text": t("Este tízkor feltöltötte a kazánt."), "category": "testimony"},
    {"id": "b_tanu", "title": t("Szemtanú"), "text": t("A kertész látta a gazdát a kazánnál egykor."), "category": "testimony"},
    {"id": "b_virag", "title": t("Virágpor"), "text": t("Mimóza a hálószobából – a köntösön is."), "category": "object"},
    {"id": "b_kovetk", "title": t("A férj írása"), "text": t("A naplót a férj írta: ő állította le a kazánt."), "category": "observation"}],
  "syntheses": [
    {"id": "s_iras", "a": "b_iras", "b": "b_vallomas", "gives": "b_kovetk",
     "text": t("Ha a kertész tízkor feltöltötte, és a leállítást más írta be… a szálkás írás a férjé!")}],
  "contradictions": [
    {"id": "c_kertesz", "statement": "k_aludt", "evidence": "b_naplo",
     "text": t("— Ha aludt, ki látta a kazánt egykor? A napló szerint valaki ott volt."), "reveals": ["k_bevallja"]},
    {"id": "c_ferj", "statement": "f_aludt", "evidence": "b_kovetk",
     "text": t("— A napló utolsó sorát az ön keze írta."), "reveals": ["f_beismer"]},
    {"id": "c_ferj2", "statement": "f_aludt", "evidence": "b_tanu",
     "text": t("— A kertész látta önt a kazánnál, egykor."), "reveals": ["f_beismer"]}],
  "board": {"salt": SALT, "questions": [
    {"id": "rendezo", "prompt": t("Ki vitte a holttestet az üvegházba?"),
     "options": [{"id": "ferj", "label": t("A férj")}, {"id": "kertesz", "label": t("A kertész")}],
     "solution": [H('rendezo', 'ferj')], "support": [["c_ferj"], ["c_ferj2"]]},
    {"id": "hely", "prompt": t("Hol halt meg valójában?"),
     "options": [{"id": "uveghaz", "label": t("Az üvegházban")}, {"id": "haloszoba", "label": t("A hálószobában")}],
     "solution": [H('hely', 'haloszoba')], "support": [["b_virag"], ["f_beismer"]]}]},
  "verdicts": [
    {"id": "igazsag", "minCorrect": 2, "text": t("Minden darab a helyére kerül."), "exit": {"type": "goToChapter", "chapterId": "vege", "entry": "igazsag"}},
    {"id": "rossz", "answers": [{"question": "rendezo", "option": "kertesz"}], "text": t("A kertész sápadtan néz rád."), "exit": {"type": "goToChapter", "chapterId": "vege", "entry": "vakvagany"}},
    {"id": "felig", "text": t("Valami nem stimmel, de lezárod az ügyet."), "exit": {"type": "goToChapter", "chapterId": "vege", "entry": "felig"}}],
  "hints": [
    {"id": "s1", "when": {"type": "not", "condition": {"type": "hasClue", "clueId": "b_naplo"}}, "text": t("Nézd meg a kazánházat, mielőtt kérdezel.")},
    {"id": "s2", "when": {"type": "not", "condition": {"type": "contradictionFound", "contradiction": "c_kertesz"}}, "text": t("A kertész azt mondja, aludt. Mit szól ehhez a napló?")}],
  "fairness": "strict"
})
w('vege.json', {"startNodeId": "igazsag", "deathEndingId": "idovege", "nodes": [
  {"kind": "ending", "id": "igazsag", "title": "Az igazság", "text": "A férj beismeri, hogy ő vitte át a holttestet a biztosítás miatt.", "endingType": "victory"},
  {"kind": "ending", "id": "felig", "title": "Félig tiszta ügy", "text": "A tettest megnevezted, de a részletekben tévedtél.", "endingType": "victory"},
  {"kind": "ending", "id": "vakvagany", "title": "Vakvágány", "text": "Ártatlant vádoltál. A férj megússza.", "endingType": "victory"},
  {"kind": "ending", "id": "idovege", "title": "Este lett", "text": "Lejárt a nap, az ügy lezáratlan maradt.", "endingType": "death"}]})
w('answers.json', {"board.rendezo": "ferj", "board.hely": "haloszoba"})
