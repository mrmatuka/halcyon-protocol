# Az üvegház – kóddal rajzolt jelenetek és tárgyképek (V4.1).
# A uveghaz.py hívja: a helyszínek háttere SVG lesz, minden hotspot pontosan a saját területére rajzolt
# (állapotfüggő) tárgyképet kap. A kijáratok helyére ajtó / lépcső / létra kerül.
import math
import os

from svgart import (bust, candle, door, ladder, lamp, plant, px, room, stairs_down, svg, vignette, window)

W, H = 1600, 900


# ---------- Tárgyképek: (w, h, állapot) → SVG-törzs a doboz saját pixelméretében ----------
def s_holttest(w, h, st):
    return (f'<ellipse cx="{w / 2}" cy="{h * 0.62}" rx="{w * 0.46}" ry="{h * 0.3}" fill="#000" opacity="0.25"/>'
            f'<path d="M{w * 0.14} {h * 0.55} Q{w * 0.35} {h * 0.3} {w * 0.7} {h * 0.42} Q{w * 0.9} {h * 0.48} {w * 0.88} {h * 0.66} '
            f'Q{w * 0.6} {h * 0.8} {w * 0.2} {h * 0.72} Z" fill="#d9b8c4" stroke="#7b5867" stroke-width="5"/>'
            f'<path d="M{w * 0.3} {h * 0.45} Q{w * 0.5} {h * 0.62} {w * 0.75} {h * 0.5}" stroke="#a8879a" stroke-width="5" fill="none"/>'
            f'<circle cx="{w * 0.1}" cy="{h * 0.56}" r="{h * 0.13}" fill="#e6d3c6" stroke="#7b5867" stroke-width="4"/>'
            f'<path d="M{w * 0.03} {h * 0.5} Q{w * 0.08} {h * 0.36} {w * 0.17} {h * 0.47}" fill="#5a3a26"/>'
            f'<circle cx="{w * 0.08}" cy="{h * 0.6}" r="{h * 0.025}" fill="#8a6ea8"/>')


def s_ajtozar(w, h, st):
    """Az üvegház ajtajának feszítővassal feltört zárja (közeli kép az ajtókereten)."""
    return (f'<rect x="{w * 0.38}" y="0" width="{w * 0.24}" height="{h}" fill="#2b3a3f"/>'
            f'<rect x="{w * 0.18}" y="{h * 0.34}" width="{w * 0.64}" height="{h * 0.32}" rx="6" fill="url(#brass)" stroke="#5a3d10" stroke-width="4"/>'
            f'<circle cx="{w * 0.5}" cy="{h * 0.46}" r="{w * 0.07}" fill="#2a1b05"/><rect x="{w * 0.47}" y="{h * 0.46}" width="{w * 0.06}" height="{h * 0.1}" fill="#2a1b05"/>'
            f'<path d="M{w * 0.12} {h * 0.3} L{w * 0.3} {h * 0.42} L{w * 0.2} {h * 0.5} L{w * 0.36} {h * 0.6}" stroke="#fff" stroke-width="4" fill="none"/>'
            f'<path d="M{w * 0.7} {h * 0.62} L{w * 0.95} {h * 0.95}" stroke="#555" stroke-width="10" stroke-linecap="round"/>'
            f'<path d="M{w * 0.66} {h * 0.66} l-6 -12 l10 4" fill="#ddd"/>')


def s_ures_polc(w, h, st):
    shelf = f'<rect y="{h * 0.72}" width="{w}" height="{h * 0.08}" fill="url(#wood)"/><rect x="{w * 0.04}" y="{h * 0.78}" width="10" height="{h * 0.22}" fill="url(#wood)"/><rect x="{w * 0.94}" y="{h * 0.78}" width="10" height="{h * 0.22}" fill="url(#wood)"/>'
    pots = plant(w * 0.18, h * 0.6, 1.2, '#4f8a5a') + plant(w * 0.82, h * 0.6, 1.2, '#6a9a4a')
    empty = (f'<path d="M{w * 0.42} {h * 0.5} H{w * 0.58} L{w * 0.55} {h * 0.72} H{w * 0.45} Z" fill="#a0522d"/>'
             + ''.join(f'<circle cx="{w * (0.4 + k * 0.03)}" cy="{h * 0.7 - (k % 2) * 3}" r="4" fill="#3d2b1e"/>' for k in range(7)))
    return shelf + pots + empty


def s_gyuszuviragok(w, h, st):
    out = f'<rect y="{h * 0.8}" width="{w}" height="{h * 0.2}" fill="#3d2b1e"/>'
    for k in range(5):
        x = w * (0.1 + k * 0.2)
        if st == 'takaritva':
            out += f'<rect x="{x - 3}" y="{h * 0.62}" width="6" height="{h * 0.2}" fill="#4a6b3a"/><path d="M{x - 6} {h * 0.62} L{x + 6} {h * 0.6}" stroke="#d9cfa0" stroke-width="3"/>'
        else:
            out += f'<rect x="{x - 3}" y="{h * 0.15}" width="6" height="{h * 0.68}" fill="#4a6b3a"/>'
            out += ''.join(f'<ellipse cx="{x + (5 if j % 2 else -5)}" cy="{h * (0.2 + j * 0.09)}" rx="9" ry="13" fill="#9b4fb0" stroke="#5e2a6e" stroke-width="2"/>' for j in range(6))
    return out


