#!/usr/bin/env python3
"""Generate 2.5D isometric (pseudo-3D) SVG assets for seven historical periods.

All assets share the six-color palette defined in assets/theme.json and keep the
six building slot IDs so surname parameter packs can reuse them unchanged.
Compliance: abstract schematic terrain only, no administrative/historical borders.
"""

import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
FONT = "STKaiti, KaiTi, SimSun, serif"
C = {
    "paper": "#F6E7C1",
    "ochre": "#E8C98A",
    "ink": "#3A2C1E",
    "teal": "#4E7778",
    "cinnabar": "#A83424",
    "gold": "#C99A4E",
}

PERIODS = [
    {
        "id": "shanggu", "name": "上古时期", "seal": "上\n古",
        "motif": "云雷纹", "roof": "茅茨半穴", "base": "夯土环壕",
        "title": "上古·聚落苇泽示意",
        "subtitle": "纹样：云雷纹 · 形制：茅茨半穴 / 夯土环壕",
        "wall_h": 18, "base_h": 0, "roof_h": 14, "eave": 4,
        "curl": 0, "ridge_cut": 0, "double_eave": False, "tile": False,
        "brick": False, "horsehead": False, "watch": False,
        "nodes": ["邑落", "祭台", "泽渡", "猎场", "环壕"],
        "terrain": "marsh",
    },
    {
        "id": "shangzhou", "name": "商周时期", "seal": "商\n周",
        "motif": "饕餮纹", "roof": "茅茨瓦顶", "base": "夯土台基",
        "title": "商周·封国井田示意",
        "subtitle": "纹样：饕餮纹 · 形制：四阿重屋 / 夯土台基",
        "wall_h": 34, "base_h": 8, "roof_h": 24, "eave": 7,
        "curl": 1, "ridge_cut": 14, "double_eave": False, "tile": True,
        "brick": False, "horsehead": False, "watch": False,
        "nodes": ["都城", "宗庙", "采邑", "井田", "关隘"],
        "terrain": "fields",
    },
    {
        "id": "qinhan", "name": "秦汉时期", "seal": "秦\n汉",
        "motif": "回纹", "roof": "高台阙楼", "base": "高台夯筑",
        "title": "秦汉·驰道关隘示意",
        "subtitle": "纹样：回纹 · 形制：高台庑殿 / 阙楼",
        "wall_h": 40, "base_h": 16, "roof_h": 28, "eave": 9,
        "curl": 3, "ridge_cut": 12, "double_eave": True, "tile": True,
        "brick": True, "horsehead": False, "watch": True,
        "nodes": ["郡治", "驰道", "关隘", "粮仓", "县邑"],
        "terrain": "roads",
    },
    {
        "id": "weijin", "name": "魏晋时期", "seal": "魏\n晋",
        "motif": "卷草纹", "roof": "坞堡歇山", "base": "石砌坞墙",
        "title": "魏晋·坞堡江渡示意",
        "subtitle": "纹样：卷草纹 · 形制：坞堡歇山 / 石砌坞墙",
        "wall_h": 38, "base_h": 10, "roof_h": 26, "eave": 9,
        "curl": 5, "ridge_cut": 16, "double_eave": False, "tile": True,
        "brick": True, "horsehead": False, "watch": True,
        "nodes": ["坞堡", "江渡", "寺院", "庄园", "津亭"],
        "terrain": "river",
    },
    {
        "id": "suitang", "name": "隋唐时期", "seal": "隋\n唐",
        "motif": "宝相花", "roof": "斗拱庑殿", "base": "须弥石座",
        "title": "隋唐·运河坊市示意",
        "subtitle": "纹样：宝相花 · 形制：斗拱庑殿 / 须弥石座",
        "wall_h": 44, "base_h": 12, "roof_h": 30, "eave": 12,
        "curl": 7, "ridge_cut": 20, "double_eave": True, "tile": True,
        "brick": True, "horsehead": False, "watch": False,
        "nodes": ["州城", "运河", "坊市", "驿馆", "津关"],
        "terrain": "canal",
    },
    {
        "id": "songyuan", "name": "宋元时期", "seal": "宋\n元",
        "motif": "冰裂纹", "roof": "悬山歇山飞檐", "base": "石砌台基",
        "title": "宋元·市镇水网示意",
        "subtitle": "纹样：冰裂纹 · 形制：悬山歇山飞檐 / 石砌台基",
        "wall_h": 42, "base_h": 12, "roof_h": 28, "eave": 12,
        "curl": 13, "ridge_cut": 18, "double_eave": False, "tile": True,
        "brick": True, "horsehead": False, "watch": False,
        "nodes": ["祖庄", "外庄", "市镇", "书院", "渡口", "海舶", "州治"],
        "terrain": "water_town",
    },
    {
        "id": "ming", "name": "明朝时期", "seal": "明\n朝",
        "motif": "方胜纹", "roof": "砖城马头墙", "base": "砖砌高台",
        "title": "明朝·卫所海防示意",
        "subtitle": "纹样：方胜纹 · 形制：硬山马头墙 / 砖砌高台",
        "wall_h": 44, "base_h": 12, "roof_h": 25, "eave": 8,
        "curl": 5, "ridge_cut": 6, "double_eave": False, "tile": True,
        "brick": True, "horsehead": True, "watch": True,
        "nodes": ["卫城", "所城", "宗祠", "牌坊", "海港"],
        "terrain": "coast",
    },
]

