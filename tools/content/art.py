# Egyszerű, generált tipografikus borítók és helyszínképek a két új könyvhöz (amíg nincs festett illusztráció).
# Futtatás: python3 tools/content/art.py adventures
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = sys.argv[1]
SERIF = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
SERIF_REG = '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'


def hexrgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def gradient(w, h, top, bottom):
    im = Image.new('RGB', (w, h))
    d = ImageDraw.Draw(im)
    a, b = hexrgb(top), hexrgb(bottom)
    for y in range(h):
        k = y / max(1, h - 1)
        d.line([(0, y), (w, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3)))
    return im


def vignette(im, strength=0.55):
    w, h = im.size
    mask = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(mask)
    d.ellipse([-w * 0.25, -h * 0.35, w * 1.25, h * 1.35], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(min(w, h) // 6))
    dark = Image.new('RGB', (w, h), (0, 0, 0))
    return Image.composite(im, Image.blend(im, dark, strength), mask)


# ---------- Motívumok (vonalas, áttetsző rajzolat) ----------
def panes(d, w, h, c):
    cx, base, r = w * 0.5, h * 0.95, w * 0.42
    for i in range(0, 181, 15):
        a = math.radians(180 + i)
        d.line([(cx, base), (cx + r * math.cos(a), base + r * 1.2 * math.sin(a))], fill=c, width=3)
    for k in range(1, 6):
        rr = r * k / 5
        d.arc([cx - rr, base - rr * 1.2, cx + rr, base + rr * 1.2], 180, 360, fill=c, width=3)


def orchid(d, w, h, c, cx=None, cy=None, s=1.0):
    cx, cy = cx or w * 0.72, cy or h * 0.38
    for k in range(5):
        a = math.radians(k * 72 - 90)
        x, y = cx + math.cos(a) * 60 * s, cy + math.sin(a) * 60 * s
        d.ellipse([x - 45 * s, y - 28 * s, x + 45 * s, y + 28 * s], outline=c, width=4)
    d.ellipse([cx - 18 * s, cy - 18 * s, cx + 18 * s, cy + 18 * s], outline=c, width=4)


def snow(d, w, h, c, n=180, seed=1):
    rnd = random.Random(seed)
    for _ in range(n):
        x, y, r = rnd.random() * w, rnd.random() * h, rnd.choice([1, 2, 2, 3])
        d.ellipse([x - r, y - r, x + r, y + r], fill=c)


def clockface(d, w, h, c, cx=None, cy=None, r=None, hm=(23, 59)):
    cx, cy, r = cx or w * 0.5, cy or h * 0.42, r or min(w, h) * 0.22
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=c, width=6)
    for k in range(12):
        a = math.radians(k * 30 - 90)
        d.line([(cx + math.cos(a) * r * 0.82, cy + math.sin(a) * r * 0.82), (cx + math.cos(a) * r * 0.95, cy + math.sin(a) * r * 0.95)], fill=c, width=5)
    hh, mm = hm
    am, ah = math.radians(mm * 6 - 90), math.radians((hh % 12 + mm / 60) * 30 - 90)
    d.line([(cx, cy), (cx + math.cos(am) * r * 0.85, cy + math.sin(am) * r * 0.85)], fill=c, width=5)
    d.line([(cx, cy), (cx + math.cos(ah) * r * 0.55, cy + math.sin(ah) * r * 0.55)], fill=c, width=8)


def dam(d, w, h, c):
    top, bot = h * 0.28, h * 0.78
    d.polygon([(w * 0.08, bot), (w * 0.28, top), (w * 0.72, top), (w * 0.92, bot)], outline=c, width=5)
    for k in range(1, 7):
        y = top + (bot - top) * k / 7
        d.line([(w * 0.08 + (w * 0.2) * (1 - k / 7), y), (w * 0.92 - (w * 0.2) * (1 - k / 7), y)], fill=c, width=2)
    waves(d, w, h, c, y0=bot + 20)


def waves(d, w, h, c, y0=None, n=5):
    y0 = y0 or h * 0.7
    for k in range(n):
        y = y0 + k * 22
        pts = [(x, y + math.sin(x / 40 + k) * 8) for x in range(0, w + 20, 20)]
        d.line(pts, fill=c, width=3)


def corridor(d, w, h, c):
    cx, cy = w * 0.5, h * 0.45
    for x, y in [(0, 0), (w, 0), (0, h), (w, h)]:
        d.line([(x, y), (cx, cy)], fill=c, width=3)
    for k in range(1, 6):
        s = k / 6
        d.rectangle([cx - cx * s, cy - cy * s, cx + (w - cx) * s, cy + (h - cy) * s], outline=c, width=2)


def boiler(d, w, h, c):
    d.rounded_rectangle([w * 0.35, h * 0.2, w * 0.65, h * 0.85], radius=60, outline=c, width=6)
    d.ellipse([w * 0.44, h * 0.5, w * 0.56, h * 0.7], outline=c, width=5)
    d.line([(w * 0.5, h * 0.2), (w * 0.5, h * 0.05)], fill=c, width=10)


def books(d, w, h, c):
    x = w * 0.12
    rnd = random.Random(3)
    while x < w * 0.88:
        bw = rnd.randint(18, 40)
        bh = rnd.randint(int(h * 0.25), int(h * 0.35))
        for shelf in (0.45, 0.85):
            d.rectangle([x, h * shelf - bh, x + bw, h * shelf], outline=c, width=2)
        x += bw + 4
    for shelf in (0.45, 0.85):
        d.line([(w * 0.1, h * shelf), (w * 0.9, h * shelf)], fill=c, width=5)


def bed(d, w, h, c):
    d.rectangle([w * 0.2, h * 0.5, w * 0.8, h * 0.8], outline=c, width=5)
    d.rectangle([w * 0.2, h * 0.35, w * 0.3, h * 0.8], outline=c, width=5)
    d.ellipse([w * 0.66, h * 0.2, w * 0.76, h * 0.3], outline=c, width=4)
    d.line([(w * 0.71, h * 0.3), (w * 0.71, h * 0.5)], fill=c, width=4)


def easel(d, w, h, c):
    d.line([(w * 0.5, h * 0.1), (w * 0.35, h * 0.9)], fill=c, width=6)
    d.line([(w * 0.5, h * 0.1), (w * 0.65, h * 0.9)], fill=c, width=6)
    d.rectangle([w * 0.38, h * 0.2, w * 0.62, h * 0.55], outline=c, width=5)


def suitcase(d, w, h, c):
    d.rounded_rectangle([w * 0.3, h * 0.35, w * 0.7, h * 0.8], radius=20, outline=c, width=6)
    d.arc([w * 0.44, h * 0.25, w * 0.56, h * 0.42], 180, 360, fill=c, width=6)


def hearth(d, w, h, c):
    d.rectangle([w * 0.3, h * 0.3, w * 0.7, h * 0.85], outline=c, width=6)
    d.polygon([(w * 0.45, h * 0.8), (w * 0.5, h * 0.55), (w * 0.55, h * 0.8)], outline=c, width=4)


def desk(d, w, h, c):
    d.rectangle([w * 0.2, h * 0.55, w * 0.8, h * 0.62], outline=c, width=5)
    d.line([(w * 0.25, h * 0.62), (w * 0.25, h * 0.9)], fill=c, width=5)
    d.line([(w * 0.75, h * 0.62), (w * 0.75, h * 0.9)], fill=c, width=5)
    d.rectangle([w * 0.62, h * 0.15, w * 0.85, h * 0.45], outline=c, width=5)
    d.ellipse([w * 0.71, h * 0.27, w * 0.76, h * 0.33], outline=c, width=4)


def rails(d, w, h, c):
    for x0, x1 in [(w * 0.42, w * 0.1), (w * 0.58, w * 0.9)]:
        d.line([(x0, h * 0.35), (x1, h)], fill=c, width=5)
    for k in range(1, 9):
        y = h * 0.35 + (h * 0.65) * (k / 9) ** 1.6
        s = (y - h * 0.35) / (h * 0.65)
        d.line([(w * 0.42 - w * 0.32 * s, y), (w * 0.58 + w * 0.32 * s, y)], fill=c, width=3)


def square(d, w, h, c):
    d.ellipse([w * 0.42, h * 0.55, w * 0.58, h * 0.75], outline=c, width=5)
    for x in (0.12, 0.3, 0.7, 0.88):
        d.polygon([(w * (x - 0.07), h * 0.5), (w * x, h * 0.3), (w * (x + 0.07), h * 0.5)], outline=c, width=4)
        d.rectangle([w * (x - 0.07), h * 0.5, w * (x + 0.07), h * 0.85], outline=c, width=4)


def church(d, w, h, c):
    d.polygon([(w * 0.5, h * 0.05), (w * 0.42, h * 0.3), (w * 0.58, h * 0.3)], outline=c, width=5)
    d.rectangle([w * 0.42, h * 0.3, w * 0.58, h * 0.9], outline=c, width=5)
    d.rectangle([w * 0.25, h * 0.55, w * 0.75, h * 0.9], outline=c, width=5)
    d.arc([w * 0.46, h * 0.68, w * 0.54, h * 0.82], 180, 360, fill=c, width=4)


def cottages(d, w, h, c):
    for x in (0.15, 0.35, 0.55, 0.75):
        d.polygon([(w * x, h * 0.55), (w * (x + 0.08), h * 0.4), (w * (x + 0.16), h * 0.55)], outline=c, width=4)
        d.rectangle([w * x, h * 0.55, w * (x + 0.16), h * 0.8], outline=c, width=4)
        d.line([(w * (x + 0.12), h * 0.45), (w * (x + 0.12), h * 0.38)], fill=c, width=6)


def office(d, w, h, c):
    d.rectangle([w * 0.2, h * 0.2, w * 0.8, h * 0.85], outline=c, width=6)
    for r in range(3):
        for k in range(4):
            x, y = w * (0.26 + k * 0.14), h * (0.28 + r * 0.17)
            d.rectangle([x, y, x + w * 0.08, y + h * 0.1], outline=c, width=3)


def tankard(d, w, h, c):
    d.rounded_rectangle([w * 0.4, h * 0.35, w * 0.58, h * 0.8], radius=12, outline=c, width=6)
    d.arc([w * 0.54, h * 0.45, w * 0.66, h * 0.68], 270, 90, fill=c, width=6)
    waves(d, w, h, c, y0=h * 0.88, n=2)


def hut(d, w, h, c):
    d.polygon([(w * 0.3, h * 0.5), (w * 0.5, h * 0.25), (w * 0.7, h * 0.5)], outline=c, width=5)
    d.rectangle([w * 0.33, h * 0.5, w * 0.67, h * 0.85], outline=c, width=5)
    d.line([(w * 0.8, h * 0.85), (w * 0.8, h * 0.3)], fill=c, width=4)
    for k in range(6):
        y = h * (0.35 + k * 0.08)
        d.line([(w * 0.78, y), (w * 0.82, y)], fill=c, width=3)


def tower(d, w, h, c):
    d.rectangle([w * 0.4, h * 0.25, w * 0.6, h * 0.95], outline=c, width=6)
    d.polygon([(w * 0.4, h * 0.25), (w * 0.5, h * 0.05), (w * 0.6, h * 0.25)], outline=c, width=6)
    clockface(d, w, h, c, cx=w * 0.5, cy=h * 0.38, r=w * 0.06)


def garden(d, w, h, c):
    snow(d, w, h, c, n=120, seed=4)
    for k in range(2):
        d.line([(w * 0.2 + k * 30, h * 0.95), (w * 0.62 + k * 30, h * 0.45)], fill=c, width=4)


MOTIFS = {k: v for k, v in globals().items() if callable(v) and k in {
    'panes', 'boiler', 'garden', 'corridor', 'bed', 'desk', 'books', 'easel', 'suitcase', 'hearth',
    'rails', 'square', 'tower', 'tankard', 'church', 'office', 'cottages', 'hut', 'dam'}}


def fit_text(d, text, font_path, max_w, size):
    while size > 18:
        f = ImageFont.truetype(font_path, size)
        if d.textlength(text, font=f) <= max_w:
            return f
        size -= 2
    return ImageFont.truetype(font_path, size)


def location(path, title, book_title, motif, top, bottom, line):
    w, h = 1600, 900
    im = gradient(w, h, top, bottom)
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    c = (*hexrgb(line), 90)
    MOTIFS[motif](d, w, h, c)
    im = Image.alpha_composite(im.convert('RGBA'), layer).convert('RGB')
    im = vignette(im)
    d = ImageDraw.Draw(im)
    f = fit_text(d, title, SERIF, w * 0.8, 72)
    d.text((70, h - 150), title, font=f, fill=hexrgb('#f3efe6'))
    d.text((72, h - 70), book_title.upper(), font=ImageFont.truetype(SERIF_REG, 26), fill=(*hexrgb(line),))
    im.save(path, 'JPEG', quality=82, optimize=True)


def cover(path, title, subtitle, tagline, top, bottom, line, draw):
    w, h = 800, 1200
    im = gradient(w, h, top, bottom)
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw(d, w, h, (*hexrgb(line), 150))
    im = Image.alpha_composite(im.convert('RGBA'), layer).convert('RGB')
    im = vignette(im, 0.45)
    d = ImageDraw.Draw(im)
    f = fit_text(d, title, SERIF, w * 0.84, 96)
    tw = d.textlength(title, font=f)
    d.text(((w - tw) / 2, h * 0.72), title, font=f, fill=hexrgb('#f6f1e7'))
    sf = ImageFont.truetype(SERIF_REG, 30)
    sw = d.textlength(subtitle, font=sf)
    d.text(((w - sw) / 2, h * 0.72 + 120), subtitle, font=sf, fill=hexrgb(line))
    tf = ImageFont.truetype(SERIF_REG, 24)
    tw2 = d.textlength(tagline, font=tf)
    d.text(((w - tw2) / 2, h * 0.92), tagline, font=tf, fill=(200, 200, 200))
    im.save(path, 'JPEG', quality=85, optimize=True)


def uveghaz():
    out = os.path.join(ROOT, 'uveghaz', 'images')
    os.makedirs(out, exist_ok=True)
    def draw(d, w, h, c):
        panes(d, w, h, c)
        orchid(d, w, h, c, cx=w * 0.5, cy=h * 0.38, s=1.6)
        snow(d, w, h, (255, 255, 255, 110), n=220)
    cover(os.path.join(out, 'cover.jpg'), 'Az üvegház', 'Nyomozás · 1937, Svábhegy', 'Hat ember. Egy halott. Három nap.',
          '#0f1f1c', '#06100e', '#8fb996', draw)
    locs = [('uveghaz', 'Az üvegház', 'panes'), ('kazanhaz', 'A kazánház', 'boiler'), ('kert', 'A hátsó kert', 'garden'),
            ('folyoso', 'Az emeleti folyosó', 'corridor'), ('haloszoba', 'Ilona hálószobája', 'bed'),
            ('dolgozoszoba', 'Gáspár dolgozószobája', 'desk'), ('konyvtar', 'A könyvtár', 'books'),
            ('muterem', 'Lenke műterme', 'easel'), ('vendegszarny', 'A vendégszárny', 'suitcase'), ('konyha', 'A konyha', 'hearth')]
    for lid, title, motif in locs:
        location(os.path.join(out, f'{lid}.jpg'), title, 'Az üvegház', motif, '#1d2f2b', '#0a1412', '#8fb996')


def feketeviz():
    out = os.path.join(ROOT, 'feketeviz', 'images')
    os.makedirs(out, exist_ok=True)
    def draw(d, w, h, c):
        dam(d, w, h, c)
        clockface(d, w, h, c, cx=w * 0.5, cy=h * 0.3, r=w * 0.2)
    cover(os.path.join(out, 'cover.jpg'), 'Feketevíz', 'Időhurok · 1911. október 9.', 'Ugyanaz a nap. Újra és újra.',
          '#1a1d22', '#07080a', '#d9a441', draw)
    locs = [('allomas', 'Állomás és távírda', 'rails'), ('ter', 'Főtér', 'square'), ('torony', 'Toronyóra és órásműhely', 'tower'),
            ('fogado', 'Hollós fogadó', 'tankard'), ('templom', 'Szent Borbála-templom', 'church'),
            ('igazgatosag', 'Bányaigazgatóság', 'office'), ('kolonia', 'Bányászkolónia', 'cottages'),
            ('gatorhaz', 'Gátőrház', 'hut'), ('gat', 'A gát koronája', 'dam')]
    for lid, title, motif in locs:
        location(os.path.join(out, f'{lid}.jpg'), title, 'Feketevíz', motif, '#262a31', '#0c0e11', '#d9a441')


uveghaz()
feketeviz()