def s_homero(w, h, st):
    return (f'<rect x="{w * 0.1}" y="{h * 0.05}" width="{w * 0.8}" height="{h * 0.9}" rx="8" fill="#efe5cf" stroke="#6b4026" stroke-width="5"/>'
            f'<rect x="{w * 0.3}" y="{h * 0.15}" width="8" height="{h * 0.6}" fill="#ccc"/><rect x="{w * 0.62}" y="{h * 0.15}" width="8" height="{h * 0.6}" fill="#ccc"/>'
            f'<rect x="{w * 0.3}" y="{h * 0.55}" width="8" height="{h * 0.2}" fill="#b5121b"/><rect x="{w * 0.62}" y="{h * 0.35}" width="8" height="{h * 0.4}" fill="#b5121b"/>'
            f'<rect x="{w * 0.27}" y="{h * 0.62}" width="14" height="5" fill="#1d4ed8"/><rect x="{w * 0.59}" y="{h * 0.3}" width="14" height="5" fill="#1d4ed8"/>')


def s_kazan(w, h, st):
    return (f'<rect x="{w * 0.12}" y="{h * 0.18}" width="{w * 0.76}" height="{h * 0.78}" rx="30" fill="url(#iron)" stroke="#111" stroke-width="6"/>'
            f'<rect x="{w * 0.4}" y="0" width="{w * 0.2}" height="{h * 0.2}" fill="url(#iron)"/>'
            f'<rect x="{w * 0.3}" y="{h * 0.5}" width="{w * 0.4}" height="{h * 0.28}" rx="8" fill="#1b1b1b" stroke="#777" stroke-width="5"/>'
            f'<rect x="{w * 0.34}" y="{h * 0.64}" width="{w * 0.32}" height="{h * 0.12}" fill="#5e5853"/>'
            f'<circle cx="{w * 0.5}" cy="{h * 0.34}" r="{w * 0.08}" fill="#efe5cf" stroke="url(#brass)" stroke-width="6"/>'
            f'<line x1="{w * 0.5}" y1="{h * 0.34}" x2="{w * 0.46}" y2="{h * 0.3}" stroke="#b5121b" stroke-width="4"/>'
            + ''.join(f'<circle cx="{w * (0.18 + k * 0.064)}" cy="{h * 0.22}" r="5" fill="#191a1c"/>' for k in range(11)))


def s_kazannaplo(w, h, st):
    return (f'<circle cx="{w / 2}" cy="{h * 0.08}" r="5" fill="#333"/>'
            f'<rect x="{w * 0.2}" y="{h * 0.14}" width="{w * 0.6}" height="{h * 0.8}" fill="#c9b37a" stroke="#5a4a2a" stroke-width="4" transform="rotate(4 {w / 2} {h / 2})"/>'
            f'<path d="M{w * 0.3} {h * 0.35}H{w * 0.7}M{w * 0.3} {h * 0.5}H{w * 0.66}M{w * 0.3} {h * 0.65}H{w * 0.6}" stroke="#5a4a2a" stroke-width="3"/>'
            f'<ellipse cx="{w * 0.6}" cy="{h * 0.78}" rx="12" ry="8" fill="#6b5a3a" opacity="0.5"/>')


def s_hatso_ajto(w, h, st):
    return door(6, 6, w - 12, h - 12, iron=True)


def s_ho_nyomok(w, h, st):
    out = f'<ellipse cx="{w / 2}" cy="{h / 2}" rx="{w / 2}" ry="{h / 2}" fill="url(#snow)"/>'
    out += f'<path d="M{w * 0.05} {h * 0.55} Q{w * 0.5} {h * 0.35} {w * 0.95} {h * 0.5}" stroke="#7d6a55" stroke-width="{h * 0.12}" fill="none" opacity="0.55"/>'
    for k in range(9):
        x = w * (0.1 + k * 0.09)
        y = h * (0.62 if k % 2 else 0.3)
        out += f'<ellipse cx="{x}" cy="{y}" rx="16" ry="9" fill="#8c98a6"/>'
    out += ''.join(f'<ellipse cx="{w * (0.2 + k * 0.17)}" cy="{h * 0.78}" rx="26" ry="10" fill="#6d5a45" opacity="0.6"/>' for k in range(4))
    return out


def s_szemetes(w, h, st):
    return (f'<rect x="{w * 0.2}" y="{h * 0.25}" width="{w * 0.6}" height="{h * 0.7}" rx="8" fill="url(#silver)" stroke="#444" stroke-width="4"/>'
            f'<path d="M{w * 0.15} {h * 0.25} Q{w / 2} {h * 0.05} {w * 0.85} {h * 0.25} Z" fill="url(#silver)" stroke="#444" stroke-width="4"/>'
            + ''.join(f'<line x1="{w * (0.3 + k * 0.13)}" y1="{h * 0.32}" x2="{w * (0.3 + k * 0.13)}" y2="{h * 0.88}" stroke="#777" stroke-width="3"/>' for k in range(4))
            + f'<path d="M{w * 0.2} {h * 0.25} Q{w / 2} {h * 0.18} {w * 0.8} {h * 0.25}" stroke="#fff" stroke-width="6" fill="none"/>')


def s_falioras(w, h, st):
    r = w * 0.3
    return (f'<rect x="{w * 0.12}" y="{h * 0.04}" width="{w * 0.76}" height="{h * 0.94}" fill="url(#darkwood)" stroke="#120904" stroke-width="4"/>'
            f'<circle cx="{w / 2}" cy="{h * 0.04 + r + 8}" r="{r}" fill="#efe5cf" stroke="url(#brass)" stroke-width="5"/>'
            f'<line x1="{w / 2}" y1="{h * 0.04 + r + 8}" x2="{w / 2}" y2="{h * 0.04 + 14}" stroke="#111" stroke-width="3"/>'
            f'<rect x="{w * 0.3}" y="{h * 0.45}" width="{w * 0.4}" height="{h * 0.45}" rx="6" fill="#1a0e06"/>'
            f'<line x1="{w / 2}" y1="{h * 0.47}" x2="{w / 2}" y2="{h * 0.78}" stroke="url(#brass)" stroke-width="3"/><circle cx="{w / 2}" cy="{h * 0.8}" r="{w * 0.1}" fill="url(#brass)"/>')


