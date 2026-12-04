# Közös SVG-rajzelemek a kóddal rajzolt jelenetekhez (Az üvegház, Feketevíz).
# Minden függvény SVG-szöveget ad vissza; a koordináták pixelben vannak a jelenet saját viewBoxában.
import math
import os

DEFS = '''<defs>
<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b4026"/><stop offset="1" stop-color="#3f2414"/></linearGradient>
<linearGradient id="darkwood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2b19"/><stop offset="1" stop-color="#26150b"/></linearGradient>
<linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d27a"/><stop offset="1" stop-color="#9c7322"/></linearGradient>
<linearGradient id="silver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1f3f5"/><stop offset="1" stop-color="#8a9299"/></linearGradient>
<linearGradient id="iron" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5d6166"/><stop offset="1" stop-color="#25282b"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3a24"/><stop offset="1" stop-color="#2d1b10"/></linearGradient>
<linearGradient id="stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f6d70"/><stop offset="1" stop-color="#36353a"/></linearGradient>
<linearGradient id="snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef3f8"/><stop offset="1" stop-color="#b9c6d3"/></linearGradient>
<linearGradient id="nightsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2540"/><stop offset="1" stop-color="#55688a"/></linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe3ea" stop-opacity="0.55"/><stop offset="1" stop-color="#7fa3b3" stop-opacity="0.35"/></linearGradient>
<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
<radialGradient id="fire" cx="0.5" cy="0.7" r="0.6"><stop offset="0" stop-color="#ffcf5a"/><stop offset="0.5" stop-color="#e2611f"/><stop offset="1" stop-color="#5a1405" stop-opacity="0"/></radialGradient>
<radialGradient id="vignette" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.6"/></radialGradient>
<pattern id="paper" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="#5b2e33"/><path d="M30 8 L36 22 L30 36 L24 22 Z" fill="#6d3a40"/></pattern>
<pattern id="paper2" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="#2f4a46"/><path d="M0 25 Q12 12 25 25 T50 25" stroke="#3c5c57" stroke-width="3" fill="none"/></pattern>
<pattern id="paper3" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#3a3354"/><circle cx="20" cy="20" r="3" fill="#4a4268"/></pattern>
<pattern id="paper4" width="46" height="46" patternUnits="userSpaceOnUse"><rect width="46" height="46" fill="#6b5a3a"/><path d="M0 0L46 46M46 0L0 46" stroke="#76643f" stroke-width="2"/></pattern>
<pattern id="stripes" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#3d4f63"/><rect width="14" height="40" fill="#46596f"/></pattern>
<pattern id="bricks" width="80" height="40" patternUnits="userSpaceOnUse"><rect width="80" height="40" fill="#5a3a32"/><path d="M0 0H80M0 20H80M40 0V20M0 20V40M80 20V40" stroke="#2e1d18" stroke-width="3"/></pattern>
<pattern id="planks" width="120" height="30" patternUnits="userSpaceOnUse"><rect width="120" height="30" fill="url(#floor)"/><path d="M0 29H120M60 0V30" stroke="#22140b" stroke-width="2"/></pattern>
<pattern id="tiles" width="80" height="80" patternUnits="userSpaceOnUse"><rect width="80" height="80" fill="#8e8a82"/><rect width="40" height="40" fill="#6e6a63"/><rect x="40" y="40" width="40" height="40" fill="#6e6a63"/></pattern>
<pattern id="flags" width="140" height="70" patternUnits="userSpaceOnUse"><rect width="140" height="70" fill="url(#stone)"/><path d="M0 0H140M0 35H140M70 0V35M35 35V70M105 35V70" stroke="#2a292d" stroke-width="3"/></pattern>
<pattern id="panes" width="120" height="120" patternUnits="userSpaceOnUse"><rect width="120" height="120" fill="url(#glass)"/><path d="M0 0H120V120" stroke="#2b3a3f" stroke-width="6" fill="none"/></pattern>
<pattern id="cobble" width="60" height="40" patternUnits="userSpaceOnUse"><rect width="60" height="40" fill="#4c4a4f"/><ellipse cx="15" cy="10" rx="13" ry="8" fill="#5c5a60"/><ellipse cx="45" cy="30" rx="13" ry="8" fill="#5c5a60"/></pattern>
</defs>'''


