# „A tizenharmadik szoba” – képre kattintós szabadulószoba-mintakönyv kóddal rajzolt SVG-jelenetekkel.
# Futtatás: python3 tools/content/tizenharmadik.py adventures/tizenharmadik-szoba
# A jelenetek 1200×900-as SVG-k; a tárgyak külön sprite-ok, pontosan a kattintható területükön.
import hashlib, json, os, sys

OUT = sys.argv[1]
IMG = os.path.join(OUT, 'images')
os.makedirs(IMG, exist_ok=True)
W, H = 1200, 900


def t(hu, en=None):
    return {'hu': hu, **({'en': en} if en else {})}


def w(name, data):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write('\n')


def svg_file(name, width, height, body, bg=None):
    rect = f'<rect width="{width}" height="{height}" fill="{bg}"/>' if bg else ''
    with open(os.path.join(IMG, name), 'w', encoding='utf-8') as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" height="{height}">'
                f'{DEFS}{rect}{body}</svg>\n')
    return f'images/{name}'


DEFS = '''<defs>
<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b4026"/><stop offset="1" stop-color="#3f2414"/></linearGradient>
<linearGradient id="darkwood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2b19"/><stop offset="1" stop-color="#26150b"/></linearGradient>
<linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d27a"/><stop offset="1" stop-color="#9c7322"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3a24"/><stop offset="1" stop-color="#2d1b10"/></linearGradient>
<linearGradient id="stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b4a4f"/><stop offset="1" stop-color="#232226"/></linearGradient>
<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
<radialGradient id="vignette" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.65"/></radialGradient>
<pattern id="paper" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="#5b2e33"/><path d="M30 8 L36 22 L30 36 L24 22 Z" fill="#6d3a40"/><circle cx="0" cy="45" r="4" fill="#6d3a40"/><circle cx="60" cy="45" r="4" fill="#6d3a40"/></pattern>
<pattern id="paper2" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="#2f4a46"/><path d="M0 25 Q12 12 25 25 T50 25" stroke="#3c5c57" stroke-width="3" fill="none"/></pattern>
<pattern id="paper3" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#3a3354"/><circle cx="20" cy="20" r="3" fill="#4a4268"/></pattern>
<pattern id="bricks" width="80" height="40" patternUnits="userSpaceOnUse"><rect width="80" height="40" fill="#3a3436"/><path d="M0 0H80M0 20H80M40 0V20M0 20V40M80 20V40" stroke="#26221f" stroke-width="3"/></pattern>
<pattern id="planks" width="120" height="30" patternUnits="userSpaceOnUse"><rect width="120" height="30" fill="url(#floor)"/><path d="M0 29H120M60 0V30" stroke="#22140b" stroke-width="2"/></pattern>
</defs>'''


# ---------- Rajzelemek ----------
def room(wall='url(#paper)', floor_y=620):
    return (f'<rect width="{W}" height="{floor_y}" fill="{wall}"/>'
            f'<rect y="{floor_y - 18}" width="{W}" height="18" fill="#2a170c"/>'
            f'<rect y="{floor_y}" width="{W}" height="{H - floor_y}" fill="url(#planks)"/>')


def finish():
    return f'<rect width="{W}" height="{H}" fill="url(#vignette)"/>'


def door(x, y, w_, h_, color='url(#wood)', open_=False, arch=False):
    top = f'<path d="M{x} {y + 40} Q{x + w_ / 2} {y - 30} {x + w_} {y + 40}" fill="{color}" stroke="#1b0e06" stroke-width="4"/>' if arch else ''
    if open_:
        return (top + f'<rect x="{x}" y="{y}" width="{w_}" height="{h_}" fill="#0b0705" stroke="#1b0e06" stroke-width="6"/>'
                f'<polygon points="{x},{y} {x + w_ * 0.22},{y + 30} {x + w_ * 0.22},{y + h_ - 10} {x},{y + h_}" fill="{color}" stroke="#1b0e06" stroke-width="4"/>')
    panels = ''.join(
        f'<rect x="{x + 18}" y="{y + 20 + k * (h_ - 40) / 2}" width="{w_ - 36}" height="{(h_ - 60) / 2}" rx="6" fill="none" stroke="#2a170c" stroke-width="5"/>'
        for k in range(2))
    return (top + f'<rect x="{x}" y="{y}" width="{w_}" height="{h_}" rx="4" fill="{color}" stroke="#1b0e06" stroke-width="6"/>'
            + panels + f'<circle cx="{x + w_ - 26}" cy="{y + h_ * 0.55}" r="9" fill="url(#brass)"/>')


def frame(x, y, w_, h_, inner):
    return (f'<rect x="{x}" y="{y}" width="{w_}" height="{h_}" fill="url(#brass)" stroke="#5a3d10" stroke-width="4"/>'
            f'<rect x="{x + 14}" y="{y + 14}" width="{w_ - 28}" height="{h_ - 28}" fill="#1d2b2a"/>' + inner)


def candle(x, y):
    return (f'<circle cx="{x}" cy="{y - 18}" r="60" fill="url(#glow)"/>'
            f'<rect x="{x - 7}" y="{y}" width="14" height="40" fill="#efe5cf"/>'
            f'<path d="M{x} {y - 22} Q{x + 9} {y - 8} {x} {y} Q{x - 9} {y - 8} {x} {y - 22} Z" fill="#ffcf5a"/>')


def window(x, y, w_, h_):
    return (f'<rect x="{x}" y="{y}" width="{w_}" height="{h_}" fill="#101a2e" stroke="#2a170c" stroke-width="10"/>'
            f'<path d="M{x + w_ / 2} {y}V{y + h_}M{x} {y + h_ / 2}H{x + w_}" stroke="#2a170c" stroke-width="8"/>'
            f'<circle cx="{x + w_ * 0.7}" cy="{y + h_ * 0.28}" r="16" fill="#e9e6cf" opacity="0.8"/>')


def label_plate(x, y, text):
    return (f'<rect x="{x - 70}" y="{y}" width="140" height="34" rx="6" fill="url(#brass)" stroke="#5a3d10" stroke-width="3"/>'
            f'<text x="{x}" y="{y + 24}" font-family="Georgia, serif" font-size="20" text-anchor="middle" fill="#3a2508">{text}</text>')


def sprite(name, wpx, hpx, body):
    return svg_file(name, wpx, hpx, body)


def pct(x, y, w_, h_):
    return {'type': 'rect', 'x': round(x / W * 100, 2), 'y': round(y / H * 100, 2), 'w': round(w_ / W * 100, 2), 'h': round(h_ / H * 100, 2)}