def s_mimozas_vaza(w, h, st):
    out = f'<rect x="0" y="{h * 0.78}" width="{w}" height="{h * 0.22}" fill="url(#wood)"/>'
    out += f'<path d="M{w * 0.38} {h * 0.78} Q{w * 0.3} {h * 0.55} {w * 0.42} {h * 0.45} H{w * 0.58} Q{w * 0.7} {h * 0.55} {w * 0.62} {h * 0.78} Z" fill="#3a6ea5" stroke="#1f3d5c" stroke-width="3"/>'
    for k in range(26):
        a = k * 2.4
        r = (k % 5) * 0.06 + 0.1
        out += f'<circle cx="{w * (0.5 + math.cos(a) * r)}" cy="{h * (0.28 + math.sin(a) * r * 0.9)}" r="{w * 0.035}" fill="#f2c714" stroke="#b58e00" stroke-width="1"/>'
    return out


def s_ejjeliszekreny(w, h, st):
    return (f'<rect x="{w * 0.1}" y="{h * 0.45}" width="{w * 0.8}" height="{h * 0.55}" fill="url(#wood)" stroke="#1b0e06" stroke-width="4"/>'
            f'<rect x="{w * 0.18}" y="{h * 0.55}" width="{w * 0.64}" height="{h * 0.16}" fill="url(#darkwood)"/>'
            + lamp(w * 0.28, h * 0.22, 0.6)
            + f'<rect x="{w * 0.48}" y="{h * 0.38}" width="{w * 0.24}" height="{h * 0.07}" fill="#7a1f2b"/>'
            f'<rect x="{w * 0.76}" y="{h * 0.24}" width="{w * 0.08}" height="{h * 0.21}" rx="3" fill="#6b3d1f" opacity="0.85"/>'
            f'<rect x="{w * 0.6}" y="{h * 0.43}" width="{w * 0.2}" height="4" fill="url(#silver)"/>')


def s_agy(w, h, st):
    return (f'<rect x="0" y="{h * 0.1}" width="{w * 0.08}" height="{h * 0.85}" fill="url(#darkwood)"/>'
            f'<rect x="{w * 0.04}" y="{h * 0.4}" width="{w * 0.92}" height="{h * 0.4}" rx="10" fill="#efe7d6" stroke="#5a4a32" stroke-width="4"/>'
            f'<path d="M{w * 0.2} {h * 0.42} Q{w * 0.5} {h * 0.2} {w * 0.95} {h * 0.42} L{w * 0.95} {h * 0.62} Q{w * 0.6} {h * 0.5} {w * 0.25} {h * 0.62} Z" fill="#8a4a5a" stroke="#4a2530" stroke-width="3"/>'
            f'<rect x="{w * 0.04}" y="{h * 0.8}" width="{w * 0.92}" height="{h * 0.08}" fill="url(#darkwood)"/>'
            f'<rect x="{w * 0.62}" y="{h * 0.84}" width="{w * 0.2}" height="{h * 0.13}" rx="14" fill="#fff" stroke="#bbb" stroke-width="3" transform="rotate(-8 {w * 0.72} {h * 0.9})"/>')


def s_szonyeg(w, h, st):
    return (f'<rect x="2" y="2" width="{w - 4}" height="{h - 4}" rx="6" fill="#7a1f2b" stroke="#3a0d14" stroke-width="5"/>'
            f'<rect x="{w * 0.05}" y="{h * 0.16}" width="{w * 0.9}" height="{h * 0.68}" fill="none" stroke="#d9a441" stroke-width="4"/>'
            f'<ellipse cx="{w / 2}" cy="{h / 2}" rx="{w * 0.16}" ry="{h * 0.24}" fill="#a3343f"/>'
            f'<path d="M{w * 0.66} {h * 0.3} q14 10 4 22 q-10 10 6 18" stroke="#4a1a10" stroke-width="5" fill="none" opacity="0.7"/>')


def s_iroasztal(w, h, st):
    return (f'<rect x="0" y="{h * 0.35}" width="{w}" height="{h * 0.14}" fill="url(#wood)" stroke="#1b0e06" stroke-width="4"/>'
            f'<rect x="{w * 0.03}" y="{h * 0.49}" width="{w * 0.28}" height="{h * 0.51}" fill="url(#darkwood)"/><rect x="{w * 0.69}" y="{h * 0.49}" width="{w * 0.28}" height="{h * 0.51}" fill="url(#darkwood)"/>'
            f'<rect x="{w * 0.2}" y="{h * 0.2}" width="{w * 0.22}" height="{h * 0.16}" fill="#efe5cf" transform="rotate(-5 {w * 0.3} {h * 0.28})"/>'
            f'<rect x="{w * 0.24}" y="{h * 0.24}" width="{w * 0.22}" height="{h * 0.12}" fill="#f6f0df"/>'
            f'<rect x="{w * 0.55}" y="{h * 0.3}" width="{w * 0.18}" height="5" fill="#111" transform="rotate(-12 {w * 0.64} {h * 0.3})"/>'
            + lamp(w * 0.85, h * 0.12, 0.5))


def s_papucs(w, h, st):
    out = ''.join(f'<rect x="{w * (0.05 + k * 0.1)}" y="{h * 0.3}" width="{w * 0.07}" height="{h * 0.65}" rx="6" fill="url(#silver)"/>' for k in range(9))
    out += f'<rect x="{w * 0.05}" y="{h * 0.3}" width="{w * 0.85}" height="8" fill="#999"/>'
    out += ''.join(f'<path d="M{w * x} {h * 0.32} q{w * 0.15} -{h * 0.3} {w * 0.3} 0 z" fill="#7a4a26" stroke="#3a210f" stroke-width="3"/>' for x in (0.12, 0.5))
    return out