BUILDINGS = [
    ("ancestral_hall", "宗祠", "谱牒"),
    ("granary", "田庄仓廪", "田产"),
    ("market", "市肆商铺", "商资"),
    ("yamen", "官署府衙", "官声"),
    ("barracks", "营寨武库", "武备"),
    ("academy", "书院学宫", "声望"),
]


def f(v):
    return f"{v:.1f}".rstrip("0").rstrip(".")


def pts(items):
    return " ".join(f"{f(x)},{f(y)}" for x, y in items)


class Iso:
    """2:1 isometric projection: x goes down-right, y goes down-left, z goes up."""

    def __init__(self, cx, cy, scale=1.0):
        self.cx, self.cy, self.s = cx, cy, scale

    def p(self, x, y, z=0):
        return (
            self.cx + (x - y) * self.s,
            self.cy + (x + y) * 0.5 * self.s - z * self.s,
        )

    def box(self, w, d, z0, h, fill_left, fill_right, fill_top=None,
            stroke=None, sw=1.0, op=1.0):
        """Return SVG for an isometric rectangular prism centered on (0,0)."""
        x0, x1 = -w / 2, w / 2
        y0, y1 = -d / 2, d / 2
        z1 = z0 + h
        a = self.p(x0, y0, z1)  # back / top
        b = self.p(x1, y0, z1)  # right
        c = self.p(x1, y1, z1)  # front / bottom
        d_ = self.p(x0, y1, z1)  # left
        c0 = self.p(x1, y1, z0)
        b0 = self.p(x1, y0, z0)
        d0 = self.p(x0, y1, z0)
        st = f' stroke="{stroke}" stroke-width="{f(sw)}"' if stroke else ""
        out = []
        out.append(f'<polygon points="{pts([d_, c, c0, d0])}" fill="{fill_left}" opacity="{f(op)}"{st}/>')
        out.append(f'<polygon points="{pts([c, b, b0, c0])}" fill="{fill_right}" opacity="{f(op)}"{st}/>')
        if fill_top:
            out.append(f'<polygon points="{pts([a, b, c, d_])}" fill="{fill_top}" opacity="{f(op)}"{st}/>')
        return "\n".join(out)


def motif_band(iso, w, d, z, motif, scale=1.0):
    """Draw a period-specific decorative frieze along the two visible wall faces."""
    x0, x1, y1 = -w / 2, w / 2, d / 2
    out = []
    if motif == "云雷纹":
        for i in range(3):
            t0, t1 = x0 + (x1 - x0) * i / 3, x0 + (x1 - x0) * (i + 1) / 3
            a, b = iso.p(t0 + 2, y1, z), iso.p(t0 + 6, y1, z)
            c, d_ = iso.p(t1 - 2, y1, z), iso.p(t1 - 6, y1, z)
            out.append(f'<path d="M{f(a[0])} {f(a[1])} l{f(b[0]-a[0])} {f(b[1]-a[1])} l0 -4 l-3 0 l0 2" fill="none" stroke="{C["gold"]}" stroke-width="0.9" opacity="0.7"/>')
        return ""
    if motif == "饕餮纹":
        p = iso.p(0, y1, z)
        out.append(f'<circle cx="{f(p[0])}" cy="{f(p[1])}" r="{f(3*scale)}" fill="{C["cinnabar"]}" opacity="0.65"/>')
        out.append(f'<path d="M{f(p[0]-8*scale)} {f(p[1])} q{f(8*scale)} {f(-6*scale)} {f(16*scale)} 0" fill="none" stroke="{C["gold"]}" stroke-width="1"/>')
    elif motif == "回纹":
        for k in (-1, 0, 1):
            p = iso.p(k * w * 0.28, y1, z)
            s = 3 * scale
            out.append(f'<path d="M{f(p[0]-s)} {f(p[1])} h{f(2*s)} v{f(-s)} h{f(-s)} v{f(s*0.6)}" fill="none" stroke="{C["gold"]}" stroke-width="0.9" opacity="0.75"/>')
    elif motif == "卷草纹":
        p = iso.p(0, y1, z)
        out.append(f'<path d="M{f(p[0]-12*scale)} {f(p[1])} q{f(6*scale)} {f(-6*scale)} {f(12*scale)} 0 q{f(6*scale)} {f(6*scale)} {f(12*scale)} 0" fill="none" stroke="{C["teal"]}" stroke-width="1.1" opacity="0.8"/>')
    elif motif == "宝相花":
        for k in (-1, 0, 1):
            p = iso.p(k * w * 0.26, y1, z)
            out.append(f'<circle cx="{f(p[0])}" cy="{f(p[1])}" r="{f(2.6*scale)}" fill="{C["cinnabar"]}" opacity="0.7"/>')
            out.append(f'<circle cx="{f(p[0])}" cy="{f(p[1])}" r="{f(4.2*scale)}" fill="none" stroke="{C["gold"]}" stroke-width="0.7"/>')
    elif motif == "冰裂纹":
        p = iso.p(0, y1, z)
        out.append(f'<path d="M{f(p[0]-14*scale)} {f(p[1]+2)} l{f(8*scale)} {f(-5)} l{f(6*scale)} 5 l{f(9*scale)} {f(-4)}" fill="none" stroke="{C["teal"]}" stroke-width="0.9" opacity="0.75"/>')
    elif motif == "方胜纹":
        for k in (-1, 0, 1):
            p = iso.p(k * w * 0.26, y1, z)
            s = 3.2 * scale
            out.append(f'<path d="M{f(p[0]-s)} {f(p[1])} l{f(s)} {f(-s*0.7)} l{f(s)} {f(s*0.7)} l{f(-s)} {f(s*0.7)} Z" fill="none" stroke="{C["cinnabar"]}" stroke-width="0.9" opacity="0.8"/>')
    return "\n".join(out)


