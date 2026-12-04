# Feketevíz – kóddal rajzolt városjelenetek, tárgyképek és szereplőalakok (V4.2).
# A feketeviz.py hívja: a helyszínek háttere SVG lesz, a hotspotok tárgyképet kapnak, a szereplők
# portréja teljes alakos figura, amely a jeleneten áll, amikor a menetrend szerint ott van.
import os

from svgart import (candle, door, lamp, px, room, standing, svg, vignette, window)

W, H = 1600, 900


# ---------- Tárgyképek ----------
def s_tavirogep(w, h, st):
    return (f'<rect y="{h * 0.62}" width="{w}" height="{h * 0.38}" fill="url(#wood)"/>'
            f'<rect x="{w * 0.08}" y="{h * 0.3}" width="{w * 0.42}" height="{h * 0.32}" rx="8" fill="url(#iron)"/>'
            f'<circle cx="{w * 0.2}" cy="{h * 0.46}" r="{h * 0.1}" fill="url(#brass)"/><circle cx="{w * 0.38}" cy="{h * 0.46}" r="{h * 0.1}" fill="url(#brass)"/>'
            f'<path d="M{w * 0.38} {h * 0.46} Q{w * 0.6} {h * 0.2} {w * 0.95} {h * 0.5}" stroke="#efe5cf" stroke-width="{h * 0.05}" fill="none"/>'
            f'<rect x="{w * 0.62}" y="{h * 0.54}" width="{w * 0.26}" height="{h * 0.08}" fill="url(#brass)"/><circle cx="{w * 0.85}" cy="{h * 0.52}" r="{h * 0.05}" fill="#111"/>')


def s_valaszlap(w, h, st):
    return (f'<rect x="{w * 0.05}" y="{h * 0.35}" width="{w * 0.9}" height="{h * 0.3}" fill="#efe5cf" stroke="#8a7a5a" stroke-width="3" transform="rotate(-6 {w / 2} {h / 2})"/>'
            + ''.join(f'<rect x="{w * (0.12 + k * 0.07)}" y="{h * 0.47}" width="{w * (0.05 if k % 3 else 0.02)}" height="{h * 0.06}" fill="#222" transform="rotate(-6 {w / 2} {h / 2})"/>' for k in range(11)))


def s_menetrend(w, h, st):
    return (f'<rect x="4" y="4" width="{w - 8}" height="{h - 8}" fill="#1f2a22" stroke="url(#wood)" stroke-width="8"/>'
            f'<text x="{w / 2}" y="{h * 0.3}" font-family="Georgia" font-size="{h * 0.14}" text-anchor="middle" fill="#efe5cf">MENETREND</text>'
            f'<text x="{w * 0.12}" y="{h * 0.58}" font-family="Georgia" font-size="{h * 0.14}" fill="#efe5cf">6:10 ← Pest</text>'
            f'<text x="{w * 0.12}" y="{h * 0.82}" font-family="Georgia" font-size="{h * 0.14}" fill="#efe5cf">19:00 → Pest</text>')


def s_hirdetotabla(w, h, st):
    return (f'<rect x="{w * 0.46}" y="{h * 0.6}" width="{w * 0.08}" height="{h * 0.4}" fill="url(#wood)"/>'
            f'<rect x="4" y="4" width="{w - 8}" height="{h * 0.62}" fill="url(#wood)" stroke="#1b0e06" stroke-width="5"/>'
            f'<rect x="{w * 0.1}" y="{h * 0.1}" width="{w * 0.4}" height="{h * 0.45}" fill="#efe5cf" transform="rotate(-3 {w * 0.3} {h * 0.3})"/>'
            f'<text x="{w * 0.3}" y="{h * 0.3}" font-family="Georgia" font-size="{h * 0.09}" text-anchor="middle" fill="#7a1f2b">BÁL</text>'
            f'<rect x="{w * 0.55}" y="{h * 0.14}" width="{w * 0.36}" height="{h * 0.38}" fill="#e8dcb8" transform="rotate(4 {w * 0.73} {h * 0.3})"/>'
            f'<path d="M{w * 0.6} {h * 0.25}H{w * 0.86}M{w * 0.6} {h * 0.33}H{w * 0.82}M{w * 0.6} {h * 0.41}H{w * 0.84}" stroke="#555" stroke-width="3"/>')