def s_eskuvoi_foto(w, h, st):
    frame = f'<rect x="4" y="4" width="{w - 8}" height="{h - 8}" fill="url(#silver)" stroke="#555" stroke-width="3"/>'
    if st == 'megforditva':
        return (frame + f'<rect x="{w * 0.1}" y="{h * 0.12}" width="{w * 0.8}" height="{h * 0.76}" fill="#c9b37a"/>'
                f'<path d="M{w * 0.2} {h * 0.4} H{w * 0.8} M{w * 0.2} {h * 0.55} H{w * 0.7}" stroke="#3a2a1a" stroke-width="3"/>'
                f'<text x="{w / 2}" y="{h * 0.33}" font-family="Georgia" font-size="{h * 0.11}" text-anchor="middle" fill="#3a2a1a">Á. &amp; I.</text>')
    return (frame + f'<rect x="{w * 0.1}" y="{h * 0.12}" width="{w * 0.8}" height="{h * 0.76}" fill="#c8bfae"/>'
            f'<circle cx="{w * 0.38}" cy="{h * 0.38}" r="{h * 0.1}" fill="#7a6a58"/><path d="M{w * 0.26} {h * 0.88} Q{w * 0.38} {h * 0.42} {w * 0.5} {h * 0.88}" fill="#f6f0df"/>'
            f'<circle cx="{w * 0.62}" cy="{h * 0.34}" r="{h * 0.1}" fill="#6a5a48"/><path d="M{w * 0.5} {h * 0.88} Q{w * 0.62} {h * 0.4} {w * 0.74} {h * 0.88}" fill="#2c2c2c"/>'
            f'<path d="M{w * 0.57} {h * 0.42} q{w * 0.05} 6 {w * 0.1} 0" stroke="#222" stroke-width="3" fill="none"/>')


def s_pancelszekreny(w, h, st):
    return (f'<rect x="4" y="4" width="{w - 8}" height="{h - 8}" rx="8" fill="#2a2d31"/><rect x="{w * 0.12}" y="{h * 0.12}" width="{w * 0.76}" height="{h * 0.76}" fill="#0d0e10"/>'
            f'<rect x="{w * 0.2}" y="{h * 0.6}" width="{w * 0.4}" height="{h * 0.12}" fill="#efe5cf"/><rect x="{w * 0.22}" y="{h * 0.52}" width="{w * 0.36}" height="{h * 0.1}" fill="#c9b37a"/>'
            f'<polygon points="{w},0 {w * 1.0},{h} {w * 0.84},{h * 0.9} {w * 0.84},{h * 0.1}" fill="#555b61"/>')


def s_uvegszekreny(w, h, st):
    out = f'<rect x="4" y="4" width="{w - 8}" height="{h - 8}" fill="url(#darkwood)" stroke="#120904" stroke-width="6"/>'
    for k in range(4):
        y = h * (0.12 + k * 0.21)
        out += f'<rect x="{w * 0.06}" y="{y + h * 0.17}" width="{w * 0.88}" height="8" fill="#26150b"/>'
        out += ''.join(f'<rect x="{w * (0.08 + j * 0.07)}" y="{y + (j % 3) * 4}" width="{w * 0.055}" height="{h * 0.17 - (j % 3) * 4}" fill="{["#7a1f2b", "#2f4a46", "#3a3354", "#6b4026"][(j + k) % 4]}"/>' for j in range(12))
    out += f'<rect x="{w * 0.65}" y="{h * 0.55}" width="{w * 0.08}" height="{h * 0.1}" fill="#c0262f"/>'
    if st == 'nyitva':
        out += f'<polygon points="4,4 {w * 0.3},{h * 0.06} {w * 0.3},{h * 0.94} 4,{h - 4}" fill="url(#glass)" stroke="url(#brass)" stroke-width="5"/>'
    else:
        out += f'<rect x="{w * 0.05}" y="{h * 0.04}" width="{w * 0.9}" height="{h * 0.92}" fill="url(#glass)" stroke="url(#brass)" stroke-width="5"/>'
        out += f'<rect x="{w * 0.44}" y="{h * 0.46}" width="{w * 0.12}" height="{h * 0.1}" rx="4" fill="url(#brass)"/>'
        out += ''.join(f'<rect x="{w * (0.452 + k * 0.026)}" y="{h * 0.49}" width="{w * 0.02}" height="{h * 0.04}" fill="#222"/>' for k in range(4))
    return out


def s_herbarium(w, h, st):
    return (f'<rect x="0" y="{h * 0.6}" width="{w}" height="{h * 0.4}" fill="url(#wood)"/>'
            f'<rect x="{w * 0.12}" y="{h * 0.2}" width="{w * 0.76}" height="{h * 0.44}" fill="#3c5c3a" stroke="#1f2f1e" stroke-width="5"/>'
            f'<rect x="{w * 0.18}" y="{h * 0.24}" width="{w * 0.64}" height="{h * 0.36}" fill="#efe5cf"/>'
            f'<path d="M{w * 0.5} {h * 0.58} V{h * 0.3}" stroke="#4a6b3a" stroke-width="3"/>'
            + ''.join(f'<ellipse cx="{w * (0.5 + (0.05 if k % 2 else -0.05))}" cy="{h * (0.32 + k * 0.05)}" rx="{w * 0.04}" ry="6" fill="#7f5a9a"/>' for k in range(5)))