# ---------- Tárgy-sprite-ok ----------
def sp_rug(state):
    if state == 'lapos':
        return sprite('rug_flat.svg', 440, 170,
                      '<ellipse cx="220" cy="85" rx="215" ry="80" fill="#7a1f2b" stroke="#3a0d14" stroke-width="6"/>'
                      '<ellipse cx="220" cy="85" rx="160" ry="55" fill="none" stroke="#d9a441" stroke-width="5"/>'
                      '<ellipse cx="220" cy="85" rx="70" ry="24" fill="#a3343f"/>')
    return sprite('rug_folded.svg', 440, 170,
                  '<path d="M10 85 Q20 10 220 8 Q300 10 300 60 L300 160 Q200 168 40 150 Z" fill="#7a1f2b" stroke="#3a0d14" stroke-width="6"/>'
                  '<path d="M300 60 Q330 80 300 160" fill="#5a1520" stroke="#3a0d14" stroke-width="4"/>'
                  '<path d="M60 60 Q200 30 280 60" stroke="#d9a441" stroke-width="5" fill="none"/>')


def sp_key(name, color='url(#brass)'):
    return sprite(name, 80, 50,
                  f'<circle cx="16" cy="25" r="13" fill="none" stroke="{color}" stroke-width="7"/>'
                  f'<rect x="28" y="21" width="46" height="8" fill="{color}"/><rect x="58" y="29" width="7" height="12" fill="{color}"/><rect x="68" y="29" width="6" height="9" fill="{color}"/>')


def sp_big_door(state):
    if state == 'nyitva':
        return sprite('frontdoor_open.svg', 180, 360,
                      '<rect width="180" height="360" fill="#0a1022"/><circle cx="120" cy="80" r="18" fill="#efeccf"/>'
                      '<polygon points="0,0 40,30 40,350 0,360" fill="url(#darkwood)" stroke="#120904" stroke-width="5"/>')
    return sprite('frontdoor.svg', 180, 360,
                  '<rect x="3" y="3" width="174" height="354" rx="6" fill="url(#darkwood)" stroke="#120904" stroke-width="6"/>'
                  '<rect x="22" y="24" width="136" height="140" rx="8" fill="none" stroke="#120904" stroke-width="6"/>'
                  '<rect x="22" y="190" width="136" height="140" rx="8" fill="none" stroke="#120904" stroke-width="6"/>'
                  '<rect x="120" y="170" width="40" height="56" rx="6" fill="url(#brass)"/><rect x="134" y="190" width="12" height="22" fill="#2a1b05"/>')


def sp_clock():
    return sprite('clock.svg', 110, 400,
                  '<rect x="10" y="60" width="90" height="330" fill="url(#darkwood)" stroke="#120904" stroke-width="5"/>'
                  '<path d="M5 64 Q55 -10 105 64 Z" fill="url(#darkwood)" stroke="#120904" stroke-width="5"/>'
                  '<circle cx="55" cy="105" r="36" fill="#efe5cf" stroke="url(#brass)" stroke-width="6"/>'
                  '<line x1="55" y1="105" x2="55" y2="78" stroke="#111" stroke-width="4"/><line x1="55" y1="105" x2="40" y2="113" stroke="#111" stroke-width="5"/>'
                  '<rect x="30" y="170" width="50" height="190" rx="8" fill="#1a0e06"/>'
                  '<line x1="55" y1="175" x2="55" y2="320" stroke="url(#brass)" stroke-width="4"/><circle cx="55" cy="330" r="16" fill="url(#brass)"/>')


def sp_desk_drawer(state):
    body = ('<rect width="260" height="120" fill="url(#wood)" stroke="#1b0e06" stroke-width="5"/>'
            '<rect x="70" y="20" width="120" height="44" rx="4" fill="url(#darkwood)" stroke="#1b0e06" stroke-width="4"/>')
    if state == 'zarva':
        body += '<circle cx="130" cy="42" r="9" fill="url(#brass)"/><rect x="127" y="40" width="6" height="12" fill="#2a1b05"/>'
    else:
        body += ('<rect x="58" y="56" width="144" height="56" fill="url(#darkwood)" stroke="#1b0e06" stroke-width="4"/>'
                 '<rect x="80" y="62" width="70" height="40" fill="#efe5cf" transform="rotate(-6 115 82)"/>' if state == 'nyitva' else
                 '<rect x="58" y="56" width="144" height="56" fill="url(#darkwood)" stroke="#1b0e06" stroke-width="4"/>')
    return sprite(f'drawer_{state}.svg', 260, 120, body)


def sp_painting(state):
    inner = ('<path d="M30 180 L110 70 L170 150 L210 110 L270 180 Z" fill="#3e5b46"/><circle cx="220" cy="60" r="20" fill="#d9c57a"/>'
             '<text x="150" y="215" font-family="Georgia" font-size="18" text-anchor="middle" fill="#d9c57a">XIII</text>')
    if state == 'alap':
        return sprite('painting.svg', 300, 240, f'<rect width="300" height="240" fill="url(#brass)"/><rect x="16" y="16" width="268" height="208" fill="#20302b"/>{inner}')
    return sprite('painting_moved.svg', 300, 240,
                  '<rect x="40" y="40" width="160" height="160" rx="10" fill="#555b61" stroke="#2a2d31" stroke-width="8"/>'
                  '<circle cx="120" cy="120" r="34" fill="#8b9298" stroke="#2a2d31" stroke-width="6"/>'
                  '<g transform="rotate(14 250 120)"><rect x="180" y="10" width="300" height="240" fill="url(#brass)"/><rect x="196" y="26" width="268" height="208" fill="#20302b"/></g>')


def sp_safe(state):
    if state == 'nyitva':
        return sprite('safe_open.svg', 160, 160,
                      '<rect x="0" y="0" width="160" height="160" rx="10" fill="#2a2d31"/><rect x="14" y="14" width="132" height="132" fill="#0d0e10"/>'
                      '<polygon points="0,0 34,14 34,146 0,160" fill="#555b61"/>')
    return sprite('safe.svg', 160, 160,
                  '<rect x="0" y="0" width="160" height="160" rx="10" fill="#555b61" stroke="#2a2d31" stroke-width="8"/>'
                  '<circle cx="80" cy="80" r="34" fill="#8b9298" stroke="#2a2d31" stroke-width="6"/>'
                  + ''.join(f'<line x1="80" y1="80" x2="{80 + 24 * __import__("math").cos(k * 0.6)}" y2="{80 + 24 * __import__("math").sin(k * 0.6)}" stroke="#2a2d31" stroke-width="3"/>' for k in range(11)))


def sp_book_shelf(state):
    books = ''
    colors = ['#7a1f2b', '#2f4a46', '#6b4026', '#3a3354', '#a0522d', '#2d3e5b']
    x = 14
    k = 0
    while x < 330:
        bw = 22 + (k * 7) % 14
        c = colors[k % len(colors)]
        books += f'<rect x="{x}" y="{24 + (k * 5) % 12}" width="{bw}" height="{86 - (k * 5) % 12}" fill="{c}" stroke="#1b0e06" stroke-width="2"/>'
        x += bw + 3
        k += 1
    red = '<rect x="150" y="18" width="30" height="94" fill="#c0262f" stroke="#1b0e06" stroke-width="3"/><text x="165" y="70" font-size="16" text-anchor="middle" fill="#f3d27a" font-family="Georgia">XIII</text>'
    if state == 'kihuzva':
        red = '<rect x="150" y="30" width="30" height="94" fill="#c0262f" stroke="#1b0e06" stroke-width="3" transform="rotate(-14 165 112)"/>'
    return sprite(f'shelf_{state}.svg', 350, 120, f'<rect width="350" height="120" fill="url(#darkwood)"/>{books}{red}<rect y="110" width="350" height="10" fill="#26150b"/>')