def gear(cx, cy, r, teeth, color, rot=0):
    pts = []
    import math
    for k in range(teeth * 2):
        a = rot + k * math.pi / teeth
        rr = r if k % 2 == 0 else r * 0.84
        pts.append(f'{cx + rr * math.cos(a):.1f},{cy + rr * math.sin(a):.1f}')
    return f'<polygon points="{" ".join(pts)}" fill="{color}" stroke="#111" stroke-width="3"/><circle cx="{cx}" cy="{cy}" r="{r * 0.25}" fill="#111"/>'


def s_oraszerkezet(w, h, st):
    return (gear(w * 0.22, h * 0.5, h * 0.4, 14, 'url(#brass)') + gear(w * 0.78, h * 0.45, h * 0.34, 12, 'url(#iron)', 0.2)
            + f'<circle cx="{w / 2}" cy="{h * 0.55}" r="{h * 0.3}" fill="url(#glow)"/>'
            + f'<polygon points="{w / 2},{h * 0.3} {w * 0.58},{h * 0.55} {w / 2},{h * 0.8} {w * 0.42},{h * 0.55}" fill="#8fe0ff" stroke="#e0f7ff" stroke-width="4"/>'
            + f'<circle cx="{w / 2}" cy="{h * 0.55}" r="{h * 0.06}" fill="#fff"/>')


def _table(w, h):
    return (f'<polygon points="{w * 0.05},{h * 0.35} {w * 0.95},{h * 0.25} {w * 0.95},{h * 0.45} {w * 0.05},{h * 0.55}" fill="url(#wood)" stroke="#1b0e06" stroke-width="4"/>'
            f'<rect x="{w * 0.1}" y="{h * 0.53}" width="12" height="{h * 0.47}" fill="url(#darkwood)"/><rect x="{w * 0.88}" y="{h * 0.43}" width="12" height="{h * 0.57}" fill="url(#darkwood)"/>')


def s_rajzasztal(w, h, st):
    return (_table(w, h)
            + f'<polygon points="{w * 0.15},{h * 0.34} {w * 0.6},{h * 0.28} {w * 0.6},{h * 0.42} {w * 0.15},{h * 0.48}" fill="#2d4f7a"/>'
            + f'<circle cx="{w * 0.38}" cy="{h * 0.38}" r="{h * 0.05}" fill="none" stroke="#e0ecff" stroke-width="2"/>'
            + f'<rect x="{w * 0.68}" y="{h * 0.25}" width="{w * 0.12}" height="{h * 0.14}" fill="#efe5cf" stroke="#555" stroke-width="2" transform="rotate(-8 {w * 0.74} {h * 0.32})"/>')


def s_rajzasztal_zart(w, h, st):
    """Arató görnyedten az asztala fölött – a válla mögé sem lehet látni."""
    return (_table(w, h)
            + f'<polygon points="{w * 0.1},{h * 0.34} {w * 0.85},{h * 0.24} {w * 0.85},{h * 0.42} {w * 0.1},{h * 0.52}" fill="#5a4a3a"/>'
            + f'<path d="M{w * 0.55} {h} L{w * 0.58} {h * 0.42} Q{w * 0.7} {h * 0.18} {w * 0.86} {h * 0.36} L{w * 0.9} {h} Z" fill="#4a3a2a" stroke="#111" stroke-width="3"/>'
            + f'<circle cx="{w * 0.62}" cy="{h * 0.24}" r="{h * 0.1}" fill="#bdbdbd" stroke="#111" stroke-width="2"/>')