def draw_roof(iso, w, d, z, p, scale=1.0):
    """Isometric gabled / hipped pseudo-3D roof with period-specific eave curl."""
    e = p["eave"] * scale
    rh = p["roof_h"] * scale
    cut = p["ridge_cut"] * scale
    curl = p["curl"] * scale
    x0, x1 = -w / 2 - e, w / 2 + e
    y0, y1 = -d / 2 - e, d / 2 + e
    z_eave = z
    z_ridge = z + rh

    # Four eave corners; front corners lift slightly for upturned eaves
    E_bl = iso.p(x0, y1, z_eave + curl)
    E_br = iso.p(x1, y1, z_eave + curl)
    E_fl = iso.p(x0, y0, z_eave + curl * 0.5)
    E_fr = iso.p(x1, y0, z_eave + curl * 0.5)
    R_l = iso.p(x0 + cut, 0, z_ridge)
    R_r = iso.p(x1 - cut, 0, z_ridge)

    out = []
    # Back slope (partly visible above ridge)
    out.append(f'<polygon points="{pts([E_fl, E_fr, R_r, R_l])}" fill="{C["ink"]}" opacity="0.52" stroke="{C["gold"]}" stroke-width="{f(0.8*scale)}"/>')
    # Left gable / hipped side
    out.append(f'<polygon points="{pts([E_bl, E_fl, R_l])}" fill="{C["ink"]}" opacity="0.68" stroke="{C["gold"]}" stroke-width="{f(0.9*scale)}"/>')
    # Right gable / hipped side
    out.append(f'<polygon points="{pts([E_br, E_fr, R_r])}" fill="{C["ink"]}" opacity="0.78" stroke="{C["gold"]}" stroke-width="{f(0.9*scale)}"/>')
    # Main front slope (the dominant visible roof plane)
    out.append(f'<polygon points="{pts([E_bl, E_br, R_r, R_l])}" fill="{C["ink"]}" opacity="0.88" stroke="{C["gold"]}" stroke-width="{f(1.2*scale)}"/>')

    # Ridge and hip lines
    out.append(f'<path d="M{f(R_l[0])} {f(R_l[1])} L{f(R_r[0])} {f(R_r[1])}" stroke="{C["gold"]}" stroke-width="{f(1.8*scale)}" fill="none"/>')
    out.append(f'<path d="M{f(R_l[0])} {f(R_l[1])} L{f(E_bl[0])} {f(E_bl[1])} M{f(R_r[0])} {f(R_r[1])} L{f(E_br[0])} {f(E_br[1])}" stroke="{C["gold"]}" stroke-width="{f(1.1*scale)}" fill="none" opacity="0.9"/>')
    out.append(f'<path d="M{f(E_bl[0])} {f(E_bl[1])} L{f(E_br[0])} {f(E_br[1])}" stroke="{C["gold"]}" stroke-width="{f(1.3*scale)}" fill="none"/>')

    # Tile ribs (post-Western Zhou) or thatch strokes (prehistoric)
    if p["tile"]:
        for k in range(1, 6):
            t = k / 6
            a = (E_bl[0] + (E_br[0] - E_bl[0]) * t, E_bl[1] + (E_br[1] - E_bl[1]) * t)
            b = (R_l[0] + (R_r[0] - R_l[0]) * t, R_l[1] + (R_r[1] - R_l[1]) * t)
            out.append(f'<path d="M{f(a[0])} {f(a[1])} L{f(b[0])} {f(b[1])}" stroke="{C["ochre"]}" stroke-width="{f(0.55*scale)}" opacity="0.42"/>')
    else:
        for k in range(1, 7):
            t = k / 7
            a = (E_bl[0] + (E_br[0] - E_bl[0]) * t, E_bl[1] + (E_br[1] - E_bl[1]) * t - 2 * scale)
            out.append(f'<path d="M{f(a[0])} {f(a[1])} l{f(2*scale)} {f(-4*scale)}" stroke="{C["ochre"]}" stroke-width="{f(0.7*scale)}" opacity="0.5"/>')

    # Chiwen ridge ornaments (Sui-Tang and later)
    if p["id"] in ("suitang", "songyuan", "ming"):
        for rp in (R_l, R_r):
            out.append(f'<path d="M{f(rp[0])} {f(rp[1])} q{f(-2*scale)} {f(-5*scale)} {f(2*scale)} {f(-7*scale)} q{f(3*scale)} {f(2*scale)} 0 {f(6*scale)}" fill="{C["cinnabar"]}" opacity="0.85"/>')

    # Double eave (Qin-Han, Sui-Tang)
    if p["double_eave"]:
        z2 = z + rh * 0.42
        E2_l = iso.p(x0 + 3 * scale, y1 + 2 * scale, z2)
        E2_r = iso.p(x1 - 3 * scale, y1 + 2 * scale, z2)
        out.append(f'<path d="M{f(E2_l[0])} {f(E2_l[1])} L{f(E2_r[0])} {f(E2_r[1])}" stroke="{C["gold"]}" stroke-width="{f(2*scale)}" opacity="0.9"/>')
    return "\n".join(out)