def svg(path, w, h, body):
    """SVG-fájl írása; a `body` a `DEFS` után kerül."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{DEFS}{body}</svg>\n')


def px(area, W, H):
    """Százalékos téglalap → pixel (x, y, w, h)."""
    return area['x'] / 100 * W, area['y'] / 100 * H, area['w'] / 100 * W, area['h'] / 100 * H


def room(W, H, wall, floor='url(#planks)', floor_y=None):
    fy = floor_y or H * 0.68
    return (f'<rect width="{W}" height="{fy}" fill="{wall}"/>'
            f'<rect y="{fy - 16}" width="{W}" height="16" fill="#2a170c"/>'
            f'<rect y="{fy}" width="{W}" height="{H - fy}" fill="{floor}"/>')


def vignette(W, H):
    return f'<rect width="{W}" height="{H}" fill="url(#vignette)"/>'


def door(x, y, w, h, color='url(#wood)', glass=False, iron=False):
    if iron:
        color = 'url(#iron)'
    out = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="4" fill="{color}" stroke="#1b0e06" stroke-width="6"/>'
    if glass:
        out += ''.join(f'<rect x="{x + 14}" y="{y + 14 + k * (h - 28) / 3}" width="{w - 28}" height="{(h - 28) / 3 - 10}" fill="url(#glass)" stroke="#1b0e06" stroke-width="4"/>' for k in range(3))
    elif iron:
        out += ''.join(f'<circle cx="{x + 12 + i * (w - 24) / 4}" cy="{y + 14 + j * (h - 28)}" r="4" fill="#191a1c"/>' for i in range(5) for j in range(2))
        out += f'<rect x="{x + 10}" y="{y + h * 0.45}" width="{w - 20}" height="10" fill="#191a1c"/>'
    else:
        out += ''.join(f'<rect x="{x + w * 0.14}" y="{y + h * 0.08 + k * h * 0.46}" width="{w * 0.72}" height="{h * 0.38}" rx="5" fill="none" stroke="#2a170c" stroke-width="5"/>' for k in range(2))
    return out + f'<circle cx="{x + w - w * 0.15}" cy="{y + h * 0.55}" r="{max(5, w * 0.05)}" fill="url(#brass)"/>'


def stairs_down(x, y, w, h):
    steps = 5
    out = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#140c07"/>'
    for k in range(steps):
        sy = y + k * h / steps
        out += f'<rect x="{x + k * w * 0.04}" y="{sy}" width="{w - k * w * 0.08}" height="{h / steps - 3}" fill="url(#wood)" opacity="{1 - k * 0.15}"/>'
    return out + f'<rect x="{x - 6}" y="{y - 8}" width="{w + 12}" height="10" fill="#2a170c"/>'


def ladder(x, y, w, h):
    out = f'<rect x="{x}" y="{y}" width="{w}" height="{h * 0.25}" fill="#0f0905" stroke="#2a170c" stroke-width="6"/>'
    out += f'<rect x="{x + w * 0.2}" y="{y + 6}" width="8" height="{h}" fill="url(#wood)"/><rect x="{x + w * 0.8 - 8}" y="{y + 6}" width="8" height="{h}" fill="url(#wood)"/>'
    out += ''.join(f'<rect x="{x + w * 0.2}" y="{y + 20 + k * h / 6}" width="{w * 0.6}" height="7" fill="url(#wood)"/>' for k in range(6))
    return out


def window(x, y, w, h, sky='url(#nightsky)', snow=True):
    out = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{sky}" stroke="#2a170c" stroke-width="10"/>'
    if snow:
        out += ''.join(f'<circle cx="{x + (k * 37) % w}" cy="{y + (k * 53) % h}" r="2.5" fill="#fff" opacity="0.8"/>' for k in range(int(w * h / 900)))
        out += f'<rect x="{x}" y="{y + h - 14}" width="{w}" height="14" fill="#eef3f8"/>'
    return out + f'<path d="M{x + w / 2} {y}V{y + h}M{x} {y + h / 2}H{x + w}" stroke="#2a170c" stroke-width="8"/>'


def candle(x, y, s=1.0):
    return (f'<circle cx="{x}" cy="{y - 18 * s}" r="{60 * s}" fill="url(#glow)"/>'
            f'<rect x="{x - 7 * s}" y="{y}" width="{14 * s}" height="{40 * s}" fill="#efe5cf"/>'
            f'<path d="M{x} {y - 22 * s} Q{x + 9 * s} {y - 8 * s} {x} {y} Q{x - 9 * s} {y - 8 * s} {x} {y - 22 * s} Z" fill="#ffcf5a"/>')


def lamp(x, y, s=1.0):
    return (f'<circle cx="{x}" cy="{y + 10 * s}" r="{120 * s}" fill="url(#glow)"/>'
            f'<path d="M{x - 30 * s} {y + 30 * s} L{x - 18 * s} {y} H{x + 18 * s} L{x + 30 * s} {y + 30 * s} Z" fill="#e8c97a"/>'
            f'<rect x="{x - 3 * s}" y="{y - 60 * s}" width="{6 * s}" height="{60 * s}" fill="#2a2a2a"/>')


def plant(x, y, s=1.0, color='#3f7a4a'):
    leaves = ''.join(
        f'<ellipse cx="{x + math.cos(a) * 26 * s}" cy="{y - 30 * s + math.sin(a) * 14 * s}" rx="{22 * s}" ry="{8 * s}" '
        f'transform="rotate({math.degrees(a)} {x + math.cos(a) * 26 * s} {y - 30 * s + math.sin(a) * 14 * s})" fill="{color}"/>'
        for a in [k * math.pi / 4 + 0.3 for k in range(8)])
    return leaves + f'<path d="M{x - 22 * s} {y - 10 * s} H{x + 22 * s} L{x + 16 * s} {y + 24 * s} H{x - 16 * s} Z" fill="#a0522d"/>'


def label_plate(x, y, text, size=22):
    w = max(120, len(text) * size * 0.55 + 30)
    return (f'<rect x="{x - w / 2}" y="{y}" width="{w}" height="{size + 14}" rx="6" fill="url(#brass)" stroke="#5a3d10" stroke-width="3"/>'
            f'<text x="{x}" y="{y + size + 4}" font-family="Georgia, serif" font-size="{size}" text-anchor="middle" fill="#3a2508">{text}</text>')


def figure(x, y, s, coat='#3b4a5e', hat=None, skin='#e3c7a6', label=None):
    """Álló alak sziluettje (Feketevíz szereplői) – arc nélkül, kabát színe szerint."""
    out = (f'<ellipse cx="{x}" cy="{y + 300 * s}" rx="{60 * s}" ry="{12 * s}" fill="#000" opacity="0.3"/>'
           f'<path d="M{x - 50 * s} {y + 290 * s} L{x - 42 * s} {y + 90 * s} Q{x} {y + 60 * s} {x + 42 * s} {y + 90 * s} L{x + 50 * s} {y + 290 * s} Z" fill="{coat}" stroke="#111" stroke-width="{3 * s}"/>'
           f'<rect x="{x - 9 * s}" y="{y + 58 * s}" width="{18 * s}" height="{16 * s}" fill="{skin}"/>'
           f'<circle cx="{x}" cy="{y + 36 * s}" r="{28 * s}" fill="{skin}" stroke="#111" stroke-width="{2 * s}"/>')
    if hat == 'cap':
        out += f'<path d="M{x - 30 * s} {y + 26 * s} Q{x} {y - 8 * s} {x + 30 * s} {y + 26 * s} Z" fill="#2b2b2b"/><rect x="{x - 36 * s}" y="{y + 22 * s}" width="{48 * s}" height="{7 * s}" fill="#2b2b2b"/>'
    elif hat == 'hat':
        out += f'<rect x="{x - 40 * s}" y="{y + 14 * s}" width="{80 * s}" height="{8 * s}" fill="#1d1d1d"/><rect x="{x - 24 * s}" y="{y - 12 * s}" width="{48 * s}" height="{28 * s}" fill="#1d1d1d"/>'
    elif hat == 'scarf':
        out += f'<path d="M{x - 30 * s} {y + 40 * s} Q{x} {y - 10 * s} {x + 30 * s} {y + 40 * s} L{x + 34 * s} {y + 70 * s} L{x - 34 * s} {y + 70 * s} Z" fill="#7a2f3a"/>'
    elif hat == 'hair':
        out += f'<path d="M{x - 30 * s} {y + 44 * s} Q{x - 34 * s} {y} {x} {y + 4 * s} Q{x + 34 * s} {y} {x + 30 * s} {y + 44 * s} Q{x} {y + 18 * s} {x - 30 * s} {y + 44 * s} Z" fill="#4a2e1c"/>'
    return out


def bust(style, size=400):
    """Négyzetes mellkép (polaroidhoz): arcvonások nélküli, stilizált alak."""
    s = size
    coat, hair, skin = style.get('coat', '#3b4a5e'), style.get('hair', '#4a2e1c'), style.get('skin', '#e3c7a6')
    out = f'<rect width="{s}" height="{s}" fill="{style.get("bg", "#6b6f78")}"/>'
    out += f'<path d="M{s * 0.1} {s} Q{s * 0.12} {s * 0.68} {s / 2} {s * 0.64} Q{s * 0.88} {s * 0.68} {s * 0.9} {s} Z" fill="{coat}"/>'
    if style.get('collar', True):
        out += f'<path d="M{s * 0.42} {s * 0.66} L{s / 2} {s * 0.8} L{s * 0.58} {s * 0.66} Z" fill="#f4efe2"/>'
    out += f'<rect x="{s * 0.44}" y="{s * 0.52}" width="{s * 0.12}" height="{s * 0.14}" fill="{skin}"/>'
    out += f'<ellipse cx="{s / 2}" cy="{s * 0.4}" rx="{s * 0.15}" ry="{s * 0.18}" fill="{skin}"/>'
    if style.get('long'):
        out += f'<path d="M{s * 0.33} {s * 0.62} Q{s * 0.28} {s * 0.2} {s / 2} {s * 0.2} Q{s * 0.72} {s * 0.2} {s * 0.67} {s * 0.62} Q{s * 0.62} {s * 0.36} {s / 2} {s * 0.3} Q{s * 0.38} {s * 0.36} {s * 0.33} {s * 0.62} Z" fill="{hair}"/>'
    elif style.get('bun'):
        out += f'<circle cx="{s / 2}" cy="{s * 0.17}" r="{s * 0.07}" fill="{hair}"/><path d="M{s * 0.35} {s * 0.38} Q{s / 2} {s * 0.12} {s * 0.65} {s * 0.38} Q{s / 2} {s * 0.26} {s * 0.35} {s * 0.38} Z" fill="{hair}"/>'
    else:
        out += f'<path d="M{s * 0.35} {s * 0.36} Q{s / 2} {s * 0.14} {s * 0.65} {s * 0.36} Q{s / 2} {s * 0.27} {s * 0.35} {s * 0.36} Z" fill="{hair}"/>'
    if style.get('mustache'):
        out += f'<path d="M{s * 0.42} {s * 0.47} Q{s / 2} {s * 0.43} {s * 0.58} {s * 0.47} Q{s / 2} {s * 0.46} {s * 0.42} {s * 0.47} Z" fill="{hair}"/>'
    if style.get('glasses'):
        out += f'<circle cx="{s * 0.44}" cy="{s * 0.4}" r="{s * 0.04}" fill="none" stroke="#222" stroke-width="{s * 0.01}"/><circle cx="{s * 0.56}" cy="{s * 0.4}" r="{s * 0.04}" fill="none" stroke="#222" stroke-width="{s * 0.01}"/>'
    if style.get('hat') == 'cap':
        out += f'<path d="M{s * 0.33} {s * 0.32} Q{s / 2} {s * 0.12} {s * 0.67} {s * 0.32} Z" fill="#2b2b2b"/><rect x="{s * 0.3}" y="{s * 0.3}" width="{s * 0.3}" height="{s * 0.04}" fill="#2b2b2b"/>'
    elif style.get('hat') == 'hat':
        out += f'<rect x="{s * 0.28}" y="{s * 0.26}" width="{s * 0.44}" height="{s * 0.04}" fill="#1d1d1d"/><rect x="{s * 0.37}" y="{s * 0.1}" width="{s * 0.26}" height="{s * 0.17}" fill="#1d1d1d"/>'
    elif style.get('hat') == 'cap_apron':
        out += f'<path d="M{s * 0.36} {s * 0.28} Q{s / 2} {s * 0.16} {s * 0.64} {s * 0.28} Z" fill="#fff"/>'
    return out


def standing(style, w=200, h=480):
    """Teljes alakos figura (a város jelenetein állnak) – arcvonások nélkül."""
    coat, hair, skin = style.get('coat', '#3b4a5e'), style.get('hair', '#4a2e1c'), style.get('skin', '#e3c7a6')
    cx = w / 2
    out = f'<ellipse cx="{cx}" cy="{h - 10}" rx="{w * 0.36}" ry="10" fill="#000" opacity="0.35"/>'
    if style.get('dress'):
        out += f'<path d="M{cx - w * 0.2} {h * 0.3} Q{cx} {h * 0.25} {cx + w * 0.2} {h * 0.3} L{cx + w * 0.4} {h - 18} H{cx - w * 0.4} Z" fill="{coat}" stroke="#111" stroke-width="3"/>'
    else:
        out += (f'<rect x="{cx - w * 0.16}" y="{h * 0.62}" width="{w * 0.13}" height="{h * 0.36}" fill="#24262a"/>'
                f'<rect x="{cx + w * 0.03}" y="{h * 0.62}" width="{w * 0.13}" height="{h * 0.36}" fill="#24262a"/>'
                f'<path d="M{cx - w * 0.26} {h * 0.7} L{cx - w * 0.22} {h * 0.3} Q{cx} {h * 0.25} {cx + w * 0.22} {h * 0.3} L{cx + w * 0.26} {h * 0.7} Z" fill="{coat}" stroke="#111" stroke-width="3"/>')
    out += f'<rect x="{cx - w * 0.05}" y="{h * 0.21}" width="{w * 0.1}" height="{h * 0.06}" fill="{skin}"/>'
    out += f'<ellipse cx="{cx}" cy="{h * 0.15}" rx="{w * 0.14}" ry="{h * 0.07}" fill="{skin}" stroke="#111" stroke-width="2"/>'
    if style.get('long'):
        out += f'<path d="M{cx - w * 0.15} {h * 0.26} Q{cx - w * 0.18} {h * 0.06} {cx} {h * 0.06} Q{cx + w * 0.18} {h * 0.06} {cx + w * 0.15} {h * 0.26} Q{cx + w * 0.1} {h * 0.12} {cx} {h * 0.1} Q{cx - w * 0.1} {h * 0.12} {cx - w * 0.15} {h * 0.26} Z" fill="{hair}"/>'
    elif style.get('kerchief'):
        out += f'<path d="M{cx - w * 0.17} {h * 0.17} Q{cx} {h * 0.0} {cx + w * 0.17} {h * 0.17} L{cx + w * 0.12} {h * 0.22} L{cx - w * 0.12} {h * 0.22} Z" fill="{style["kerchief"]}"/>'
    else:
        out += f'<path d="M{cx - w * 0.14} {h * 0.13} Q{cx} {h * 0.04} {cx + w * 0.14} {h * 0.13} Q{cx} {h * 0.09} {cx - w * 0.14} {h * 0.13} Z" fill="{hair}"/>'
    if style.get('hat') == 'cap':
        out += f'<path d="M{cx - w * 0.15} {h * 0.12} Q{cx} {h * 0.03} {cx + w * 0.15} {h * 0.12} Z" fill="#2b2b2b"/><rect x="{cx - w * 0.2}" y="{h * 0.11}" width="{w * 0.24}" height="{h * 0.02}" fill="#2b2b2b"/>'
    elif style.get('hat') == 'hat':
        out += f'<rect x="{cx - w * 0.22}" y="{h * 0.1}" width="{w * 0.44}" height="{h * 0.02}" fill="#1d1d1d"/><rect x="{cx - w * 0.12}" y="{h * 0.02}" width="{w * 0.24}" height="{h * 0.08}" fill="#1d1d1d"/>'
    elif style.get('hat') == 'shako':
        out += f'<rect x="{cx - w * 0.13}" y="{h * 0.0}" width="{w * 0.26}" height="{h * 0.11}" fill="#2a3a2a"/><rect x="{cx - w * 0.16}" y="{h * 0.1}" width="{w * 0.32}" height="{h * 0.02}" fill="#111"/><circle cx="{cx}" cy="{h * 0.04}" r="{w * 0.03}" fill="url(#brass)"/>'
    if style.get('mustache'):
        out += f'<path d="M{cx - w * 0.07} {h * 0.18} Q{cx} {h * 0.165} {cx + w * 0.07} {h * 0.18}" stroke="{hair}" stroke-width="5" fill="none"/>'
    if style.get('collar'):
        out += f'<path d="M{cx - w * 0.06} {h * 0.27} H{cx + w * 0.06} V{h * 0.3} H{cx - w * 0.06} Z" fill="#fff"/>'
    if style.get('apron'):
        out += f'<rect x="{cx - w * 0.15}" y="{h * 0.4}" width="{w * 0.3}" height="{h * 0.4}" fill="#efe9da" opacity="0.95"/>'
    if style.get('lamp'):
        out += f'<rect x="{cx + w * 0.26}" y="{h * 0.5}" width="{w * 0.1}" height="{h * 0.08}" fill="url(#brass)"/><circle cx="{cx + w * 0.31}" cy="{h * 0.54}" r="{w * 0.12}" fill="url(#glow)"/>'
    return out