def s_pinceajto(w, h, st):
    if st == 'nyitva':
        return (f'<rect x="4" y="4" width="{w - 8}" height="{h - 8}" fill="#0b0705" stroke="#1b0e06" stroke-width="6"/>'
                + ''.join(f'<rect x="{w * 0.2}" y="{h * (0.5 + k * 0.12)}" width="{w * 0.6}" height="{h * 0.06}" fill="url(#stone)" opacity="{0.9 - k * 0.2}"/>' for k in range(4)))
    return (door(4, 4, w - 8, h - 8, color='url(#darkwood)')
            + ''.join(f'<rect x="4" y="{h * y}" width="{w - 8}" height="10" fill="#222"/>' for y in (0.2, 0.75))
            + f'<rect x="{w * 0.6}" y="{h * 0.46}" width="{w * 0.18}" height="{h * 0.14}" rx="4" fill="url(#brass)"/><path d="M{w * 0.63} {h * 0.46} V{h * 0.4} H{w * 0.75} V{h * 0.46}" stroke="#777" stroke-width="5" fill="none"/>')


def s_dinamit(w, h, st):
    out = ''
    for k, (x, y) in enumerate(((0.05, 0.45), (0.5, 0.45), (0.25, 0.05))):
        out += (f'<rect x="{w * x}" y="{h * y}" width="{w * 0.45}" height="{h * 0.48}" fill="#a07a4a" stroke="#4a3018" stroke-width="4"/>'
                f'<text x="{w * (x + 0.225)}" y="{h * (y + 0.3)}" font-family="Arial" font-weight="bold" font-size="{h * 0.11}" text-anchor="middle" fill="#7a1f1f">DINAMIT</text>')
    return out


def s_emlektabla(w, h, st):
    return (f'<rect x="4" y="4" width="{w - 8}" height="{h - 8}" fill="#e9e6df" stroke="#9a968e" stroke-width="6"/>'
            f'<text x="{w / 2}" y="{h * 0.28}" font-family="Georgia" font-size="{h * 0.11}" text-anchor="middle" fill="#3a3a3a">AZ 1896. ÉVI</text>'
            f'<text x="{w / 2}" y="{h * 0.45}" font-family="Georgia" font-size="{h * 0.11}" text-anchor="middle" fill="#3a3a3a">BÁNYASZERENCSÉTLENSÉG</text>'
            + ''.join(f'<rect x="{w * 0.2}" y="{h * (0.56 + k * 0.1)}" width="{w * 0.6}" height="4" fill="#777"/>' for k in range(3)))


def s_korus(w, h, st):
    return (''.join(f'<rect x="{w * (0.35 + k * 0.05)}" y="{h * (0.05 + abs(k - 3) * 0.05)}" width="{w * 0.035}" height="{h * 0.5}" fill="url(#silver)"/>' for k in range(7))
            + f'<rect y="{h * 0.5}" width="{w}" height="{h * 0.5}" fill="url(#darkwood)" stroke="#120904" stroke-width="4"/>'
            + ''.join(f'<rect x="{w * (0.04 + k * 0.08)}" y="{h * 0.58}" width="{w * 0.04}" height="{h * 0.34}" rx="6" fill="url(#wood)"/>' for k in range(12)))


def s_terkep(w, h, st):
    return (f'<rect x="4" y="4" width="{w - 8}" height="{h - 8}" fill="url(#wood)"/><rect x="{w * 0.1}" y="{h * 0.1}" width="{w * 0.8}" height="{h * 0.8}" fill="#d9c79a"/>'
            f'<path d="M{w * 0.15} {h * 0.7} Q{w * 0.4} {h * 0.3} {w * 0.85} {h * 0.35}" stroke="#7a4a26" stroke-width="4" stroke-dasharray="8 6" fill="none"/>'
            f'<path d="M{w * 0.2} {h * 0.25} H{w * 0.5} M{w * 0.3} {h * 0.25} V{h * 0.6}" stroke="#555" stroke-width="3"/>'
            f'<circle cx="{w * 0.78}" cy="{h * 0.36}" r="{w * 0.04}" fill="#7a1f2b"/>')