def s_portre(w, h, st):
    legs = f'<path d="M{w * 0.2} {h} L{w * 0.45} {h * 0.05} L{w * 0.55} {h * 0.05} L{w * 0.8} {h}" stroke="url(#wood)" stroke-width="12" fill="none"/>'
    if st == 'megforditva':
        return legs + (f'<rect x="{w * 0.18}" y="{h * 0.1}" width="{w * 0.64}" height="{h * 0.62}" fill="#d8c9a6" stroke="#6b4026" stroke-width="8"/>'
                       f'<path d="M{w * 0.18} {h * 0.41}H{w * 0.82}M{w * 0.5} {h * 0.1}V{h * 0.72}" stroke="#6b4026" stroke-width="6"/>'
                       f'<text x="{w * 0.34}" y="{h * 0.3}" font-family="Georgia" font-size="{h * 0.05}" fill="#3a2a1a">L. V. 19..</text>')
    return legs + (f'<rect x="{w * 0.18}" y="{h * 0.1}" width="{w * 0.64}" height="{h * 0.62}" fill="#efe5cf" stroke="#6b4026" stroke-width="8"/>'
                   f'<rect x="{w * 0.22}" y="{h * 0.14}" width="{w * 0.56}" height="{h * 0.54}" fill="#5b6b5a"/>'
                   f'<ellipse cx="{w * 0.5}" cy="{h * 0.33}" rx="{w * 0.1}" ry="{h * 0.1}" fill="#e3c7a6"/>'
                   f'<path d="M{w * 0.38} {h * 0.3} Q{w * 0.5} {h * 0.12} {w * 0.62} {h * 0.3}" fill="#6a4a2a"/>'
                   f'<path d="M{w * 0.3} {h * 0.68} Q{w * 0.5} {h * 0.4} {w * 0.7} {h * 0.68}" fill="#7a2f3a"/>'
                   f'<rect x="{w * 0.62}" y="{h * 0.2}" width="{w * 0.16}" height="{h * 0.48}" fill="#efe5cf" opacity="0.8"/>')


def s_kave(w, h, st):
    return (f'<rect x="0" y="{h * 0.7}" width="{w}" height="{h * 0.3}" fill="#e8e0cc"/>'
            + ''.join(f'<path d="M{w * x} {h * 0.35} H{w * (x + 0.22)} L{w * (x + 0.19)} {h * 0.7} H{w * (x + 0.03)} Z" fill="#fff" stroke="#888" stroke-width="3"/>'
                      f'<path d="M{w * (x + 0.22)} {h * 0.42} q{w * 0.08} 4 0 {h * 0.16}" stroke="#888" stroke-width="3" fill="none"/>' for x in (0.15, 0.55))
            + f'<path d="M{w * 0.6} {h * 0.36} q{w * 0.04} -6 {w * 0.08} 0" stroke="#c1121f" stroke-width="5" fill="none"/>')


def s_fiok(w, h, st):
    out = f'<rect width="{w}" height="{h}" fill="url(#wood)" stroke="#1b0e06" stroke-width="5"/>'
    if st == 'nyitva':
        out += (f'<rect x="{w * 0.08}" y="{h * 0.3}" width="{w * 0.84}" height="{h * 0.5}" fill="url(#darkwood)" stroke="#1b0e06" stroke-width="4"/>'
                f'<rect x="{w * 0.2}" y="{h * 0.36}" width="{w * 0.4}" height="{h * 0.3}" fill="#efe5cf" transform="rotate(-6 {w * 0.4} {h * 0.5})"/>')
    else:
        out += f'<rect x="{w * 0.12}" y="{h * 0.3}" width="{w * 0.76}" height="{h * 0.4}" rx="4" fill="url(#darkwood)" stroke="#1b0e06" stroke-width="4"/><circle cx="{w / 2}" cy="{h / 2}" r="8" fill="url(#brass)"/>'
    return out


def s_borbely_cipo(w, h, st):
    return ''.join(f'<path d="M{w * x} {h * 0.75} Q{w * x} {h * 0.35} {w * (x + 0.15)} {h * 0.35} L{w * (x + 0.38)} {h * 0.6} Q{w * (x + 0.42)} {h * 0.75} {w * (x + 0.38)} {h * 0.8} H{w * x} Z" fill="#3b1f10" stroke="#120904" stroke-width="3"/>'
                   f'<path d="M{w * (x + 0.05)} {h * 0.42} l{w * 0.12} {h * 0.12}" stroke="#c9a46a" stroke-width="3"/>' for x in (0.06, 0.52))


def s_borond(w, h, st):
    if st == 'nyitva':
        return (f'<rect x="{w * 0.05}" y="{h * 0.5}" width="{w * 0.9}" height="{h * 0.45}" rx="10" fill="#6b4026" stroke="#2a170c" stroke-width="5"/>'
                f'<rect x="{w * 0.1}" y="{h * 0.55}" width="{w * 0.8}" height="{h * 0.2}" fill="#d9cfb8"/>'
                f'<rect x="{w * 0.05}" y="{h * 0.05}" width="{w * 0.9}" height="{h * 0.45}" rx="10" fill="#7a4a2a" stroke="#2a170c" stroke-width="5"/>'
                f'<rect x="{w * 0.3}" y="{h * 0.58}" width="{w * 0.3}" height="{h * 0.12}" fill="#efe5cf"/>')
    return (f'<rect x="{w * 0.05}" y="{h * 0.25}" width="{w * 0.9}" height="{h * 0.7}" rx="12" fill="#6b4026" stroke="#2a170c" stroke-width="5"/>'
            f'<path d="M{w * 0.38} {h * 0.25} V{h * 0.12} H{w * 0.62} V{h * 0.25}" stroke="#2a170c" stroke-width="8" fill="none"/>'
            f'<rect x="{w * 0.05}" y="{h * 0.5}" width="{w * 0.9}" height="8" fill="#3a210f"/>'
            f'<rect x="{w * 0.46}" y="{h * 0.45}" width="{w * 0.08}" height="{h * 0.14}" rx="3" fill="url(#brass)"/>')