def draw_building(iso, bid, p, scale=1.0):
    """Render one of the six shared building slots in period-specific pseudo-3D."""
    w = 60 * scale
    d = 42 * scale
    h = p["wall_h"] * scale
    b = p["base_h"] * scale
    z = b
    out = []

    # Ground shadow
    sh = iso.p(0, 0, -2 * scale)
    out.append(f'<ellipse cx="{f(sh[0])}" cy="{f(sh[1])}" rx="{f(48*scale)}" ry="{f(22*scale)}" fill="{C["ink"]}" opacity="0.10"/>')

    # Plinth / terrace (夯土 → 高台 → 须弥座 → 石砌 → 砖砌)
    if b > 0:
        out.append(iso.box(w + 10 * scale, d + 10 * scale, 0, b,
                           C["ochre"], C["ink"], C["paper"], C["gold"], 0.9, 0.72))
        if p["id"] == "suitang":  # Sumeru pedestal moldings
            t1 = iso.p(-(w + 10 * scale) / 2, (d + 10 * scale) / 2, b * 0.5)
            t2 = iso.p((w + 10 * scale) / 2, (d + 10 * scale) / 2, b * 0.5)
            out.append(f'<path d="M{f(t1[0])} {f(t1[1])} L{f(t2[0])} {f(t2[1])}" stroke="{C["gold"]}" stroke-width="{f(0.9*scale)}" opacity="0.8"/>')
        # Front steps (all periods except primitive pit-dwelling)
        if p["id"] != "shanggu":
            for k in range(3):
                sy = (d + 10 * scale) / 2 + (k + 1) * 3.5 * scale
                sz = b * (1 - (k + 1) / 4)
                s1 = iso.p(-10 * scale, sy, sz)
                s2 = iso.p(10 * scale, sy, sz)
                out.append(f'<path d="M{f(s1[0])} {f(s1[1])} L{f(s2[0])} {f(s2[1])}" stroke="{C["gold"]}" stroke-width="{f(1.6*scale)}" opacity="0.85"/>')

    # Walls: lit left face, shaded right face
    out.append(iso.box(w, d, z, h, C["paper"], C["ochre"], C["ochre"], C["ink"], 1.0, 0.95))
    # Timber columns on visible corner and midpoints
    for cx_, cy_ in [(-w / 2, d / 2), (0, d / 2), (w / 2, d / 2), (w / 2, -d / 2)]:
        a = iso.p(cx_, cy_, z)
        c = iso.p(cx_, cy_, z + h)
        out.append(f'<path d="M{f(a[0])} {f(a[1])} L{f(c[0])} {f(c[1])}" stroke="{C["ink"]}" stroke-width="{f(1.4*scale)}" opacity="0.75"/>')

    # Period motif frieze
    band = motif_band(iso, w, d, z + h * 0.72, p["motif"], scale)
    if band:
        out.append(band)

    # Door on the lit left-front face (y = d/2)
    door_c = iso.p(0, d / 2, z)
    dw, dh = 12 * scale, min(20 * scale, h * 0.62)
    out.append(f'<polygon points="{pts([(door_c[0]-dw, door_c[1]), (door_c[0]+dw, door_c[1]), (door_c[0]+dw, door_c[1]-dh), (door_c[0]-dw, door_c[1]-dh)])}" fill="{C["ink"]}" opacity="0.62" stroke="{C["gold"]}" stroke-width="{f(0.8*scale)}"/>')

    # Main roof
    out.append(draw_roof(iso, w, d, z + h, p, scale))

    # Horse-head gable walls (Ming): stepped parapet following the gable slope
    if p["horsehead"]:
        e = p["eave"] * scale
        rh = p["roof_h"] * scale
        for side in (-1, 1):
            x = side * (w / 2 + e * 0.65)
            g0 = iso.p(x, d / 2 + e, z + h * 0.62)
            g1 = iso.p(x, d / 2 + e, z + h + rh * 0.22)
            g2 = iso.p(x, d / 6, z + h + rh * 0.22)
            g3 = iso.p(x, d / 6, z + h + rh * 0.58)
            g4 = iso.p(x, -d / 6, z + h + rh * 0.58)
            g5 = iso.p(x, -d / 6, z + h + rh * 0.92)
            g6 = iso.p(x, -d / 2 - e, z + h + rh * 0.92)
            g7 = iso.p(x, -d / 2 - e, z + h * 0.62)
            out.append(f'<polygon points="{pts([g0,g1,g2,g3,g4,g5,g6,g7])}" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="{f(0.7*scale)}" opacity="0.22"/>')
            out.append(f'<path d="M{f(g1[0])} {f(g1[1])} L{f(g2[0])} {f(g2[1])} L{f(g3[0])} {f(g3[1])} L{f(g4[0])} {f(g4[1])} L{f(g5[0])} {f(g5[1])} L{f(g6[0])} {f(g6[1])}" fill="none" stroke="{C["ink"]}" stroke-width="{f(2.1*scale)}"/>')
            out.append(f'<path d="M{f(g1[0])} {f(g1[1]-2*scale)} L{f(g2[0])} {f(g2[1]-2*scale)} L{f(g3[0])} {f(g3[1]-2*scale)} L{f(g4[0])} {f(g4[1]-2*scale)} L{f(g5[0])} {f(g5[1]-2*scale)} L{f(g6[0])} {f(g6[1]-2*scale)}" fill="none" stroke="{C["cinnabar"]}" stroke-width="{f(0.9*scale)}" opacity="0.75"/>')

    # Wubao fortified wall (Wei-Jin)
    if p["id"] == "weijin":
        y_w = d / 2 + 16 * scale
        w1 = iso.p(-w / 2 - 10 * scale, y_w, z)
        w2 = iso.p(w / 2 + 10 * scale, y_w, z)
        out.append(f'<path d="M{f(w1[0])} {f(w1[1])} L{f(w2[0])} {f(w2[1])}" stroke="{C["ink"]}" stroke-width="{f(3*scale)}" opacity="0.65"/>')
        for k in range(7):
            t = k / 6
            px = w1[0] + (w2[0] - w1[0]) * t
            py = w1[1] + (w2[1] - w1[1]) * t
            out.append(f'<path d="M{f(px)} {f(py)} v{f(-6*scale)}" stroke="{C["ink"]}" stroke-width="{f(2.4*scale)}" opacity="0.65"/>')

    # Dougong bracket band (Sui-Tang)
    if p["id"] == "suitang":
        for k in range(5):
            t = -w / 2 + (k + 0.5) * w / 5
            bp = iso.p(t, d / 2, z + h - 2 * scale)
            out.append(f'<path d="M{f(bp[0]-4*scale)} {f(bp[1])} h{f(8*scale)} M{f(bp[0]-2*scale)} {f(bp[1]-3*scale)} h{f(4*scale)}" stroke="{C["cinnabar"]}" stroke-width="{f(1.1*scale)}" opacity="0.8"/>')

    # Watchtower / que pillars (Qin-Han, Wei-Jin, Ming)
    if p["watch"] and bid in ("barracks", "yamen", "ancestral_hall"):
        for side in (-1, 1):
            tx = side * (w / 2 + 13 * scale)
            tp = iso.p(tx, 0, z)
            out.append(f'<rect x="{f(tp[0]-4*scale)}" y="{f(tp[1]-26*scale)}" width="{f(8*scale)}" height="{f(26*scale)}" fill="{C["ochre"]}" stroke="{C["ink"]}" stroke-width="{f(0.8*scale)}"/>')
            out.append(f'<path d="M{f(tp[0]-7*scale)} {f(tp[1]-26*scale)} l{f(7*scale)} {f(-5*scale)} l{f(7*scale)} {f(5*scale)} Z" fill="{C["ink"]}" stroke="{C["gold"]}" stroke-width="{f(0.8*scale)}"/>')

    # Building-type specific pseudo-3D props
    if bid == "ancestral_hall":
        # Plaque & incense censer
        pl = iso.p(0, d / 2, z + h * 0.86)
        out.append(f'<rect x="{f(pl[0]-11*scale)}" y="{f(pl[1]-5*scale)}" width="{f(22*scale)}" height="{f(7*scale)}" fill="{C["cinnabar"]}" opacity="0.85" stroke="{C["gold"]}" stroke-width="{f(0.8*scale)}"/>')
        cp = iso.p(0, d / 2 + 18 * scale, z)
        out.append(f'<ellipse cx="{f(cp[0])}" cy="{f(cp[1])}" rx="{f(5*scale)}" ry="{f(2.5*scale)}" fill="{C["cinnabar"]}" opacity="0.8"/>')
    elif bid == "granary":
        # Two isometric grain silos (cylinders rendered as ellipse + side)
        for gx, gy in ((-18 * scale, d / 2 + 12 * scale), (16 * scale, d / 2 + 12 * scale)):
            gp = iso.p(gx, gy, z)
            out.append(f'<path d="M{f(gp[0]-8*scale)} {f(gp[1])} v{f(-13*scale)} a{f(8*scale)} {f(4*scale)} 0 0 1 {f(16*scale)} 0 v{f(13*scale)} a{f(8*scale)} {f(4*scale)} 0 0 1 {f(-16*scale)} 0 Z" fill="{C["ochre"]}" stroke="{C["ink"]}" stroke-width="{f(0.8*scale)}" opacity="0.9"/>')
            out.append(f'<ellipse cx="{f(gp[0])}" cy="{f(gp[1]-13*scale)}" rx="{f(8*scale)}" ry="{f(4*scale)}" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="{f(0.7*scale)}"/>')
    elif bid == "market":
        # Awnings & banner poles
        for k, col in ((-16, C["cinnabar"]), (14, C["teal"])):
            bp = iso.p(k * scale, d / 2 + 14 * scale, z)
            out.append(f'<path d="M{f(bp[0]+3*scale)} {f(bp[1])} v{f(-20*scale)} l{f(9*scale)} {f(3*scale)} l{f(-9*scale)} {f(3*scale)}" fill="{col}" opacity="0.8" stroke="{C["ink"]}" stroke-width="{f(0.6*scale)}"/>')
    elif bid == "yamen":
        pl = iso.p(0, d / 2, z + h * 0.86)
        out.append(f'<rect x="{f(pl[0]-14*scale)}" y="{f(pl[1]-6*scale)}" width="{f(28*scale)}" height="{f(8*scale)}" fill="{C["cinnabar"]}" stroke="{C["gold"]}" stroke-width="{f(0.8*scale)}"/>')
        fp = iso.p(-w / 2 - 12 * scale, d / 2 + 8 * scale, z)
        out.append(f'<path d="M{f(fp[0])} {f(fp[1])} v{f(-34*scale)} l{f(8*scale)} {f(4*scale)} l{f(-8*scale)} {f(4*scale)}" fill="{C["cinnabar"]}"/>')
    elif bid == "barracks":
        # Palisade fence along front edge
        for k in range(-3, 4):
            pp = iso.p(k * 11 * scale, d / 2 + 17 * scale, z)
            out.append(f'<path d="M{f(pp[0])} {f(pp[1])} v{f(-11*scale)} l{f(2*scale)} {f(-2*scale)} l{f(2*scale)} {f(2*scale)} v{f(11*scale)}" fill="{C["ink"]}" opacity="0.65"/>')
    elif bid == "academy":
        # Upper pavilion tier for academy
        z2 = z + h
        out.append(iso.box(w * 0.62, d * 0.62, z2, h * 0.42,
                           C["paper"], C["ochre"], None, C["ink"], 0.8, 0.9))
        out.append(draw_roof(iso, w * 0.62, d * 0.62, z2 + h * 0.42, p, scale * 0.66))
    return "\n".join(out)