def s_szef(w, h, st):
    if st == 'nyitva':
        return (f'<rect width="{w}" height="{h}" rx="10" fill="#2a2d31"/><rect x="{w * 0.1}" y="{h * 0.1}" width="{w * 0.8}" height="{h * 0.8}" fill="#0d0e10"/>'
                f'<rect x="{w * 0.2}" y="{h * 0.6}" width="{w * 0.5}" height="{h * 0.16}" fill="#3a2a1a"/><rect x="{w * 0.22}" y="{h * 0.5}" width="{w * 0.4}" height="{h * 0.1}" fill="#c9b37a"/>'
                f'<polygon points="0,0 {w * 0.2},{h * 0.08} {w * 0.2},{h * 0.92} 0,{h}" fill="#555b61"/>')
    return (f'<rect width="{w}" height="{h}" rx="10" fill="#555b61" stroke="#2a2d31" stroke-width="8"/>'
            f'<circle cx="{w / 2}" cy="{h * 0.45}" r="{h * 0.18}" fill="#8b9298" stroke="#2a2d31" stroke-width="6"/>'
            f'<rect x="{w * 0.72}" y="{h * 0.42}" width="{w * 0.12}" height="{h * 0.08}" fill="url(#brass)"/>'
            f'<rect x="{w * 0.1}" y="{h * 0.85}" width="{w * 0.8}" height="{h * 0.08}" fill="#2a2d31"/>')


def s_kut(w, h, st):
    return (f'<rect x="{w * 0.15}" y="{h * 0.5}" width="{w * 0.7}" height="{h * 0.45}" fill="url(#stone)" stroke="#2a292d" stroke-width="4"/>'
            f'<ellipse cx="{w / 2}" cy="{h * 0.5}" rx="{w * 0.35}" ry="{h * 0.08}" fill="#1b2a33"/>'
            f'<rect x="{w * 0.18}" y="{h * 0.05}" width="10" height="{h * 0.45}" fill="url(#wood)"/><rect x="{w * 0.78}" y="{h * 0.05}" width="10" height="{h * 0.45}" fill="url(#wood)"/>'
            f'<polygon points="{w * 0.1},{h * 0.1} {w / 2},{h * -0.05} {w * 0.9},{h * 0.1}" fill="url(#darkwood)"/>'
            f'<rect x="{w * 0.44}" y="{h * 0.2}" width="{w * 0.12}" height="{h * 0.14}" fill="url(#wood)"/>')


def s_palack(w, h, st):
    level = 0.92 if st == 'ures' else 0.55
    return (f'<path d="M{w * 0.4} {h * 0.05} H{w * 0.6} V{h * 0.3} Q{w * 0.75} {h * 0.38} {w * 0.75} {h * 0.5} V{h * 0.95} H{w * 0.25} V{h * 0.5} Q{w * 0.25} {h * 0.38} {w * 0.4} {h * 0.3} Z" fill="#cfe3ea" fill-opacity="0.5" stroke="#5a7a7a" stroke-width="3"/>'
            f'<rect x="{w * 0.27}" y="{h * level}" width="{w * 0.46}" height="{h * (0.94 - level)}" fill="#e8c97a" opacity="0.85"/>'
            f'<rect x="{w * 0.4}" y="0" width="{w * 0.2}" height="{h * 0.08}" fill="#6b4026"/>')


def s_gatnaplo(w, h, st):
    return (f'<rect y="{h * 0.7}" width="{w}" height="{h * 0.3}" fill="url(#wood)"/>'
            f'<path d="M{w * 0.08} {h * 0.25} Q{w * 0.3} {h * 0.18} {w / 2} {h * 0.28} Q{w * 0.7} {h * 0.18} {w * 0.92} {h * 0.25} V{h * 0.72} Q{w * 0.7} {h * 0.65} {w / 2} {h * 0.75} Q{w * 0.3} {h * 0.65} {w * 0.08} {h * 0.72} Z" fill="#efe5cf" stroke="#6b5a3a" stroke-width="3"/>'
            + ''.join(f'<path d="M{w * 0.14} {h * (0.36 + k * 0.08)} H{w * 0.44} M{w * 0.56} {h * (0.36 + k * 0.08)} H{w * 0.86}" stroke="#3a3a6a" stroke-width="2"/>' for k in range(4)))