def s_orvosi_taska(w, h, st):
    return (f'<path d="M{w * 0.1} {h * 0.95} L{w * 0.16} {h * 0.35} Q{w / 2} {h * 0.2} {w * 0.84} {h * 0.35} L{w * 0.9} {h * 0.95} Z" fill="#161616" stroke="#000" stroke-width="4"/>'
            f'<path d="M{w * 0.35} {h * 0.3} Q{w / 2} {h * 0.02} {w * 0.65} {h * 0.3}" stroke="#161616" stroke-width="10" fill="none"/>'
            f'<rect x="{w * 0.15}" y="{h * 0.36}" width="{w * 0.7}" height="6" fill="url(#silver)"/>')


def s_receptkonyv(w, h, st):
    return (f'<rect x="0" y="{h * 0.8}" width="{w}" height="{h * 0.2}" fill="url(#wood)"/>'
            f'<rect x="{w * 0.25}" y="{h * 0.2}" width="{w * 0.5}" height="{h * 0.6}" rx="4" fill="#4a1f12" stroke="#1b0b05" stroke-width="4"/>'
            f'<rect x="{w * 0.3}" y="{h * 0.35}" width="{w * 0.4}" height="{h * 0.12}" fill="url(#brass)"/>')


def s_teas_talca(w, h, st):
    return (f'<ellipse cx="{w / 2}" cy="{h * 0.7}" rx="{w * 0.46}" ry="{h * 0.25}" fill="url(#silver)" stroke="#666" stroke-width="4"/>'
            + ''.join(f'<ellipse cx="{w * x}" cy="{h * 0.6}" rx="{w * 0.1}" ry="{h * 0.08}" fill="#fff" stroke="#999" stroke-width="3"/><ellipse cx="{w * x}" cy="{h * 0.58}" rx="{w * 0.07}" ry="{h * 0.04}" fill="#8a5a2a"/>' for x in (0.3, 0.56))
            + f'<rect x="{w * 0.68}" y="{h * 0.55}" width="{w * 0.18}" height="{h * 0.2}" fill="#f6f0df" transform="rotate(10 {w * 0.77} {h * 0.65})"/>')


def s_kandallo(w, h, st):
    out = (f'<rect width="{w}" height="{h}" fill="#7a6e62" stroke="#3a332d" stroke-width="6"/><rect y="0" width="{w}" height="{h * 0.12}" fill="#8f8377"/>'
           f'<path d="M{w * 0.15} {h} V{h * 0.42} Q{w / 2} {h * 0.2} {w * 0.85} {h * 0.42} V{h} Z" fill="#120d0a"/>'
           f'<path d="M{w * 0.3} {h} Q{w * 0.4} {h * 0.78} {w / 2} {h * 0.88} Q{w * 0.6} {h * 0.75} {w * 0.7} {h} Z" fill="#3a3330"/>')
    if st == 'egett':
        out += f'<ellipse cx="{w / 2}" cy="{h * 0.9}" rx="{w * 0.26}" ry="{h * 0.1}" fill="url(#fire)"/><rect x="{w * 0.38}" y="{h * 0.84}" width="{w * 0.16}" height="{h * 0.07}" fill="#2a2420" transform="rotate(-8 {w * 0.46} {h * 0.88})"/>'
    else:
        out += f'<rect x="{w * 0.4}" y="{h * 0.84}" width="{w * 0.18}" height="{h * 0.08}" fill="#efe5cf" transform="rotate(8 {w * 0.49} {h * 0.88})"/>'
    return out


def s_kulcstarto(w, h, st):
    out = f'<rect x="{w * 0.06}" y="{h * 0.1}" width="{w * 0.88}" height="{h * 0.8}" rx="6" fill="url(#wood)" stroke="#1b0e06" stroke-width="4"/>'
    for k in range(4):
        x = w * (0.2 + k * 0.2)
        out += f'<circle cx="{x}" cy="{h * 0.25}" r="5" fill="url(#brass)"/>'
        if st != 'ures' or k == 3:
            out += f'<line x1="{x}" y1="{h * 0.25}" x2="{x}" y2="{h * 0.5}" stroke="#999" stroke-width="3"/><circle cx="{x}" cy="{h * 0.55}" r="{w * 0.05}" fill="none" stroke="url(#brass)" stroke-width="5"/><rect x="{x - 3}" y="{h * 0.6}" width="6" height="{h * 0.2}" fill="url(#brass)"/>'
    return out


SPRITES = {k[2:]: v for k, v in globals().items() if k.startswith('s_')}


# ---------- Hátterek ----------
def bg_uveghaz():
    return ('<rect width="1600" height="900" fill="url(#panes)"/><rect width="1600" height="900" fill="#9fc3d1" opacity="0.18"/>'
            '<path d="M0 0 L800 -60 L1600 0" stroke="#2b3a3f" stroke-width="14" fill="none"/>'
            '<rect y="600" width="1600" height="300" fill="url(#flags)"/>'
            + ''.join(plant(x, 590, 1.6, c) for x, c in ((700, '#3f7a4a'), (1180, '#4f8a5a'), (1450, '#2f6a3a')))
            + '<rect x="560" y="140" width="10" height="460" fill="#2b3a3f"/><rect x="1040" y="140" width="10" height="460" fill="#2b3a3f"/>'
            + ''.join(f'<path d="M{x} 40 l12 20 l-12 20" stroke="#fff" stroke-width="3" fill="none" opacity="0.5"/>' for x in range(80, 1600, 210)))


