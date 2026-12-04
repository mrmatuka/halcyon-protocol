# Tartalomgenerátorok

A nyomozós könyvek JSON-ját generátor írja, mert az ügytábla és a számzár sózott hash-eket használ, és a sok kereszthivatkozást így könnyebb hibátlanul tartani. A forrás a generátor; a JSON-t ne szerkeszd kézzel.

```sh
python3 tools/content/uveghaz.py adventures/_uveghaz
python3 tools/content/proba_ugy.py adventures/_proba-ugy
npx tsx tools/validate-adventure.ts adventures/_uveghaz
```

Az `answers.json` (megoldókulcs) a könyvtárban marad, de a kiadott csomagba soha nem kerül.