def s_zsilip(w, h, st):
    import math
    spokes = ''.join(f'<line x1="{w / 2}" y1="{h * 0.45}" x2="{w / 2 + h * 0.34 * math.cos(k * 0.785)}" y2="{h * 0.45 + h * 0.34 * math.sin(k * 0.785)}" stroke="url(#iron)" stroke-width="10"/>' for k in range(8))
    return (f'<rect x="{w * 0.42}" y="{h * 0.45}" width="{w * 0.16}" height="{h * 0.55}" fill="url(#iron)"/>'
            f'<circle cx="{w / 2}" cy="{h * 0.45}" r="{h * 0.36}" fill="none" stroke="url(#iron)" stroke-width="14"/>' + spokes
            + f'<path d="M{w * 0.3} {h * 0.62} Q{w / 2} {h * 0.75} {w * 0.7} {h * 0.62}" stroke="#888" stroke-width="8" stroke-dasharray="10 5" fill="none"/>'
            f'<rect x="{w * 0.45}" y="{h * 0.66}" width="{w * 0.1}" height="{h * 0.12}" rx="4" fill="url(#brass)"/>')


def s_piller(w, h, st):
    return (f'<rect x="{w * 0.1}" y="0" width="{w * 0.8}" height="{h}" fill="#9a968e" stroke="#5a5650" stroke-width="5"/>'
            f'<path d="M{w * 0.5} {h * 0.1} L{w * 0.42} {h * 0.3} L{w * 0.56} {h * 0.45} L{w * 0.38} {h * 0.7} L{w * 0.5} {h * 0.9}" stroke="#2a2a2a" stroke-width="3" fill="none"/>'
            f'<path d="M{w * 0.56} {h * 0.45} L{w * 0.75} {h * 0.55}" stroke="#2a2a2a" stroke-width="2" fill="none"/>'
            + ''.join(f'<rect x="{w * 0.1}" y="{h * k * 0.2}" width="{w * 0.8}" height="3" fill="#7a766e"/>' for k in range(1, 5)))


SPRITES = {k[2:]: v for k, v in globals().items() if k.startswith('s_')}


# ---------- Hátterek ----------
def facade(x, y, w, h, color, roof='#3a2a22', windows=2):
    out = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{color}" stroke="#2a1f1a" stroke-width="4"/>'
    out += f'<polygon points="{x - 10},{y} {x + w / 2},{y - h * 0.35} {x + w + 10},{y}" fill="{roof}"/>'
    out += ''.join(f'<rect x="{x + w * (0.15 + k * 0.7 / max(1, windows))}" y="{y + h * 0.18}" width="{w * 0.18}" height="{h * 0.22}" fill="#f1d38a" stroke="#2a1f1a" stroke-width="3"/>' for k in range(windows))
    return out


def sky(dusk=True):
    return ('<rect width="1600" height="900" fill="url(#nightsky)"/>'
            '<rect width="1600" height="900" fill="#d98a4a" opacity="0.18"/>' if dusk else '<rect width="1600" height="900" fill="#9fb3c6"/>')


def bg_allomas():
    return (room(W, H, 'url(#paper4)', 'url(#planks)', 620) + window(560, 80, 520, 260, '#8aa0b4', False)
            + '<path d="M560 300 H1080 M560 320 H1080" stroke="#333" stroke-width="6"/>'
            + '<rect x="380" y="430" width="760" height="60" fill="url(#wood)"/><rect x="380" y="490" width="760" height="130" fill="url(#darkwood)"/>' + lamp(1180, 70, 0.8))


def bg_ter():
    return (sky(False) + '<rect width="1600" height="900" fill="#c6a77a" opacity="0.15"/>'
            + facade(0, 320, 300, 300, '#b89e7a') + facade(260, 360, 360, 260, '#a8b49a', windows=3)
            + '<rect x="560" y="60" width="240" height="560" fill="#9a8a72" stroke="#2a1f1a" stroke-width="5"/><polygon points="540,60 680,-40 820,60" fill="#3a2a22"/>'
            + '<circle cx="680" cy="330" r="62" fill="#efe5cf" stroke="url(#brass)" stroke-width="10"/><line x1="680" y1="330" x2="680" y2="282" stroke="#111" stroke-width="6"/><line x1="680" y1="330" x2="716" y2="344" stroke="#111" stroke-width="8"/>'
            + facade(980, 360, 340, 260, '#b4a088', windows=3) + facade(1300, 320, 300, 300, '#8f9aa6')
            + '<rect y="600" width="1600" height="300" fill="url(#cobble)"/>'
            + '<path d="M1260 40 Q1400 120 1600 90 V0 H1260 Z" fill="#6a7a6a" opacity="0.6"/>')