def bg_kazanhaz():
    return (room(W, H, 'url(#bricks)', 'url(#flags)', 640)
            + '<path d="M760 0 V160 H900 V0" stroke="url(#iron)" stroke-width="30" fill="none"/>'
            + '<rect x="250" y="440" width="220" height="200" fill="#3a2a1a"/>' + ''.join(f'<rect x="{260 + k * 50}" y="{450 + (k % 2) * 30}" width="40" height="150" fill="#5a3a1f"/>' for k in range(4))
            + lamp(560, 70, 0.9))


def bg_kert():
    return ('<rect width="1600" height="900" fill="url(#nightsky)"/>'
            + ''.join(f'<circle cx="{(k * 97) % 1600}" cy="{(k * 61) % 520}" r="{2 + k % 3}" fill="#fff" opacity="0.8"/>' for k in range(70))
            + '<rect x="0" y="120" width="380" height="560" fill="url(#bricks)"/><polygon points="0,120 380,120 330,60 0,60" fill="#3a2a22"/>'
            + '<path d="M0 560 Q400 520 800 560 T1600 540 V900 H0 Z" fill="url(#snow)"/>'
            + ''.join(f'<path d="M{x} 560 l40 -180 l40 180 Z" fill="#1f3a2f"/><rect x="{x + 34}" y="560" width="12" height="40" fill="#3a2a1a"/>' for x in (520, 1080, 1340))
            + window(120, 240, 160, 150, 'url(#glow)', False))


def bg_folyoso():
    return (room(W, H, 'url(#stripes)', 'url(#planks)', 640)
            + '<rect x="0" y="560" width="1600" height="80" fill="#2f2a26" opacity="0.4"/>'
            + '<path d="M0 640 L1600 640" stroke="#7a1f2b" stroke-width="40"/>' + lamp(1120, 60, 0.8) + lamp(330, 60, 0.8))


def bg_haloszoba():
    return room(W, H, 'url(#paper)') + window(560, 90, 220, 260) + '<rect x="1040" y="160" width="160" height="200" fill="url(#brass)"/><rect x="1056" y="176" width="128" height="168" fill="#9fb7c0"/>'


def bg_dolgozoszoba():
    return (room(W, H, 'url(#paper2)')
            + '<rect x="1250" y="80" width="230" height="520" fill="url(#darkwood)"/>' + ''.join(f'<rect x="1250" y="{160 + k * 110}" width="230" height="10" fill="#26150b"/>' for k in range(4))
            + window(470, 110, 200, 220))


def bg_konyvtar():
    return (room(W, H, 'url(#paper4)')
            + ''.join(f'<rect x="{x}" y="70" width="160" height="540" fill="url(#darkwood)"/>' + ''.join(f'<rect x="{x}" y="{150 + k * 110}" width="160" height="10" fill="#26150b"/>' for k in range(5)) for x in (850, 1050))
            + '<rect x="900" y="470" width="420" height="30" fill="url(#wood)"/>' + candle(1180, 400))


def bg_muterem():
    return ('<rect width="1600" height="900" fill="#d8cdb6"/><polygon points="0,0 1600,0 1600,220 800,40 0,220" fill="#a8916a"/>'
            '<rect y="620" width="1600" height="280" fill="url(#planks)"/>' + window(1080, 300, 300, 260, 'url(#nightsky)')
            + ''.join(f'<rect x="{180 + k * 70}" y="{320 + (k % 3) * 20}" width="60" height="{260 - (k % 3) * 20}" fill="#efe5cf" stroke="#8a7a5a" stroke-width="3"/>' for k in range(3)))


def bg_vendegszarny():
    return room(W, H, 'url(#paper3)') + window(520, 100, 200, 240) + '<rect x="900" y="380" width="380" height="200" rx="14" fill="#e8dfc9" stroke="#5a4a32" stroke-width="5"/><rect x="900" y="470" width="380" height="110" fill="#2f4a46"/>' + '<rect x="1080" y="420" width="260" height="30" fill="url(#wood)"/>'


def bg_konyha():
    return (room(W, H, 'url(#tiles)', 'url(#flags)')
            + '<rect x="300" y="420" width="560" height="40" fill="url(#wood)"/><rect x="320" y="460" width="30" height="160" fill="url(#darkwood)"/><rect x="810" y="460" width="30" height="160" fill="url(#darkwood)"/>'
            + ''.join(f'<circle cx="{360 + k * 90}" cy="200" r="34" fill="url(#iron)" stroke="#111" stroke-width="4"/><rect x="{356 + k * 90}" y="120" width="8" height="50" fill="#333"/>' for k in range(4))
            + window(1320, 110, 200, 220))


BACKGROUNDS = {k[3:]: v for k, v in globals().items() if k.startswith('bg_')}

# A folyosó kijáratai széthúzva, hogy a címkék telefonon se takarják egymást.
FOLYOSO_AREAS = {
    'f_halo': (2, 8, 14, 36), 'f_dolg': (18, 46, 14, 36), 'f_konyv': (38, 8, 14, 36),
    'f_mut': (66, 2, 12, 26), 'f_vend': (82, 26, 16, 40), 'f_uveg': (40, 76, 14, 20), 'f_konyha': (80, 76, 16, 20),
}
# Tárgyak, amelyek a széthúzott kijáratok miatt új helyre kerülnek.
HOTSPOT_AREAS = {'falioras': (55, 38, 8, 26)}
STAIRS = {'f_uveg', 'f_konyha'}
LADDER = {'f_mut'}
GLASS = {'k_uveg', 'u_haz'}
IRON = {'u_kazan', 'k_kert', 'kert_k'}