def sp_globe(state):
    base = ('<rect x="40" y="150" width="80" height="16" rx="6" fill="url(#darkwood)"/><rect x="74" y="110" width="12" height="44" fill="url(#brass)"/>'
            '<path d="M20 70 A60 60 0 0 1 140 70" stroke="url(#brass)" stroke-width="6" fill="none"/>')
    if state == 'zarva':
        return sprite('globe.svg', 160, 170, base + '<circle cx="80" cy="70" r="56" fill="#2f6b8a" stroke="#1b3a4a" stroke-width="4"/>'
                      '<path d="M50 40 Q70 30 85 50 T120 70 Q100 100 70 90 Z" fill="#c9b37a"/><line x1="24" y1="70" x2="136" y2="70" stroke="#1b3a4a" stroke-width="3"/>')
    return sprite('globe_open.svg', 160, 170, base + '<path d="M24 70 A56 56 0 0 0 136 70 Z" fill="#2f6b8a" stroke="#1b3a4a" stroke-width="4"/>'
                  '<path d="M24 66 A56 56 0 0 1 136 30 L130 10 A56 56 0 0 0 20 50 Z" fill="#2f6b8a" stroke="#1b3a4a" stroke-width="4"/>'
                  '<ellipse cx="80" cy="70" rx="50" ry="10" fill="#0d1a22"/>')


def sp_battery():
    return sprite('battery.svg', 60, 40, '<rect x="2" y="6" width="50" height="28" rx="5" fill="#2d6a3e" stroke="#123" stroke-width="3"/><rect x="52" y="14" width="6" height="12" fill="#bbb"/><text x="26" y="26" font-size="14" text-anchor="middle" fill="#fff" font-family="Arial">+</text>')


def sp_fireplace():
    return sprite('fireplace.svg', 320, 300,
                  '<rect width="320" height="300" fill="#6b625a" stroke="#2f2a26" stroke-width="6"/><rect x="0" y="0" width="320" height="40" fill="#8a8077"/>'
                  '<path d="M60 300 V140 Q160 70 260 140 V300 Z" fill="#120d0a"/>'
                  '<path d="M110 300 Q130 230 160 260 Q190 210 210 300 Z" fill="#3a3330"/><circle cx="150" cy="285" r="6" fill="#d9612b"/>'
                  '<rect x="120" y="268" width="50" height="26" fill="#efe5cf" transform="rotate(8 145 280)"/>')


def sp_nightstand(state):
    body = '<rect width="160" height="150" fill="url(#wood)" stroke="#1b0e06" stroke-width="5"/><rect x="14" y="20" width="132" height="50" fill="url(#darkwood)" stroke="#1b0e06" stroke-width="3"/>'
    if state == 'zarva':
        body += '<circle cx="80" cy="45" r="7" fill="url(#brass)"/>'
    else:
        body += '<rect x="6" y="60" width="148" height="40" fill="url(#darkwood)" stroke="#1b0e06" stroke-width="3"/>'
    body += '<rect x="20" y="88" width="120" height="50" fill="url(#darkwood)" stroke="#1b0e06" stroke-width="3"/>'
    return sprite(f'nightstand_{state}.svg', 160, 150, body)


def sp_flashlight():
    return sprite('flashlight.svg', 90, 40, '<rect x="2" y="12" width="56" height="18" rx="4" fill="#3a3a3a" stroke="#111" stroke-width="3"/><path d="M58 8 L86 2 L86 38 L58 34 Z" fill="#777" stroke="#111" stroke-width="3"/>')


def sp_calendar():
    return sprite('calendar.svg', 120, 150,
                  '<rect width="120" height="150" fill="#efe5cf" stroke="#3a2a1a" stroke-width="4"/><rect width="120" height="34" fill="#7a1f2b"/>'
                  '<text x="60" y="24" font-family="Georgia" font-size="17" text-anchor="middle" fill="#fff">NOVEMBER</text>'
                  + ''.join(f'<rect x="{10 + (k % 5) * 21}" y="{44 + (k // 5) * 20}" width="17" height="15" fill="none" stroke="#999" stroke-width="1"/>' for k in range(25))
                  + '<circle cx="60" cy="72" r="14" fill="none" stroke="#c0262f" stroke-width="4"/><text x="60" y="78" font-size="14" text-anchor="middle" fill="#111" font-family="Georgia">13</text>')


def sp_mirror():
    return sprite('mirror.svg', 170, 240,
                  '<ellipse cx="85" cy="120" rx="80" ry="115" fill="url(#brass)"/><ellipse cx="85" cy="120" rx="66" ry="100" fill="#9fb7c0"/>'
                  '<path d="M40 60 L70 40" stroke="#fff" stroke-width="6" opacity="0.6"/>'
                  '<text x="85" y="130" font-family="Georgia" font-size="22" text-anchor="middle" fill="#7a1f2b" transform="scale(-1 1) translate(-170 0)">NAP · HÓ</text>')


def sp_chest(state):
    if state == 'nyitva':
        return sprite('chest_open.svg', 220, 160,
                      '<rect x="10" y="70" width="200" height="86" fill="url(#wood)" stroke="#1b0e06" stroke-width="5"/>'
                      '<path d="M10 70 L30 10 L230 10 L210 70 Z" fill="url(#darkwood)" stroke="#1b0e06" stroke-width="5"/><rect x="20" y="76" width="180" height="20" fill="#0d0705"/>')
    syms = ''.join(f'<text x="{60 + k * 34}" y="128" font-size="22" text-anchor="middle" fill="#f3d27a">{c}</text>' for k, c in enumerate(['☾', '★', '☀', '♛']))
    return sprite('chest.svg', 220, 160,
                  '<rect x="10" y="60" width="200" height="96" fill="url(#wood)" stroke="#1b0e06" stroke-width="5"/>'
                  '<path d="M10 60 Q110 0 210 60 Z" fill="url(#darkwood)" stroke="#1b0e06" stroke-width="5"/>'
                  '<rect x="30" y="100" width="160" height="40" rx="6" fill="#2a1b05" stroke="url(#brass)" stroke-width="4"/>' + syms)


def sp_altar():
    return sprite('altar.svg', 360, 260,
                  '<rect x="30" y="120" width="300" height="140" fill="#3a3436" stroke="#1d1a1b" stroke-width="6"/><rect x="10" y="100" width="340" height="30" fill="#4b4a4f"/>'
                  + candle(60, 60) + candle(300, 60)
                  + ''.join(f'<text x="{110 + k * 48}" y="210" font-size="40" text-anchor="middle" fill="#d9c57a">{c}</text>' for k, c in enumerate(['☾', '★', '☀', '♛'])))