def bg_torony():
    return ('<rect width="1600" height="900" fill="#2d2621"/><rect y="640" width="1600" height="260" fill="url(#planks)"/>'
            + gear(1250, 300, 220, 22, '#5a4a32') + gear(260, 260, 160, 16, '#4a3c2a') + '<rect x="0" y="0" width="1600" height="30" fill="#1a1410"/>'
            + lamp(900, 40, 1.0))


def bg_fogado():
    return (room(W, H, 'url(#paper4)', 'url(#planks)', 640)
            + '<rect x="320" y="420" width="560" height="60" fill="url(#wood)"/><rect x="320" y="480" width="560" height="160" fill="url(#darkwood)"/>'
            + ''.join(f'<ellipse cx="{420 + k * 120}" cy="360" rx="44" ry="64" fill="url(#wood)" stroke="#1b0e06" stroke-width="4"/>' for k in range(4))
            + lamp(600, 60, 0.9) + lamp(1200, 60, 0.9) + window(1180, 120, 200, 200, 'url(#nightsky)', False))


def bg_templom():
    return ('<rect width="1600" height="900" fill="#b8ad9c"/><rect y="640" width="1600" height="260" fill="url(#tiles)"/>'
            + ''.join(f'<path d="M{x} 640 V260 Q{x + 110} 120 {x + 220} 260 V640" fill="none" stroke="#8a7f6f" stroke-width="24"/>' for x in (360, 700))
            + '<path d="M1120 120 Q1180 40 1240 120 V320 H1120 Z" fill="#3a5a8a" stroke="#2a1f1a" stroke-width="6"/><path d="M1180 60 V320 M1120 190 H1240" stroke="#e8c97a" stroke-width="4"/>'
            + ''.join(f'<rect x="{380 + k * 160}" y="{560}" width="130" height="80" fill="url(#darkwood)"/>' for k in range(5))
            + candle(640, 520) + candle(980, 520))


def bg_igazgatosag():
    return (room(W, H, 'url(#paper2)') + window(300, 100, 260, 260, 'url(#nightsky)', False)
            + '<rect x="380" y="460" width="560" height="44" fill="url(#wood)"/><rect x="400" y="504" width="40" height="150" fill="url(#darkwood)"/><rect x="880" y="504" width="40" height="150" fill="url(#darkwood)"/>'
            + '<rect x="600" y="140" width="220" height="160" fill="url(#brass)"/><rect x="614" y="154" width="192" height="132" fill="#4a5a4a"/>' + lamp(560, 400, 0.6))


def bg_kolonia():
    return (sky(False) + '<path d="M0 260 L300 120 L600 240 L900 90 L1300 230 L1600 140 V600 H0 Z" fill="#4a4f55"/>'
            + ''.join(facade(x, 380, 220, 200, c, '#2a2a2a', 1) for x, c in ((80, '#7a7a72'), (360, '#8a8070'), (1000, '#7a7a72'), (1260, '#8a8478')))
            + '<rect y="580" width="1600" height="320" fill="#5a4a3a"/>' + '<path d="M0 640 Q800 600 1600 650" stroke="#3a2e22" stroke-width="30" fill="none"/>')


def bg_gatorhaz():
    return (room(W, H, 'url(#paper4)', 'url(#planks)', 640) + window(700, 100, 420, 260, '#7f98ad', False)
            + '<path d="M700 300 H1120 V360 H700 Z" fill="#8a8680"/>'
            + '<rect x="560" y="470" width="420" height="34" fill="url(#wood)"/><rect x="580" y="504" width="26" height="140" fill="url(#darkwood)"/><rect x="930" y="504" width="26" height="140" fill="url(#darkwood)"/>'
            + lamp(1300, 70, 0.8))