def svg_frame(w, h, label, title, subtitle, motif_fn):
    out = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{label}">',
        f'<title>{label}</title>',
        '<defs><linearGradient id="paperGrad" x1="0" y1="0" x2="1" y2="1">'
        f'<stop offset="0" stop-color="{C["paper"]}"/><stop offset="1" stop-color="{C["ochre"]}" stop-opacity="0.42"/>'
        '</linearGradient></defs>',
        f'<rect width="{w}" height="{h}" fill="url(#paperGrad)"/>',
        f'<rect x="10" y="10" width="{w-20}" height="{h-20}" fill="none" stroke="{C["gold"]}" stroke-width="2.5"/>',
        f'<rect x="17" y="17" width="{w-34}" height="{h-34}" fill="none" stroke="{C["ink"]}" stroke-width="0.8" opacity="0.55"/>',
        f'<path d="M18 46 L18 18 L46 18 M26 36 L26 26 L36 26 M{w-18} 46 L{w-18} 18 L{w-46} 18 M{w-26} 36 L{w-26} 26 L{w-36} 26" fill="none" stroke="{C["cinnabar"]}" stroke-width="1.6" opacity="0.8"/>',
        f'<path d="M18 {h-46} L18 {h-18} L46 {h-18} M26 {h-36} L26 {h-26} L36 {h-26} M{w-18} {h-46} L{w-18} {h-18} L{w-46} {h-18} M{w-26} {h-36} L{w-26} {h-26} L{w-36} {h-26}" fill="none" stroke="{C["cinnabar"]}" stroke-width="1.6" opacity="0.8"/>',
        motif_fn(w),
        f'<text x="42" y="52" font-family="{FONT}" font-size="20" fill="{C["ink"]}">{title}</text>',
        f'<text x="42" y="72" font-family="{FONT}" font-size="11" fill="{C["ink"]}" opacity="0.7">{subtitle}</text>',
    ]
    return out