def sp_barrels():
    return sprite('barrels.svg', 300, 220,
                  ''.join(f'<ellipse cx="{70 + k * 110}" cy="110" rx="60" ry="100" fill="url(#wood)" stroke="#1b0e06" stroke-width="5"/>'
                          f'<path d="M{10 + k * 110} 70 H{130 + k * 110} M{10 + k * 110} 150 H{130 + k * 110}" stroke="#26150b" stroke-width="8"/>' for k in range(2)))


def sp_letter():
    return sprite('letter.svg', 90, 60, '<rect x="4" y="4" width="82" height="52" fill="#efe5cf" stroke="#7a6a4a" stroke-width="3" transform="rotate(-8 45 30)"/><path d="M14 20 H70 M14 30 H66 M14 40 H50" stroke="#7a6a4a" stroke-width="3" transform="rotate(-8 45 30)"/>')


# ---------- Jelenetek (háttér) és helyszínek ----------
DARK = '<rect width="1200" height="900" fill="#000" opacity="0.93"/>'

scenes = {}

# Előcsarnok
scenes['eloscarnok'] = svg_file('eloscarnok.svg', W, H, room('url(#paper)') +
    # lépcső bal oldalt
    '<polygon points="40,620 360,620 360,560 300,560 300,500 240,500 240,440 180,440 180,380 120,380 120,320 40,320" fill="url(#wood)" stroke="#1b0e06" stroke-width="5"/>'
    '<line x1="40" y1="300" x2="360" y2="600" stroke="#2a170c" stroke-width="10"/>'
    + door(1030, 300, 140, 300) + label_plate(1100, 250, 'Dolgozó')
    + door(400, 340, 110, 260, arch=True) + label_plate(455, 280, 'Könyvtár')
    + door(200, 520, 90, 100, color='url(#darkwood)') + label_plate(245, 640, 'Pince')
    + window(770, 50, 130, 170) + candle(555, 420) + finish())
# Könyvtár
scenes['konyvtar'] = svg_file('konyvtar.svg', W, H, room('url(#paper2)') +
    ''.join(f'<rect x="{x}" y="60" width="360" height="530" fill="url(#darkwood)" stroke="#120904" stroke-width="6"/>'
            + ''.join(f'<rect x="{x}" y="{170 + k * 120}" width="360" height="10" fill="#26150b"/>' for k in range(4)) for x in (40,))
    + door(980, 330, 120, 270, arch=True) + label_plate(1040, 270, 'Előcsarnok')
    + '<rect x="420" y="560" width="300" height="20" fill="#2a170c"/>' + candle(760, 250) + finish())
# Dolgozószoba
scenes['dolgozoszoba'] = svg_file('dolgozoszoba.svg', W, H, room('url(#paper3)') +
    '<rect x="380" y="430" width="440" height="40" fill="url(#wood)" stroke="#1b0e06" stroke-width="5"/>'
    '<rect x="400" y="470" width="40" height="160" fill="url(#darkwood)"/><rect x="760" y="470" width="40" height="160" fill="url(#darkwood)"/>'
    + candle(450, 390) + '<rect x="680" y="400" width="90" height="30" fill="#efe5cf" transform="rotate(-6 725 415)"/>'
    + door(40, 320, 130, 280) + label_plate(105, 270, 'Előcsarnok') + window(920, 120, 180, 220) + finish())
# Hálószoba
scenes['haloszoba'] = svg_file('haloszoba.svg', W, H, room('url(#paper)') +
    '<rect x="380" y="380" width="460" height="180" rx="16" fill="#e8dfc9" stroke="#5a4a32" stroke-width="5"/>'
    '<rect x="360" y="300" width="40" height="300" fill="url(#darkwood)"/><rect x="820" y="340" width="40" height="260" fill="url(#darkwood)"/>'
    '<rect x="420" y="400" width="110" height="60" rx="18" fill="#fff"/><rect x="380" y="470" width="460" height="100" fill="#7a1f2b"/>'
    + '<polygon points="40,620 40,250 120,250 120,620" fill="#1d1410"/>' + label_plate(80, 200, 'Lépcső')
    + window(960, 100, 170, 220) + finish())
# Pince
pince_body = ('<rect width="1200" height="900" fill="url(#bricks)"/><rect y="640" width="1200" height="260" fill="url(#stone)"/>'
              '<path d="M0 0 Q600 120 1200 0" fill="#1d1a1b"/>' + '<polygon points="1040,640 1040,260 1160,220 1160,640" fill="#2a2526"/>' + label_plate(1100, 170, 'Fel') + finish())