def bg_gat():
    return (sky(True) + '<path d="M0 360 L400 200 L800 300 L1200 180 L1600 300 V420 H0 Z" fill="#2f3a40"/>'
            + '<rect y="380" width="1600" height="160" fill="#2a4a5a"/><path d="M0 400 Q400 380 800 400 T1600 395" stroke="#6a9ab0" stroke-width="4" fill="none"/>'
            + '<rect y="520" width="1600" height="380" fill="#9a968e"/><rect y="520" width="1600" height="30" fill="#7a766e"/>'
            + ''.join(f'<rect x="{k * 200}" y="490" width="16" height="40" fill="#333"/>' for k in range(9)) + '<rect y="486" width="1600" height="8" fill="#333"/>')


BACKGROUNDS = {k[3:]: v for k, v in globals().items() if k.startswith('bg_')}

PATHS = {'t_gator', 'to_gat', 'k_gator', 'g_ter', 'g_gat', 'ga_torony', 'ga_gator', 'g_kolonia', 'i_kolonia', 'k_igazg'}
# A főtér hat kijárata egyenletesen szétosztva, hogy a címkék telefonon se fedjék egymást.
EXIT_AREAS = {
    't_allomas': (2, 36, 14, 26), 't_torony': (36, 4, 14, 26), 't_gator': (84, 4, 14, 26),
    't_igazg': (84, 40, 14, 28), 't_fogado': (8, 68, 16, 28), 't_templom': (50, 68, 16, 28),
}
HOTSPOT_AREAS = {'hirdetotabla': (38, 40, 12, 24)}


def path_sign(x, y, w, h):
    """Kivezető út: a távolba futó földút és egy nyíl alakú útjelző tábla."""
    return (f'<polygon points="{x + w * 0.42},{y + h * 0.2} {x + w * 0.58},{y + h * 0.2} {x + w * 0.9},{y + h} {x + w * 0.1},{y + h}" fill="#5a4a38"/>'
            f'<path d="M{x + w / 2} {y + h * 0.3} V{y + h * 0.95}" stroke="#8a7a62" stroke-width="4" stroke-dasharray="10 10"/>'
            f'<rect x="{x + w * 0.16}" y="{y + h * 0.08}" width="10" height="{h * 0.8}" fill="url(#darkwood)"/>'
            f'<polygon points="{x + w * 0.05},{y + h * 0.1} {x + w * 0.72},{y + h * 0.1} {x + w * 0.9},{y + h * 0.2} {x + w * 0.72},{y + h * 0.3} {x + w * 0.05},{y + h * 0.3}" fill="url(#wood)" stroke="#1b0e06" stroke-width="3"/>')


# Szereplők megjelenése (kabát, haj, kalap…) – arc nélkül, hogy később festett képre cserélhetők legyenek.
NPC_STYLES = {
    'anna': {'coat': '#2f4a6a', 'hair': '#6a4a2a', 'long': True, 'dress': True, 'collar': True},
    'arato': {'coat': '#4a3a2a', 'hair': '#bdbdbd', 'mustache': True, 'apron': True},
    'szendrey': {'coat': '#1d1d22', 'hair': '#2a2a2a', 'hat': 'hat', 'mustache': True, 'collar': True},
    'kovacs': {'coat': '#4a5a3a', 'hair': '#5a4a3a', 'hat': 'cap', 'mustache': True},
    'balla': {'coat': '#3a3a3a', 'hair': '#2a1f1a', 'hat': 'cap', 'lamp': True},
    'terez': {'coat': '#7a2f3a', 'hair': '#3a2a1a', 'dress': True, 'apron': True, 'kerchief': '#a85a3a'},
    'hollosi': {'coat': '#2a3a2a', 'hair': '#2a2a2a', 'hat': 'shako', 'mustache': True},
    'vida': {'coat': '#111114', 'hair': '#9a9a9a', 'collar': True},
    'jolan': {'coat': '#6a5a8a', 'hair': '#3a2414', 'dress': True, 'kerchief': '#e0c060'},
    'fodor': {'coat': '#5a6a7a', 'hair': '#8a6a3a', 'collar': True},
}