def apply(locations, objects, out_dir):
    """A helyszínek képét SVG-re cseréli, a hotspotok sprite-ot kapnak. A helyszíneket helyben módosítja."""
    img = os.path.join(out_dir, 'images')
    states = {o['id']: [s['id'] for s in o['states']] for o in objects}
    for loc in locations:
        for e in loc['exits']:
            if e['id'] in FOLYOSO_AREAS:
                x, y, w_, h_ = FOLYOSO_AREAS[e['id']]
                e['area'] = {'type': 'rect', 'x': x, 'y': y, 'w': w_, 'h': h_}
        body = BACKGROUNDS[loc['id']]()
        for e in loc['exits']:
            if e['id'] == 'hallba':
                continue
            x, y, w_, h_ = px(e['area'], W, H)
            if e['id'] in STAIRS:
                body += stairs_down(x, y, w_, h_)
            elif e['id'] in LADDER:
                body += ladder(x, y, w_, h_)
            else:
                body += door(x, y, w_, h_, glass=e['id'] in GLASS, iron=e['id'] in IRON)
        svg(os.path.join(img, f"{loc['id']}.svg"), W, H, body + vignette(W, H))
        loc['image'] = f"images/{loc['id']}.svg"
        for h in loc['hotspots']:
            if h['object'] in HOTSPOT_AREAS:
                x, y, w_, h_ = HOTSPOT_AREAS[h['object']]
                h['area'] = {'type': 'rect', 'x': x, 'y': y, 'w': w_, 'h': h_}
            x, y, w_, h_ = px(h['area'], W, H)
            w_, h_ = round(w_), round(h_)
            draw = SPRITES[h['object']]
            obj_states = states[h['object']]
            sprites = {}
            bodies = {s: draw(w_, h_, s) for s in obj_states}
            if len(set(bodies.values())) == 1:
                name = f"t_{h['object']}.svg"
                svg(os.path.join(img, name), w_, h_, bodies[obj_states[0]])
                sprites['default'] = f'images/{name}'
            else:
                for s, b in bodies.items():
                    name = f"t_{h['object']}_{s}.svg"
                    svg(os.path.join(img, name), w_, h_, b)
                    sprites[s] = f'images/{name}'
            h['sprites'] = sprites


# A gyanúsítottak mellképe a polaroidokon (arcvonások nélkül; később festett portréra cserélhető).
BUSTS = {
    'gaspar': {'coat': '#1d1d22', 'hair': '#3a3a3a', 'mustache': True, 'bg': '#5a6a7a'},
    'fekete': {'coat': '#2a2a2a', 'hair': '#8a8a8a', 'glasses': True, 'mustache': True, 'bg': '#6a6a5a'},
    'lenke': {'coat': '#7a2f3a', 'hair': '#6a4a2a', 'long': True, 'collar': False, 'bg': '#8a7a5a'},
    'marosi': {'coat': '#4a5a3a', 'hair': '#5a4a3a', 'hat': 'cap', 'collar': False, 'bg': '#5a6a4a'},
    'hanna': {'coat': '#1f2a3a', 'hair': '#3a2414', 'bun': True, 'hat': 'cap_apron', 'bg': '#7a6a6a'},
    'borbely': {'coat': '#5a4a2a', 'hair': '#c9b37a', 'hat': 'hat', 'bg': '#4a4a5a'},
}


def portraits(persons, out_dir):
    for p in persons:
        name = f"arc_{p['id']}.svg"
        svg(os.path.join(out_dir, 'images', name), 400, 400, bust(BUSTS[p['id']]))
        p['portrait'] = f'images/{name}'


def cover(out_dir):
    """Borító felirat nélkül (a cím a kártyán van): éjszakai üvegház a hóban, bent egyetlen lila orchidea."""
    import math
    W2, H2 = 800, 1200
    body = '<rect width="800" height="1200" fill="#0c1614"/>'
    body += '<radialGradient id="cg" cx="0.5" cy="0.52" r="0.5"><stop offset="0" stop-color="#e8d9a0" stop-opacity="0.55"/><stop offset="1" stop-color="#e8d9a0" stop-opacity="0"/></radialGradient>'
    body += ''.join(f'<circle cx="{(k * 137) % 800}" cy="{(k * 89) % 1200}" r="{1.5 + k % 3}" fill="#fff" opacity="{0.35 + (k % 5) * 0.1}"/>' for k in range(160))
    # Az üvegház: íves tető, rácsos üveg.
    body += '<path d="M120 900 V560 Q400 300 680 560 V900 Z" fill="#132a26" stroke="#5f7f74" stroke-width="10"/>'
    body += '<ellipse cx="400" cy="640" rx="300" ry="280" fill="url(#cg)"/>'
    for x in range(160, 680, 80):
        body += f'<line x1="{x}" y1="{560 - 160 * math.sin(math.pi * (x - 120) / 560)}" x2="{x}" y2="900" stroke="#5f7f74" stroke-width="6"/>'
    for y in (640, 740, 840):
        body += f'<line x1="120" y1="{y}" x2="680" y2="{y}" stroke="#5f7f74" stroke-width="5"/>'
    # Az orchidea.
    body += '<path d="M400 900 Q390 780 405 700" stroke="#3f6b4a" stroke-width="8" fill="none"/>'
    for a in range(5):
        ang = a * 72 - 90
        cx, cy = 405 + 46 * math.cos(math.radians(ang)), 680 + 46 * math.sin(math.radians(ang))
        body += f'<ellipse cx="{cx:.0f}" cy="{cy:.0f}" rx="44" ry="24" fill="#a45cc4" stroke="#5e2a6e" stroke-width="4" transform="rotate({ang} {cx:.0f} {cy:.0f})"/>'
    body += '<circle cx="405" cy="680" r="20" fill="#f2d36b"/>'
    body += '<path d="M0 900 Q400 860 800 900 V1200 H0 Z" fill="url(#snow)"/>'
    body += '<path d="M260 1200 L330 920 M470 1200 L430 930" stroke="#9fb0c0" stroke-width="10" opacity="0.6"/>'
    svg(os.path.join(out_dir, 'images', 'cover.svg'), W2, H2, body)