def top_motif(w, kind):
    out = []
    for x in range(60, w - 40, 46):
        if kind == "云雷纹":
            d = f"M{x} 22 q6 -9 12 0 q6 9 12 0"
        elif kind == "饕餮纹":
            d = f"M{x} 22 l6 -6 l6 6 l6 -6 l6 6"
        elif kind == "回纹":
            d = f"M{x} 26 h16 v-8 h-12 v4 h8"
        elif kind == "卷草纹":
            d = f"M{x} 22 q6 -8 12 0 q6 8 12 0"
        elif kind == "宝相花":
            d = f"M{x} 22 q6 -10 12 0 q-6 10 -12 0"
        elif kind == "冰裂纹":
            d = f"M{x} 26 l8 -8 l8 8 l8 -6"
        else:
            d = f"M{x} 22 l8 -6 l8 6 l-8 6 Z"
        out.append(f'<path d="{d}" fill="none" stroke="{C["gold"]}" stroke-width="1" opacity="0.75"/>')
    return "\n".join(out)


def gen_buildings(p):
    out = svg_frame(
        1200, 300,
        f'{p["name"]}建筑资产图集（伪3D等距）',
        f'{p["name"]} · 建筑图集（{p["roof"]} / {p["base"]}）',
        '2:1 等距伪3D · 六类建筑槽位 ID 全时期统一，供各姓氏宗族状态映射复用',
        lambda w: top_motif(w, p["motif"]),
    )
    for idx, (bid, label, state) in enumerate(BUILDINGS):
        x0 = 24 + idx * 204
        cx, cy = x0 + 90, 186
        out.append(f'<g data-building="{bid}" data-state="{state}" data-projection="isometric-2to1">')
        out.append(f'<rect x="{x0}" y="92" width="180" height="176" fill="{C["paper"]}" stroke="{C["gold"]}" stroke-width="1.3"/>')
        out.append(f'<rect x="{x0+5}" y="97" width="170" height="166" fill="none" stroke="{C["ink"]}" stroke-width="0.6" opacity="0.4"/>')
        out.append(draw_building(Iso(cx, cy, 0.95), bid, p))
        out.append(f'<text x="{cx}" y="250" text-anchor="middle" font-family="{FONT}" font-size="14" fill="{C["ink"]}">{label}</text>')
        out.append(f'<text x="{cx}" y="265" text-anchor="middle" font-family="{FONT}" font-size="10" fill="{C["cinnabar"]}">{bid} · {state}</text>')
        out.append('</g>')
    out.append('</svg>')
    return "\n".join(out) + "\n"