def apply(locations, objects, npcs, out_dir):
    img = os.path.join(out_dir, 'images')
    all_states = {o['id']: [x['id'] for x in o['states']] for o in objects}
    for loc in locations:
        for e in loc['exits']:
            if e['id'] in EXIT_AREAS:
                x, y, w_, h_ = EXIT_AREAS[e['id']]
                e['area'] = {'type': 'rect', 'x': x, 'y': y, 'w': w_, 'h': h_}
        body = BACKGROUNDS[loc['id']]()
        for e in loc['exits']:
            x, y, w_, h_ = px(e['area'], W, H)
            body += path_sign(x, y, w_, h_) if e['id'] in PATHS else door(x, y, w_, h_)
        svg(os.path.join(img, f"{loc['id']}.svg"), W, H, body + vignette(W, H))
        loc['image'] = f"images/{loc['id']}.svg"
        for h in loc['hotspots']:
            if h['object'] in HOTSPOT_AREAS:
                x, y, w_, h_ = HOTSPOT_AREAS[h['object']]
                h['area'] = {'type': 'rect', 'x': x, 'y': y, 'w': w_, 'h': h_}
            x, y, w_, h_ = px(h['area'], W, H)
            w_, h_ = round(w_), round(h_)
            draw = SPRITES[h['object']]
            states = all_states[h['object']]
            bodies = {s: draw(w_, h_, s) for s in states}
            if len(set(bodies.values())) == 1:
                name = f"t_{h['object']}.svg"
                svg(os.path.join(img, name), w_, h_, bodies[states[0]])
                h['sprites'] = {'default': f'images/{name}'}
            else:
                h['sprites'] = {}
                for s, b in bodies.items():
                    name = f"t_{h['object']}_{s}.svg"
                    svg(os.path.join(img, name), w_, h_, b)
                    h['sprites'][s] = f'images/{name}'
    for n in npcs:
        name = f"alak_{n['id']}.svg"
        svg(os.path.join(img, name), 200, 480, standing(NPC_STYLES[n['id']]))
        n['portrait'] = f'images/{name}'


def cover(out_dir):
    """Borító felirat nélkül: a gát éjjel, fölötte a toronyóra – mutatói éjfél előtt egy perccel."""
    import math
    body = '<rect width="800" height="1200" fill="url(#nightsky)"/>'
    body += ''.join(f'<circle cx="{(k * 151) % 800}" cy="{(k * 67) % 600}" r="{1.5 + k % 2}" fill="#fff" opacity="0.7"/>' for k in range(90))
    body += '<path d="M0 640 L180 470 L330 580 L520 420 L800 560 V760 H0 Z" fill="#1d252b"/>'
    # Toronyóra.
    body += '<rect x="330" y="250" width="140" height="420" fill="#2a2620" stroke="#0e0c0a" stroke-width="6"/><polygon points="315,250 400,150 485,250" fill="#1a1612"/>'
    body += '<circle cx="400" cy="340" r="120" fill="url(#glow)"/><circle cx="400" cy="340" r="58" fill="#efe1b8" stroke="url(#brass)" stroke-width="10"/>'
    for k in range(12):
        a = math.radians(k * 30 - 90)
        body += f'<line x1="{400 + 46 * math.cos(a):.0f}" y1="{340 + 46 * math.sin(a):.0f}" x2="{400 + 52 * math.cos(a):.0f}" y2="{340 + 52 * math.sin(a):.0f}" stroke="#222" stroke-width="4"/>'
    body += '<line x1="400" y1="340" x2="398" y2="296" stroke="#111" stroke-width="5"/><line x1="400" y1="340" x2="396" y2="306" stroke="#111" stroke-width="8"/>'
    # Víztározó és a gát fala.
    body += '<rect y="740" width="800" height="120" fill="#1c3a48"/><path d="M0 760 Q200 744 400 760 T800 756" stroke="#5a8aa0" stroke-width="4" fill="none"/>'
    body += '<polygon points="0,850 800,850 800,1200 0,1200" fill="#7d7a72"/><rect y="850" width="800" height="26" fill="#5e5b55"/>'
    body += '<path d="M380 880 L360 960 L395 1030 L370 1120" stroke="#1d1d1d" stroke-width="5" fill="none"/>'
    body += ''.join(f'<rect x="{k * 100 + 30}" y="820" width="12" height="36" fill="#222"/>' for k in range(8))
    svg(os.path.join(out_dir, 'images', 'cover.svg'), 800, 1200, body)
