# Tartalomgenerátorok

A nyomozós könyvek JSON-ját generátor írja, mert az ügytábla és a számzár sózott hash-eket használ, és a sok kereszthivatkozást így könnyebb hibátlanul tartani. A forrás a generátor; a JSON-t ne szerkeszd kézzel.

```sh
python3 tools/content/uveghaz.py adventures/uveghaz
python3 tools/content/proba_ugy.py adventures/_proba-ugy
npx tsx tools/validate-adventure.ts adventures/uveghaz
```

Az `answers.json` (megoldókulcs) a könyvtárban marad, de a kiadott csomagba soha nem kerül.

Az időhurkos könyvek állapottere a megoldónak túl nagy: helyette a `walkthrough.json` (szerzői végigjátszás, `waitUntil` álakcióval) bizonyítja a megoldhatóságot; a `validate-adventure` és a tesztek lejátsszák.

```sh
python3 tools/content/feketeviz.py adventures/feketeviz
python3 tools/content/proba_varos.py adventures/_proba-varos
```

A két könyv borítója és helyszínképei generált, tipografikus helyőrzők (`python3 tools/content/art.py adventures`), amíg nincs festett illusztráció.