def terrain_features(p):
    """Abstract pseudo-3D terrain plates, hills, water and roads by period."""
    iso = Iso(500, 330, 1.0)
    kind = p["terrain"]
    out = []
    # Raised isometric terrain plates (stepped pseudo-3D relief)
    plates = [
        (-150, -110, 240, 180, 14),
        (90, -140, 220, 160, 22),
        (-110, 60, 260, 170, 18),
        (140, 40, 230, 180, 10),
    ]
    for x, y, w, d, z in plates:
        # plate as prism in local offset coordinates
        local = Iso(500 + x, 330 + y, 1.0)
        out.append(local.box(w, d, 0, z, C["ochre"], C["ink"], C["paper"],
                             C["gold"], 0.6, 0.34))
    # Pseudo-3D mountains (two lit/shaded triangular faces)
    hills = [(-240, -60, 56), (-40, -190, 44), (220, -100, 52), (300, 120, 40)]
    for hx, hy, hh in hills:
        apex = iso.p(hx, hy, hh)
        left = iso.p(hx - 40, hy + 26, 0)
        right = iso.p(hx + 40, hy + 26, 0)
        back = iso.p(hx, hy - 24, 0)
        out.append(f'<polygon points="{pts([back, left, apex])}" fill="{C["ochre"]}" opacity="0.52" stroke="{C["ink"]}" stroke-width="0.7"/>')
        out.append(f'<polygon points="{pts([left, right, apex])}" fill="{C["ink"]}" opacity="0.24" stroke="{C["ink"]}" stroke-width="0.7"/>')
        out.append(f'<polygon points="{pts([right, back, apex])}" fill="{C["teal"]}" opacity="0.20" stroke="{C["ink"]}" stroke-width="0.7"/>')
    # Water body rendered as isometric ribbon (no real borders)
    water_pts = [iso.p(-320, 120, 0), iso.p(-140, 40, 0), iso.p(40, 110, 0),
                 iso.p(210, 30, 0), iso.p(340, 90, 0)]
    out.append(f'<polyline points="{pts(water_pts)}" fill="none" stroke="{C["teal"]}" stroke-width="{22 if kind in ("marsh","river","canal","water_town","coast") else 12}" opacity="0.44" stroke-linecap="round" stroke-linejoin="round"/>')
    out.append(f'<polyline points="{pts(water_pts)}" fill="none" stroke="{C["paper"]}" stroke-width="1.4" opacity="0.65" stroke-dasharray="14 10"/>')
    # Period-specific accent: well-field grid / roads / canals / palisade / sea waves
    if kind == "fields":
        for i in range(-2, 3):
            a = iso.p(-200 + i * 70, -90, 20)
            b = iso.p(-200 + i * 70, 90, 20)
            out.append(f'<path d="M{f(a[0])} {f(a[1])} L{f(b[0])} {f(b[1])}" stroke="{C["gold"]}" stroke-width="0.9" opacity="0.55"/>')
    if kind in ("roads", "canal"):
        r1, r2, r3 = iso.p(-280, -40, 22), iso.p(0, -20, 22), iso.p(280, -60, 22)
        out.append(f'<polyline points="{pts([r1,r2,r3])}" fill="none" stroke="{C["cinnabar"]}" stroke-width="1.6" opacity="0.55" stroke-dasharray="10 6"/>')
    if kind == "coast":
        for k in range(3):
            a = iso.p(150 + k * 30, 150, 0)
            out.append(f'<path d="M{f(a[0])} {f(a[1])} q12 -6 24 0 q12 6 24 0" fill="none" stroke="{C["paper"]}" stroke-width="1.2" opacity="0.7"/>')
    # Isometric road network linking nodes
    coords = [(-240, -70), (-110, -40), (10, -10), (130, -45), (240, 10), (-70, 90), (160, 95)]
    road = [iso.p(x, y, 20) for x, y in coords[:len(p["nodes"])]]
    out.append(f'<polyline points="{pts(road)}" fill="none" stroke="{C["ink"]}" stroke-width="1.8" opacity="0.42"/>')
    out.append(f'<polyline points="{pts(road)}" fill="none" stroke="{C["gold"]}" stroke-width="1.1" opacity="0.75"/>')
    return "\n".join(out), iso, coords


