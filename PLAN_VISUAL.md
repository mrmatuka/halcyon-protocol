# Kalandpolc – Képre kattintós játékélmény – Fejlesztési terv

Indítva: 2026-12-04, a projektgazda visszajelzése alapján: a Nyomozás és az Időhurok könyvek „ugyanúgy néznek ki, mint a többi, feleletválasztósak”; a cél a képre kattintós, szabadulószobás, nyomozós élmény ([IDEAS.md](IDEAS.md) 2–3. pont, a projektgazda kérésére feldolgozva).

Döntések (projektgazda, 2026-12-04):

- **Képek:** a jeleneteket most kóddal rajzolt, stilizált vektoros (SVG) képek adják, amelyeken a tárgyak pontosan ott vannak, ahová kattintani kell, és állapotot váltanak. Később festett képre cserélhetők (a tartalomformátum ugyanaz marad).
- **Sorrend:** előbb egy új, rövid szabadulószoba-mintakönyv, ezen csiszolódik a felület; utána az Üvegház és a Feketevíz átdolgozása.

## Mi a baj most

1. A helyszínképeken nincs rajta semmi, amire kattintani lehetne; a kattintható területek láthatatlanok.
2. Ezért a „Mit látok itt?” gomblista viszi a játékot (ráadásul olvashatatlan kontraszttal).
3. A tárgyhasználat, a zárak és a nyomozás is listákból és legördülő menükből áll.
4. A fejléc gombsora (Mentés 1, Mentés 2, Főmenü, Újrakezdés, Haladás) elveszi a helyet a jelenettől.

## Lépések

### V1 – Jelenet-központú felület

- [x] **V1.1** Állapotfüggő tárgyképek (sprite-ok): a hotspot `sprites` mezője az objektum állapotához rendel képet, amely a hotspot dobozában jelenik meg (nyitott fiók, eltolt festmény, eltűnt kulcs).
- [x] **V1.2** A jelenet a képernyő közepe: teljes szélesség, a kép saját képarányával; a kijáratok a képen nyíl-jelvénnyel; koppintásra finom kiemelés.
- [x] **V1.3** Művelet-buborék a kiválasztott tárgynál (Megvizsgál, Felvesz, Kinyit, Használ…) és szövegdoboz a jelenet alján – nincs külön lista a fő nézetben.
- [x] **V1.4** Tárgysáv: koppintással „kézbe veszed” a tárgyat, és a jelenet egy pontjára koppintva használod; két tárgy egymás után = kombinálás.
- [x] **V1.5** A „Mit látok itt?” lista akadálymentes tartalékként összecsukva marad; a fejléc gombjai egy Menübe kerülnek; a kontraszthiba javul.
- [x] **V1.6** Számzár tárcsákkal (fel/le), sorrend-feladvány szimbólumgombokkal.

### V2 – Szabadulószoba-mintakönyv

- [x] **V2.1** „A tizenharmadik szoba”: 5–6 helyiség (előcsarnok, könyvtár, dolgozószoba, hálószoba, pince, titkos szoba), rézkulcs → fiók → levél → könyv → titkos ajtó; számzár; sötét pince zseblámpával; kombinálás; éjfélig ki kell jutni.
- [x] **V2.2** Kóddal rajzolt SVG-jelenetek és tárgy-sprite-ok (`tools/content/`), a hotspotok a rajzzal együtt generálva.
- [x] **V2.3** Végigjátszás-, megoldó- és e2e-tesztek (koppintás a képen, tárgy a kézben, tárcsás számzár), mobil / fekvő / tablet. (A fekvő és tablet elrendezést a közös exploration e2e-tesztek fedik.)

### V3 – Nyomozós tábla

- [x] **V3.1** Vizuális ügytábla: parafatábla felszúrt bizonyíték- és személykártyákkal; szembesítés = állítás + kártya, összevetés = két kártya összekötése.

### V4 – A két könyv átdolgozása

- [ ] **V4.1** Az üvegház: rajzolt villajelenetek, a tárgyak a képen; a nyomozás a táblán.
- [ ] **V4.2** Feketevíz: rajzolt városjelenetek, a személyek alakként a képen (menetrend szerint), a térkép mint navigáció.

### V5 – Súgó, regresszió

- [ ] **V5.1** Súgó (HU + EN) a képre kattintós vezérléshez; e2e és arany tesztek.