scenes['pince'] = svg_file('pince.svg', W, H, pince_body)
scenes['pince_sotet'] = svg_file('pince_sotet.svg', W, H, pince_body + DARK + '<text x="600" y="450" font-family="Georgia" font-size="40" text-anchor="middle" fill="#555">Vaksötét.</text>')
# A tizenharmadik szoba
scenes['titkos'] = svg_file('titkos.svg', W, H,
    '<rect width="1200" height="900" fill="#141019"/><rect y="640" width="1200" height="260" fill="url(#stone)"/>'
    '<path d="M300 640 V200 Q600 40 900 200 V640" fill="#1f1826" stroke="#2f2538" stroke-width="10"/>'
    + ''.join(f'<text x="{600 + 330 * __import__("math").cos(a)}" y="{360 + 230 * __import__("math").sin(a)}" font-size="34" text-anchor="middle" fill="#4a3d5e" font-family="Georgia">{n}</text>'
              for n, a in zip(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'], [3.14 + k * 3.14 / 12 for k in range(13)]))
    + '<polygon points="40,640 40,300 150,280 150,640" fill="#2a1f33"/>' + label_plate(95, 230, 'Könyvtár') + finish())

R = pct
# Tárgy-sprite-ok kiírása
SP = {
    'rug': {'lapos': sp_rug('lapos'), 'felhajtva': sp_rug('felhajtva')},
    'rezkulcs': sp_key('key_brass.svg'),
    'nagykulcs': sp_key('key_big.svg', '#c9c9c9'),
    'ajto': {'zarva': sp_big_door('zarva'), 'nyitva': sp_big_door('nyitva')},
    'ora': sp_clock(),
    'fiok': {s: sp_desk_drawer(s) for s in ('zarva', 'nyitva', 'ures')},
    'festmeny': {'alap': sp_painting('alap'), 'eltolva': sp_painting('eltolva')},
    'szef': {'zarva': sp_safe('zarva'), 'nyitva': sp_safe('nyitva')},
    'polc': {'alap': sp_book_shelf('alap'), 'kihuzva': sp_book_shelf('kihuzva')},
    'foldgomb': {'zarva': sp_globe('zarva'), 'nyitva': sp_globe('nyitva')},
    'elem': sp_battery(),
    'kandallo': sp_fireplace(),
    'ejjeli': {'zarva': sp_nightstand('zarva'), 'nyitva': sp_nightstand('nyitva')},
    'lampa': sp_flashlight(),
    'naptar': sp_calendar(),
    'tukor': sp_mirror(),
    'lada': {'zarva': sp_chest('zarva'), 'nyitva': sp_chest('nyitva')},
    'oltar': sp_altar(),
    'hordok': sp_barrels(),
    'level': sp_letter(),
}

# ---------- Könyvadatok ----------
def before(x): return {'type': 'clockBefore', 'time': x}
def flag(f): return {'type': 'flag', 'flag': f}
def item(i): return {'type': 'hasItem', 'itemId': i}
def state(o, s): return {'type': 'objectState', 'object': o, 'state': s}
def not_(c): return {'type': 'not', 'condition': c}
def all_(*c): return {'type': 'all', 'conditions': list(c)}

START = 22 * 60
MIDNIGHT = 24 * 60
w('manifest.json', {
    'version': 1, 'id': 'tizenharmadik-szoba',
    'title': t('A tizenharmadik szoba', 'The Thirteenth Room'),
    'description': t(
        'Egy elhagyatott kastély előcsarnokában ébredsz, este tízkor. A bejárati ajtó zárva, a falióra üt. Éjfélig ki kell jutnod – mielőtt a tizenharmadik szoba bezárul mögötted. Szabadulószoba: kattints a képen a tárgyakra, vedd kézbe, amit találsz, és használd ott, ahol kell.',
        'You wake in the hall of an abandoned manor at ten at night. The front door is locked, the clock strikes. You must get out by midnight – before the thirteenth room closes behind you. An escape room: tap things in the picture, take what you find, and use it where it fits.'),
    'genre': t('Szabadulószoba', 'Escape room'),
    'difficulty': 'normal', 'minutes': 45, 'defaultLocale': 'hu', 'cover': 'images/cover.svg',
    'statLabels': {'reflex': t('Reflex'), 'technika': t('Ügyesség'), 'kitartas': t('Kitartás'), 'szerencse': t('Szerencse')},
    'theme': {'background': '#1a1210', 'surface': '#26190f', 'accent': '#d9a441', 'text': '#f5ead8', 'font': 'system'},
    'characterMode': 'preset',
    'clock': {'start': START, 'display': 'hhmm', 'deadlines': [
        {'id': 'tizenegy', 'at': 23 * 60, 'effects': [], 'text': t('A falióra tizenegyet üt. Még egy óra.'), 'once': True},
        {'id': 'fel', 'at': 23 * 60 + 30, 'effects': [], 'text': t('Fél tizenkettő. Valahol a házban egy ajtó lassan becsukódik.'), 'once': True},
        {'id': 'ejfel', 'at': MIDNIGHT, 'effects': [], 'exit': {'type': 'goToChapter', 'chapterId': 'vege', 'entry': 'ejfel'}, 'once': True},
    ]},
})
w('heroes.json', [{'id': 'vendeg', 'name': 'A vendég', 'role': 'Meghívott vendég',
                   'description': 'Levelet kaptál: „Jöjjön el a tizenharmadikán. A ház várja.” Nem emlékszel, hogyan kerültél ide.',
                   'stats': {'kitartas': 6, 'reflex': 6, 'technika': 6, 'szerencse': 6, 'eletero': 6},
                   'card': {'id': 'nyugalom', 'name': 'Hidegvér', 'description': 'Egy próba újradobható.', 'options': [{'type': 'reroll', 'stats': ['technika']}]}}])
w('items.json', [
    {'id': 'rezkulcs', 'name': 'Rézkulcs', 'description': 'Kis, kopott rézkulcs. Fiókba illik.'},
    {'id': 'level', 'name': 'Levél', 'description': '„A vörös könyv a harmadik polcon nyitja a tizenharmadikat.”'},
    {'id': 'elem', 'name': 'Elem', 'description': 'Egy zseblámpaelem.'},
    {'id': 'zseblampa', 'name': 'Zseblámpa (üres)', 'description': 'Nincs benne elem.'},
    {'id': 'zseblampa_ego', 'name': 'Zseblámpa', 'description': 'Erős fénnyel világít.'},
    {'id': 'pincekulcs', 'name': 'Pincekulcs', 'description': 'Nehéz vaskulcs.'},
    {'id': 'nagykulcs', 'name': 'Kapukulcs', 'description': 'A bejárati ajtó hatalmas kulcsa.'},
])
w('chapters.json', {'start': 'bevezeto', 'deathEndingId': 'ejfel', 'chapters': [
    {'id': 'bevezeto', 'engine': 'story', 'file': 'bevezeto.json', 'title': t('Ébredés', 'Waking')},
    {'id': 'kastely', 'engine': 'exploration', 'file': 'kastely.json', 'title': t('A kastély', 'The manor')},
    {'id': 'vege', 'engine': 'story', 'file': 'vege.json', 'title': t('Éjfél', 'Midnight')},
], 'flags': [{'id': 'titkos_nyitva'}]})

EJFEL = {'kind': 'ending', 'id': 'ejfel', 'title': 'Éjfél',
         'text': 'A falióra tizenkettőt üt. A könyvtár falában a titkos ajtó csendesen bezárul, és a ház sóhajt egyet, mintha végre teljes lenne. A tizenharmadik szoba megtalálta a lakóját.',
         'endingType': 'death'}
w('bevezeto.json', {'startNodeId': 'ebredes', 'deathEndingId': 'ejfel', 'nodes': [
    {'kind': 'scene', 'id': 'ebredes', 'title': 'Este tíz óra',
     'text': 'Hideg kövön ébredsz. Egy kastély előcsarnoka: gyertyafény, vörös tapéta, a sarokban álló falióra éppen tízet üt. A zsebedben egy levél: „Jöjjön el a tizenharmadikán. A ház várja.” A bejárati ajtó zárva. A falióra alatt valaki krétával a padlóra írta: ÉJFÉLIG.',
     'choices': [{'id': 'felall', 'text': 'Felállsz, és körülnézel', 'target': 'chapter:kastely#eloscarnok'}]},
    EJFEL]})
w('vege.json', {'startNodeId': 'szabad', 'deathEndingId': 'ejfel', 'nodes': [
    {'kind': 'ending', 'id': 'szabad', 'title': 'Szabadon',
     'text': 'A kapukulcs nehezen fordul, aztán a hatalmas ajtó kitárul. Hideg novemberi levegő, csillagok, a kavicsos út a kapu felé. Mögötted a falióra még nem ütött éjfélt. Amikor visszanézel, a könyvtár ablakában mintha gyertya gyulladna. Nem vársz meg, mi lesz.',
     'endingType': 'victory'},
    EJFEL]})

COST = lambda m: {'minutes': m}


def ex(id_, label, to, area, minutes=2, **kw):
    return {'id': id_, 'label': label, 'to': to, 'area': area, 'cost': COST(minutes), **kw}


def hs(id_, obj, area, sprites, visible=None):
    h = {'id': id_, 'object': obj, 'area': area, 'sprites': sprites if isinstance(sprites, dict) else {'default': sprites}}
    if visible: h['visible'] = visible
    return h


lamp_on = item('zseblampa_ego')
locations = [
    {'id': 'eloscarnok', 'title': t('Előcsarnok', 'Hall'), 'image': scenes['eloscarnok'], 'map': {'x': 50, 'y': 60},
     'exits': [ex('e_konyv', t('Könyvtár', 'Library'), 'konyvtar', R(400, 340, 110, 260)),
               ex('e_dolg', t('Dolgozó', 'Study'), 'dolgozoszoba', R(1030, 300, 140, 300)),
               ex('e_fel', t('Fel a lépcsőn', 'Upstairs'), 'haloszoba', R(120, 330, 160, 120), 3),
               ex('e_pince', t('Le a pincébe', 'Down to the cellar'), 'pince', R(200, 520, 90, 100), 3,
                  enabled=item('pincekulcs'), lockedText=t('A pinceajtó zárva. Kulcs kell hozzá.'))],
     'hotspots': [hs('h_ajto', 'bejarati_ajto', R(750, 260, 160, 340), SP['ajto']),
                  hs('h_ora', 'falio', R(610, 220, 110, 400), SP['ora']),
                  hs('h_szonyeg', 'szonyeg', R(380, 660, 440, 170), SP['rug']),
                  hs('h_rezkulcs', 'rezkulcs_obj', R(560, 690, 80, 50), SP['rezkulcs'],
                     all_(state('szonyeg', 'felhajtva'), state('rezkulcs_obj', 'ott')))]},
    {'id': 'konyvtar', 'title': t('Könyvtár', 'Library'), 'image': scenes['konyvtar'], 'map': {'x': 20, 'y': 40},
     'exits': [ex('k_elo', t('Előcsarnok', 'Hall'), 'eloscarnok', R(980, 330, 120, 270)),
               ex('k_titkos', t('A titkos ajtón át', 'Through the secret door'), 'titkos', R(40, 60, 360, 530), 3, visible=flag('titkos_nyitva'))],
     'hotspots': [hs('h_polc', 'polc', R(45, 320, 350, 120), SP['polc'], not_(flag('titkos_nyitva'))),
                  hs('h_kandallo', 'kandallo', R(620, 300, 320, 300), SP['kandallo']),
                  hs('h_foldgomb', 'foldgomb', R(450, 400, 160, 170), SP['foldgomb']),
                  hs('h_elem', 'elem_obj', R(500, 440, 60, 40), SP['elem'], all_(state('foldgomb', 'nyitva'), state('elem_obj', 'ott')))]},
    {'id': 'dolgozoszoba', 'title': t('Dolgozószoba', 'Study'), 'image': scenes['dolgozoszoba'], 'map': {'x': 80, 'y': 40},
     'exits': [ex('d_elo', t('Előcsarnok', 'Hall'), 'eloscarnok', R(40, 320, 130, 280))],
     'hotspots': [hs('h_fiok', 'fiok', R(470, 470, 260, 120), SP['fiok']),
                  hs('h_festmeny', 'festmeny', R(450, 90, 300, 240), SP['festmeny']),
                  hs('h_szef', 'szef', R(490, 130, 160, 160), SP['szef'], state('festmeny', 'eltolva')),
                  hs('h_pincekulcs', 'pincekulcs_obj', R(530, 190, 80, 50), SP['nagykulcs'], all_(state('szef', 'nyitva'), state('pincekulcs_obj', 'ott')))]},
    {'id': 'haloszoba', 'title': t('Hálószoba', 'Bedroom'), 'image': scenes['haloszoba'], 'map': {'x': 50, 'y': 15},
     'exits': [ex('h_le', t('Le a lépcsőn', 'Downstairs'), 'eloscarnok', R(40, 250, 80, 370), 3)],
     'hotspots': [hs('h_ejjeli', 'ejjeli', R(880, 450, 160, 150), SP['ejjeli']),
                  hs('h_lampa', 'lampa_obj', R(900, 500, 90, 40), SP['lampa'], all_(state('ejjeli', 'nyitva'), state('lampa_obj', 'ott'))),
                  hs('h_naptar', 'naptar', R(190, 150, 120, 150), SP['naptar']),
                  hs('h_tukor', 'tukor', R(680, 60, 170, 240), SP['tukor'])]},
    {'id': 'pince', 'title': t('Pince', 'Cellar'), 'image': scenes['pince'], 'map': {'x': 30, 'y': 85},
     'imageVariants': [{'when': not_(lamp_on), 'image': scenes['pince_sotet']}],
     'exits': [ex('p_fel', t('Fel az előcsarnokba', 'Up to the hall'), 'eloscarnok', R(1040, 260, 120, 380), 3)],
     'hotspots': [hs('h_lada', 'lada', R(480, 480, 220, 160), SP['lada'], lamp_on),
                  hs('h_hordok', 'hordok', R(100, 420, 300, 220), SP['hordok'], lamp_on),
                  hs('h_nagykulcs', 'nagykulcs_obj', R(560, 530, 80, 50), SP['nagykulcs'], all_(lamp_on, state('lada', 'nyitva'), state('nagykulcs_obj', 'ott')))]},
    {'id': 'titkos', 'title': t('A tizenharmadik szoba', 'The thirteenth room'), 'image': scenes['titkos'], 'map': {'x': 10, 'y': 15},
     'exits': [ex('t_konyv', t('Vissza a könyvtárba', 'Back to the library'), 'konyvtar', R(40, 290, 110, 350), 3)],
     'hotspots': [hs('h_oltar', 'oltar', R(420, 380, 360, 260), SP['oltar'])]},
]


def obj(id_, name, states, interactions, initial=None):
    return {'id': id_, 'name': name, 'initial': initial or states[0][0],
            'states': [{'id': s, 'text': tx} for s, tx in states], 'interactions': interactions}


def look(id_, text, minutes=2, **kw):
    return {'id': id_, 'verb': 'examine', 'text': text, 'cost': COST(minutes), **kw}


def taker(id_, name, itm, text, desc):
    return obj(id_, name, [('ott', desc), ('elvitt', t('Már nálad van.'))],
               [{'id': 'felvesz', 'verb': 'take', 'state': 'ott', 'setState': 'elvitt', 'cost': COST(1), 'text': text,
                 'effects': [{'type': 'addItem', 'itemId': itm}]}])


objects = [
    obj('bejarati_ajto', t('Bejárati ajtó', 'Front door'),
        [('zarva', t('Hatalmas tölgyajtó, a zárja akkora, mint a tenyered.')), ('nyitva', t('Az ajtó nyitva.'))],
        [look('nez', t('Rázod, de meg sem moccan. A kulcslyukba nagy, régi kulcs kell.'), state='zarva'),
         {'id': 'nyit', 'verb': 'use', 'item': 'nagykulcs', 'state': 'zarva', 'setState': 'nyitva', 'cost': COST(2),
          'text': t('A kapukulcs csikorogva fordul…'),
          'effects': [{'type': 'goToChapter', 'chapterId': 'vege', 'entry': 'szabad'}]}]),
    obj('falio', t('Álló falióra', 'Grandfather clock'),
        [('alap', t('Az óra hangosan ketyeg. Az ingája mögött a szekrény sötét.'))],
        [look('nez', t('A számlapon a tizenkettes helyén XIII áll. Az ingaszekrény belsejébe karcolva: „Ami a lábad alatt van, azt nem látod.”'))]),
    obj('szonyeg', t('Perzsaszőnyeg', 'Persian rug'),
        [('lapos', t('Vastag, vörös szőnyeg a kövön.')), ('felhajtva', t('A szőnyeg sarka felhajtva.'))],
        [{'id': 'felhajt', 'verb': 'push', 'state': 'lapos', 'setState': 'felhajtva', 'cost': COST(1),
          'text': t('Felhajtod a szőnyeg sarkát. Alatta, a kövön valami megcsillan.')},
         look('nez', t('Kopott, de szép darab. Az egyik sarka mintha fel lenne púposodva.'), state='lapos')]),
    taker('rezkulcs_obj', t('Rézkulcs', 'Brass key'), 'rezkulcs', t('Felveszed a kis rézkulcsot.'), t('Kis rézkulcs a kövön.')),
    obj('polc', t('Könyvespolc', 'Bookshelf'),
        [('alap', t('Bőrkötéses könyvek sora. A harmadik polcon egy feltűnően vörös könyv.')),
         ('kihuzva', t('A vörös könyv ki van billentve.'))],
        [look('nez', t('A vörös könyv gerincén aranybetűkkel: XIII. Meghúzod, de nem enged – mintha tudni kellene, miért.'), state='alap', when=not_(item('level'))),
         {'id': 'huz', 'verb': 'push', 'state': 'alap', 'setState': 'kihuzva', 'when': item('level'), 'cost': COST(2),
          'text': t('„A vörös könyv a harmadik polcon nyitja a tizenharmadikat.” Meghúzod a vörös könyvet. Kattanás – a polc egy része befelé fordul, mögötte sötét átjáró.'),
          'effects': [{'type': 'setFlag', 'flag': 'titkos_nyitva'}]}]),
    obj('kandallo', t('Kandalló', 'Fireplace'),
        [('alap', t('Kialvóban lévő parázs, a hamuban egy papírfecni.'))],
        [look('nez', t('A félig elégett fecnin ennyi olvasható: „…a széf kódja: előbb a NAP, aztán a HÓNAP…”'), 3)]),
    obj('foldgomb', t('Földgömb', 'Globe'),
        [('zarva', t('Régi földgömb sárgaréz állványon. Az egyenlítő mentén vékony rés fut körbe.')), ('nyitva', t('A földgömb felső fele felnyitva.'))],
        [{'id': 'nyit', 'verb': 'open', 'state': 'zarva', 'setState': 'nyitva', 'cost': COST(1),
          'text': t('A földgömb kettényílik: titkos rekesz – benne egy elem.')}]),
    taker('elem_obj', t('Elem', 'Battery'), 'elem', t('Kiveszed az elemet.'), t('Elem a földgömb rekeszében.')),
    obj('fiok', t('Íróasztal fiókja', 'Desk drawer'),
        [('zarva', t('Zárt fiók, apró kulcslyukkal.')), ('nyitva', t('Nyitott fiók, benne egy levél.')), ('ures', t('Üres fiók.'))],
        [look('nez', t('Zárva. A kulcslyuk kicsi – rézkulcs kellene.'), state='zarva'),
         {'id': 'nyit', 'verb': 'use', 'item': 'rezkulcs', 'state': 'zarva', 'setState': 'nyitva', 'cost': COST(1),
          'text': t('A rézkulcs pontosan illik. A fiókban egy levél.')},
         {'id': 'level', 'verb': 'take', 'state': 'nyitva', 'setState': 'ures', 'cost': COST(1),
          'text': t('A levélen egy kéz írása: „A vörös könyv a harmadik polcon nyitja a tizenharmadikat. Aki belép, az ott is marad – hacsak éjfél előtt ki nem nyitja a kaput.”'),
          'effects': [{'type': 'addItem', 'itemId': 'level'}]}]),
    obj('festmeny', t('Festmény', 'Painting'),
        [('alap', t('Tájkép aranykeretben, alján XIII felirat. Kicsit ferdén lóg.')), ('eltolva', t('A festmény félretolva; mögötte széf.'))],
        [{'id': 'tol', 'verb': 'push', 'state': 'alap', 'setState': 'eltolva', 'cost': COST(1),
          'text': t('Félretolod a festményt. Mögötte egy falba épített széf, számtárcsával.')}]),
    obj('szef', t('Széf', 'Safe'),
        [('zarva', t('Négyjegyű számtárcsás széf.')), ('nyitva', t('A széf nyitva.'))],
        [{'id': 'kod', 'verb': 'input', 'puzzle': 'szefkod', 'state': 'zarva'}]),
    taker('pincekulcs_obj', t('Vaskulcs', 'Iron key'), 'pincekulcs', t('Kiveszed a nehéz vaskulcsot. A fogóján: PINCE.'), t('Vaskulcs a széfben.')),
    obj('ejjeli', t('Éjjeliszekrény', 'Nightstand'),
        [('zarva', t('Kis éjjeliszekrény, csukott fiókkal.')), ('nyitva', t('A fiók kihúzva.'))],
        [{'id': 'nyit', 'verb': 'open', 'state': 'zarva', 'setState': 'nyitva', 'cost': COST(1),
          'text': t('Kihúzod a fiókot. Egy zseblámpa – üres, nincs benne elem.')}]),
    taker('lampa_obj', t('Zseblámpa', 'Flashlight'), 'zseblampa', t('Elteszed a zseblámpát. Elem nélkül nem világít.'), t('Zseblámpa a fiókban.')),
    obj('naptar', t('Falinaptár', 'Wall calendar'),
        [('alap', t('Régi naptár, novembernél kinyitva.'))],
        [look('nez', t('November. A 13-a pirossal bekarikázva. Alatta apró betűkkel: „a vendég napja”.'))]),
    obj('tukor', t('Tükör', 'Mirror'),
        [('alap', t('Ovális tükör. A párán mintha betűk látszanának.'))],
        [look('nez', t('A párába valaki tükörírással írt. Megfordítva: „NAP · HÓ”.'))]),
    obj('lada', t('Vasalt láda', 'Iron-bound chest'),
        [('zarva', t('Vasalt láda; a zárján négy szimbólumgomb: hold, csillag, nap, korona.')), ('nyitva', t('A láda nyitva.'))],
        [{'id': 'kod', 'verb': 'input', 'puzzle': 'ladakod', 'state': 'zarva'}]),
    obj('hordok', t('Borosordók', 'Wine barrels'),
        [('alap', t('Poros hordók, rajtuk évszám: 1913.'))],
        [look('nez', t('A hordókra krétával: „A sorrendet a tizenharmadik szoba tudja.”'))]),
    taker('nagykulcs_obj', t('Kapukulcs', 'Gate key'), 'nagykulcs', t('Felveszed a hatalmas kapukulcsot.'), t('Kapukulcs a ládában.')),
    obj('oltar', t('Kőoltár', 'Stone altar'),
        [('alap', t('Kőoltár két gyertyával; az előlapján négy szimbólum.'))],
        [look('nez', t('Balról jobbra: ☾ hold, ★ csillag, ☀ nap, ♛ korona. A kőbe vésve: „Éjből a fényig, a fénytől a trónig.”'), 3)]),
]

SALT1, SALT2 = 'a1b2c3d4e5f60718293a4b5c6d7e8f90', '0f1e2d3c4b5a69788796a5b4c3d2e1f0'
puzzles = [
    {'id': 'szefkod', 'kind': 'digits', 'length': 4, 'title': t('Számtárcsa', 'Dial'),
     'prompt': t('Négyjegyű kód. Forgasd a tárcsákat.', 'A four-digit code. Turn the dials.'),
     'salt': SALT1, 'hashes': [hashlib.sha256(f'{SALT1}:1311'.encode()).hexdigest()],
     'hints': [t('A kandallóban egy fecni, a hálószobában egy naptár.'), t('Nap: 13, hónap: 11.')],
     'hintCost': COST(10),
     'onSolve': {'text': t('Kattanás. A széf ajtaja kitárul – benne egy vaskulcs.'), 'setState': 'nyitva'},
     'onFail': {'text': t('A tárcsa visszapörög. Nem ez az.')}},
    {'id': 'ladakod', 'kind': 'sequence', 'length': 4, 'title': t('Szimbólumzár', 'Symbol lock'),
     'prompt': t('Nyomd meg a szimbólumokat a helyes sorrendben.', 'Press the symbols in the right order.'),
     'symbols': [{'id': 'hold', 'label': t('☾ Hold', '☾ Moon')}, {'id': 'csillag', 'label': t('★ Csillag', '★ Star')},
                 {'id': 'nap', 'label': t('☀ Nap', '☀ Sun')}, {'id': 'korona', 'label': t('♛ Korona', '♛ Crown')}],
     'salt': SALT2, 'hashes': [hashlib.sha256(f'{SALT2}:hold,csillag,nap,korona'.encode()).hexdigest()],
     'hints': [t('A sorrendet a tizenharmadik szoba tudja.'), t('Hold, csillag, nap, korona.')],
     'hintCost': COST(10),
     'onSolve': {'text': t('A láda fedele felpattan. Benne a kapukulcs!'), 'setState': 'nyitva'},
     'onFail': {'text': t('A gombok visszaugranak.')}},
]

w('kastely.json', {
    'start': 'eloscarnok', 'map': True, 'highlight': 'button',
    'locations': locations, 'objects': objects,
    'combinations': [{'id': 'lampa_elem', 'a': 'zseblampa', 'b': 'elem', 'consume': ['zseblampa', 'elem'], 'gives': ['zseblampa_ego'],
                      'text': t('Beteszed az elemet. A zseblámpa erős, fehér fénnyel felvillan.', 'The flashlight flares into life.')}],
    'puzzles': puzzles,
})

# Borító
svg_file('cover.svg', 800, 1200,
         '<rect width="800" height="1200" fill="#1a1210"/>'
         '<path d="M200 1100 V420 Q400 180 600 420 V1100 Z" fill="#2a1b12" stroke="url(#brass)" stroke-width="10"/>'
         '<path d="M250 1100 V450 Q400 260 550 450 V1100 Z" fill="#0b0705"/>'
         '<circle cx="400" cy="560" r="120" fill="#efe5cf" stroke="url(#brass)" stroke-width="12"/>'
         '<text x="400" y="600" font-family="Georgia" font-size="110" text-anchor="middle" fill="#3a2508">XIII</text>'
         + candle(150, 900) + candle(650, 900) +
         '<text x="400" y="200" font-family="Georgia" font-size="64" text-anchor="middle" fill="#f5ead8">A tizenharmadik</text>'
         '<text x="400" y="280" font-family="Georgia" font-size="64" text-anchor="middle" fill="#f5ead8">szoba</text>'
         '<text x="400" y="1170" font-family="Georgia" font-size="28" text-anchor="middle" fill="#d9a441">Szabadulószoba · éjfélig</text>')

walk = [
    {'type': 'choose', 'choiceId': 'felall'},
    {'type': 'interact', 'objectId': 'szonyeg', 'verb': 'push'},
    {'type': 'interact', 'objectId': 'rezkulcs_obj', 'verb': 'take'},
    {'type': 'move', 'exitId': 'e_dolg'},
    {'type': 'interact', 'objectId': 'fiok', 'verb': 'use', 'itemId': 'rezkulcs'},
    {'type': 'interact', 'objectId': 'fiok', 'verb': 'take'},
    {'type': 'interact', 'objectId': 'festmeny', 'verb': 'push'},
    {'type': 'input', 'objectId': 'szef', 'puzzleId': 'szefkod', 'value': '1311'},
    {'type': 'interact', 'objectId': 'pincekulcs_obj', 'verb': 'take'},
    {'type': 'move', 'exitId': 'd_elo'},
    {'type': 'move', 'exitId': 'e_fel'},
    {'type': 'interact', 'objectId': 'ejjeli', 'verb': 'open'},
    {'type': 'interact', 'objectId': 'lampa_obj', 'verb': 'take'},
    {'type': 'move', 'exitId': 'h_le'},
    {'type': 'move', 'exitId': 'e_konyv'},
    {'type': 'interact', 'objectId': 'foldgomb', 'verb': 'open'},
    {'type': 'interact', 'objectId': 'elem_obj', 'verb': 'take'},
    {'type': 'combine', 'a': 'zseblampa', 'b': 'elem'},
    {'type': 'interact', 'objectId': 'polc', 'verb': 'push'},
    {'type': 'move', 'exitId': 'k_titkos'},
    {'type': 'interact', 'objectId': 'oltar', 'verb': 'examine'},
    {'type': 'move', 'exitId': 't_konyv'},
    {'type': 'move', 'exitId': 'k_elo'},
    {'type': 'move', 'exitId': 'e_pince'},
    {'type': 'input', 'objectId': 'lada', 'puzzleId': 'ladakod', 'value': ['hold', 'csillag', 'nap', 'korona']},
    {'type': 'interact', 'objectId': 'nagykulcs_obj', 'verb': 'take'},
    {'type': 'move', 'exitId': 'p_fel'},
    {'type': 'interact', 'objectId': 'bejarati_ajto', 'verb': 'use', 'itemId': 'nagykulcs'},
]
w('walkthrough.json', {'ending': 'szabad', 'steps': walk})
w('answers.json', {'szefkod': '1311', 'ladakod': ['hold', 'csillag', 'nap', 'korona']})