def gen_map(p):
    out = svg_frame(
        1000, 620,
        f'{p["title"]}（伪3D等距·抽象示意）',
        p["title"],
        p["subtitle"] + " · 伪3D等距",
        lambda w: "",
    )
    terrain, iso, coords = terrain_features(p)
    out.append(terrain)
    small_p = dict(p)
    small_p["wall_h"] = max(18, p["wall_h"] * 0.44)
    small_p["base_h"] = max(2, p["base_h"] * 0.45)
    small_p["roof_h"] = max(10, p["roof_h"] * 0.45)
    small_p["eave"] = max(3, p["eave"] * 0.45)
    small_p["curl"] = max(0, p["curl"] * 0.45)
    small_p["ridge_cut"] = max(0, p["ridge_cut"] * 0.45)
    for i, name in enumerate(p["nodes"]):
        nx, ny = coords[i]
        base = iso.p(nx, ny, 20)
        # Mini pseudo-3D landmark (ancestral hall / yamen / market alternating)
        bid = ["ancestral_hall", "yamen", "market", "granary", "barracks", "academy", "market"][i % 7]
        out.append(f'<g data-node="{name}">')
        out.append(draw_building(Iso(base[0], base[1], 0.42), bid, small_p, 0.82))
        # Gold-rimmed shield tag (inherited from source reference screenshots)
        tx, ty = base[0], base[1] + 38
        out.append(f'<path d="M{f(tx-32)} {f(ty-14)} L{f(tx+32)} {f(ty-14)} L{f(tx+32)} {f(ty+2)} L{f(tx)} {f(ty+14)} L{f(tx-32)} {f(ty+2)} Z" fill="{C["paper"]}" stroke="{C["gold"]}" stroke-width="1.6"/>')
        out.append(f'<circle cx="{f(tx)}" cy="{f(ty-18)}" r="4" fill="{C["cinnabar"]}" stroke="{C["gold"]}" stroke-width="1.2"/>')
        out.append(f'<text x="{f(tx)}" y="{f(ty+2)}" text-anchor="middle" font-family="{FONT}" font-size="13" fill="{C["ink"]}">{name}</text>')
        out.append('</g>')
    # Dynasty seal
    seal_lines = p["seal"].split("\n")
    out.append(f'<rect x="878" y="34" width="76" height="76" rx="4" fill="{C["cinnabar"]}" opacity="0.92"/>')
    out.append(f'<rect x="884" y="40" width="64" height="64" fill="none" stroke="{C["paper"]}" stroke-width="1.4"/>')
    out.append(f'<text x="916" y="78" text-anchor="middle" font-family="{FONT}" font-size="24" fill="{C["paper"]}">{seal_lines[0]}</text>')
    out.append(f'<text x="916" y="100" text-anchor="middle" font-family="{FONT}" font-size="22" fill="{C["paper"]}">{seal_lines[1]}</text>')
    out.append(f'<text x="42" y="586" font-family="{FONT}" font-size="11" fill="{C["ink"]}" opacity="0.75">抽象示意舆图 · 伪3D等距投影 · 不绘行政边界、国界与历史疆界 · 供各姓氏参数包共享</text>')
    out.append('</svg>')
    return "\n".join(out) + "\n"


def gen_preview():
    cards = []
    for p in PERIODS:
        cards.append(
            f'<section class="card"><h2>{p["name"]} <small>{p["motif"]} · {p["roof"]} · {p["base"]}</small></h2>'
            f'<img src="periods/{p["id"]}/buildings.svg" alt="{p["name"]}建筑伪3D图集">'
            f'<img src="periods/{p["id"]}/map.svg" alt="{p["name"]}伪3D示意舆图">'
            '</section>'
        )
    return (
        '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">'
        '<title>寻姓 · 七时期伪3D资产总览</title><style>'
        'body{margin:0;padding:24px;background:#F6E7C1;color:#3A2C1E;font-family:STKaiti,KaiTi,SimSun,serif}'
        'h1{margin:0 0 6px;font-size:26px;letter-spacing:2px}'
        '.lead{margin:0 0 20px;font-size:13px;opacity:.8}'
        '.card{background:#F6E7C1;border:1px solid #C99A4E;padding:14px;margin-bottom:22px}'
        'h2{margin:0 0 10px;font-size:18px}h2 small{font-size:12px;color:#A83424;margin-left:10px}'
        'img{display:block;width:100%;max-width:1200px;height:auto;border:1px solid #C99A4E;margin-bottom:10px}'
        '</style></head><body>'
        '<h1>寻姓：九州迁徙录 · 七时期伪3D资产总览</h1>'
        '<p class="lead">2:1 等距伪3D（SVG 矢量）· 六类建筑槽位全时期统一 · 抽象示意舆图，不绘行政边界 · 各姓氏参数包按事件年代直接复用</p>'
        '<p class="lead" style="margin:-12px 0 22px"><a href="periods/characters_preview.html" style="color:#A83424;font-weight:700">→ 查看七时期人物图鉴总览（142 位角色 · 284 帧前后双视图立绘）</a>　｜　'
        '<a href="maps/preview.html" style="color:#A83424;font-weight:700">→ 查看七时期真实历史大地图</a></p>'
        + "\n".join(cards) + '</body></html>\n'
    )


def main():
    count = 0
    for p in PERIODS:
        d = ASSETS / "periods" / p["id"]
        d.mkdir(parents=True, exist_ok=True)
        (d / "buildings.svg").write_text(gen_buildings(p), encoding="utf-8")
        (d / "map.svg").write_text(gen_map(p), encoding="utf-8")
        count += 2
    (ASSETS / "preview.html").write_text(gen_preview(), encoding="utf-8")
    manifest = json.loads((ASSETS / "manifest.json").read_text(encoding="utf-8"))
    manifest["projection"] = {
        "type": "pseudo-3d",
        "method": "2:1 isometric SVG vector",
        "camera": "bird-view / isometric (参照《三国群英传7》大地图视角与 2.5D Isometric 等距资产规范)",
        "buildingSlots": 6,
        "sharedSlotIds": [b[0] for b in BUILDINGS],
        "reference": "docs/SDD.md §10.6",
    }
    manifest["preview"] = "preview.html"
    (ASSETS / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"generated {count} pseudo-3D SVG assets + preview.html, updated manifest.json")


if __name__ == "__main__":
    main()
