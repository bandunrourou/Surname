#!/usr/bin/env python3
"""Generate seven large realistic historical maps of East/Central/North/South Asia.

Output (assets/maps/):
  - <period>_world.svg      layered SVG (2600x1831, Lambert conformal conic):
                            sea depth + coastal halos, Natural Earth real coastlines,
                            real lakes/rivers, real physiographic regions (ranges,
                            plateaus, plains, deserts, basins), shaded mountain glyphs,
                            historical rivers/canals, routes, settlements, landmarks,
                            named islands (Taiwan, Penghu, Diaoyu, Chiwei, ...) and
                            South China Sea islands at true scale in the main map
  - <period>_world.json     structured entity catalog with coordinates & sources
  - preview.html            period switcher + layer toggles + source notes
  - geo_data.json           historical-geography overlay database (curated input)
  - real_geo.json           Natural Earth 1:50m physical base geometry (built by
                            tools/build_base_geo.py from public-domain raw data)

Style: 浅绛山水＋写实地形晕渲（只用六色板与透明度派生）——海面由浅入深、沿岸晕边、
地形区晕染与纹理、山体背光压暗、河湖留白高光、岛礁双线勾边。
Compliance: natural geography, historical settlements and routes only;
no national/administrative/historical borders or disputed-region boundary lines;
Taiwan Island, Penghu, Diaoyu Islands and the South China Sea islands are shown
per national map standards, with the South China Sea islands merged into the main
map at true scale (no inset).
"""

import json
import math
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MAPS = ROOT / "assets" / "maps"
DATA = json.loads((MAPS / "geo_data.json").read_text(encoding="utf-8"))
REAL = json.loads((MAPS / "real_geo.json").read_text(encoding="utf-8"))
ERA = json.loads((MAPS / "era_places.json").read_text(encoding="utf-8"))
C = json.loads((ROOT / "assets" / "theme.json").read_text(encoding="utf-8"))["palette"]
FONT_TITLE = "STKaiti, KaiTi, SimSun, serif"
FONT_BODY = "SimSun, FangSong, serif"

PROJ = DATA["projection"]
W, H = PROJ["canvas"]
M = PROJ["innerMargin"][0]
LON0, LON1 = PROJ["lonRange"]
LAT0, LAT1 = PROJ["latRange"]
N_LCC = PROJ["n"]
F_LCC = PROJ["F"]
RHO0 = PROJ["rho0"]
XMIN = PROJ["xmin"]
YMAX = PROJ["ymax"]
SCALE = PROJ["scale"]

PERIOD_META = {
    "shanggu":   {"name": "上古时期", "seal": "上\n古", "era": "远古 — 前2070", "title": "上古 · 九州肇源与都邑聚落图", "note": "据双槐树、陶寺、新砦、二里头、良渚等考古都邑与《禹贡》大河故道绘"},
    "shangzhou": {"name": "商周时期", "seal": "商\n周", "era": "前2070 — 前221", "title": "商周 · 分封采邑与井田封国图", "note": "据《中国历史地图集》第一册、殷墟与西周宗周—成周轴线绘"},
    "qinhan":    {"name": "秦汉时期", "seal": "秦\n汉", "era": "前221 — 220", "title": "秦汉 · 驰道直道与郡县关隘图", "note": "据《史记》《汉书·地理志》、贾山《至言》与汉志大河故道绘"},
    "weijin":    {"name": "魏晋时期", "seal": "魏\n晋", "era": "220 — 589", "title": "魏晋 · 永嘉南渡与坞堡江渡图", "note": "据《晋书》《宋书·州郡志》侨置户口与东汉至唐黄河故道绘"},
    "suitang":   {"name": "隋唐时期", "seal": "隋\n唐", "era": "589 — 907", "title": "隋唐 · 大运河与坊市驿道图", "note": "据中国大运河研究院运河四段考与唐代州城体系绘"},
    "songyuan":  {"name": "宋元时期", "seal": "宋\n元", "era": "907 — 1368", "title": "宋元 · 汴河漕运与海丝市镇图", "note": "据《宋史·河渠志》、泉州申遗文本与黄河夺泗入淮故道绘"},
    "ming":      {"name": "明朝时期", "seal": "明\n朝", "era": "1368 — 1644", "title": "明朝 · 洪洞迁民与卫所海防图", "note": "据《明史·食货志》《明太祖实录》、卫所建置与徐邳夺淮河道绘"},
}


def f(v):
    if isinstance(v, float):
        s = f"{v:.1f}"
        if "." in s:
            s = s.rstrip("0").rstrip(".")
        return s or "0"
    return str(v)


def P(lon, lat):
    """Lambert conformal conic (spherical) forward projection -> canvas px."""
    p = math.radians(lat)
    lam = math.radians(lon - PROJ["centralMeridian"])
    rho = F_LCC / (math.tan(math.pi / 4 + p / 2) ** N_LCC)
    th = N_LCC * lam
    x = rho * math.sin(th)
    y = RHO0 - rho * math.cos(th)
    return ((x - XMIN) * SCALE, (YMAX - y) * SCALE)


def ptstr(pairs):
    return " ".join(f"{f(x)},{f(y)}" for x, y in pairs)


def smooth(points, closed=False, tension=0.22):
    """Catmull-Rom to cubic Bezier for organic lines."""
    if len(points) < 3:
        return "M" + " L".join(f"{f(x)} {f(y)}" for x, y in points) + (" Z" if closed else "")
    p = list(points)
    if closed:
        p = [p[-1]] + p + [p[0], p[1]]
    else:
        p = [p[0]] + p + [p[-1]]
    out = [f"M{f(p[1][0])} {f(p[1][1])}"]
    n = len(p) - 3
    for i in range(1, n + 1):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        c1 = (p1[0] + (p2[0] - p0[0]) * tension, p1[1] + (p2[1] - p0[1]) * tension)
        c2 = (p2[0] - (p3[0] - p1[0]) * tension, p2[1] - (p3[1] - p1[1]) * tension)
        out.append(f"C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p2[0])} {f(p2[1])}")
    if closed:
        out.append("Z")
    return " ".join(out)


def poly_d(px_pts, close=True):
    """Straight-segment path from already projected points."""
    if not px_pts:
        return ""
    d = "M" + " L".join(f"{f(x)} {f(y)}" for x, y in px_pts)
    return d + (" Z" if close else "")


def rings_to_d(rings_lonlat):
    """Projected multiple rings, combined into one path (use fill-rule evenodd)."""
    parts = []
    for ring in rings_lonlat:
        pts = [P(lon, lat) for lon, lat in ring]
        if len(pts) >= 3:
            parts.append(poly_d(pts, True))
    return " ".join(parts)


def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def active(item, period):
    p = item.get("periods", "all")
    return p == "all" or period in p


TIGHT_OFFSETS = [
    (0, -1.45), (0, 1.45), (0.95, -1.0), (-0.95, -1.0), (0.95, 1.0), (-0.95, 1.0),
    (0, -2.2), (0, 2.2), (1.75, 0), (-1.75, 0), (1.5, -1.7), (-1.5, -1.7), (1.5, 1.7), (-1.5, 1.7),
]


def attrs(eid, etype, name, lon=None, lat=None, extra=""):
    a = f'id="{esc(eid)}" data-entity-id="{esc(eid)}" data-type="{esc(etype)}" data-name="{esc(name)}" data-interactive="true"'
    if lon is not None:
        a += f' data-lon="{f(lon)}" data-lat="{f(lat)}"'
    return a + (f" {extra}" if extra else "")


# —— 点是否在陆地（Natural Earth 陆地外环，射线法） ——
LAND_RINGS = []
for _poly in REAL["land"]:
    _ring = _poly["rings"][0]
    _xs = [p[0] for p in _ring]
    _ys = [p[1] for p in _ring]
    LAND_RINGS.append((_ring, min(_xs), min(_ys), max(_xs), max(_ys)))


def on_land(lon, lat):
    for ring, x0, y0, x1, y1 in LAND_RINGS:
        if lon < x0 or lon > x1 or lat < y0 or lat > y1:
            continue
        inside = False
        j = len(ring) - 1
        for i in range(len(ring)):
            xi, yi = ring[i]
            xj, yj = ring[j]
            if (yi > lat) != (yj > lat):
                if lon < (xj - xi) * (lat - yi) / (yj - yi + 1e-15) + xi:
                    inside = not inside
            j = i
        if inside:
            return True
    return False


class LabelPlacer:
    """在画布安全区与已占标签框之间挑位，找不到空位则放弃（避免叠字）。"""

    def __init__(self, pad=10, bounds=None):
        self.boxes = []
        self.pad = pad
        self.bounds = bounds or (8, 8, W - 8, H - 8)

    @staticmethod
    def size(text, font_size, vertical=False):
        if vertical:
            return font_size * 1.45 + 6, font_size * len(text) * 1.02 + 6
        return font_size * len(text) * 1.03 + 6, font_size * 1.3 + 4

    def free(self, bx, by, w, h):
        x0, y0, x1, y1 = self.bounds
        if bx < x0 or by < y0 or bx + w > x1 or by + h > y1:
            return False
        return all(bx + w < ox or bx > ox + ow or by + h < oy or by > oy + oh for ox, oy, ow, oh in self.boxes)

    def place(self, x, y, text, priority=0, font_size=14, vertical=False, offsets=None, center=False):
        w, h = self.size(text, font_size, vertical)
        offs = offsets or [
            (0, -1.55), (0, 1.55), (1.15, -1.05), (-1.15, -1.05), (1.15, 1.05), (-1.15, 1.05),
            (0, -2.7), (0, 2.7), (2.1, 0), (-2.1, 0), (1.9, -2.1), (-1.9, -2.1), (1.9, 2.1), (-1.9, 2.1),
            (0, -3.8), (0, 3.8), (3.0, -1.2), (-3.0, -1.2), (3.0, 1.2), (-3.0, 1.2),
        ]
        for ox, oy in offs:
            cx = x + ox * font_size
            cy = y + oy * font_size
            bx = cx - w / 2
            by = cy - h / 2
            if self.free(bx, by, w, h):
                self.boxes.append((bx, by, w, h))
                return (round(cx * 10) / 10, round(cy * 10) / 10)
        if center:
            bx, by = x - w / 2, y - h / 2
            if self.free(bx, by, w, h):
                self.boxes.append((bx, by, w, h))
                return (x, y)
        return None

    def reserve(self, bx, by, w, h):
        if self.free(bx, by, w, h):
            self.boxes.append((bx, by, w, h))
            return True
        return False


# ——————————————————————————————— 定义（渐变、纹理与陆地轮廓） ———————————————————————————————
def draw_defs():
    t, o, g, i, p, r = C["teal"], C["ochre"], C["gold"], C["ink"], C["paper"], C["cinnabar"]
    land_paths = []
    for poly in REAL["land"]:
        d = rings_to_d(poly["rings"])
        if d:
            land_paths.append(f'<path d="{d}"/>')
    land_defs = f'<g id="landmass">{"".join(land_paths)}</g>'
    return f'''<defs>
  <linearGradient id="sea-depth" x1="0" y1="0" x2="0.8" y2="1">
    <stop offset="0" stop-color="{t}" stop-opacity="0.15"/>
    <stop offset="0.5" stop-color="{t}" stop-opacity="0.29"/>
    <stop offset="1" stop-color="{t}" stop-opacity="0.46"/>
  </linearGradient>
  <linearGradient id="land-tint" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="{o}" stop-opacity="0.34"/>
    <stop offset="0.5" stop-color="{p}" stop-opacity="0"/>
    <stop offset="1" stop-color="{o}" stop-opacity="0.28"/>
  </linearGradient>
  <pattern id="pat-sea" width="64" height="30" patternUnits="userSpaceOnUse">
    <path d="M4 18 q6 -5 12 0 t12 0" fill="none" stroke="{t}" stroke-width="0.9" opacity="0.40"/>
    <path d="M36 8 q5 -4 10 0 t10 0" fill="none" stroke="{p}" stroke-width="0.9" opacity="0.32"/>
  </pattern>
  <pattern id="pat-loess" width="18" height="14" patternUnits="userSpaceOnUse">
    <path d="M2 3 l6 5 M10 9 l5 4 M12 2 l4 3" stroke="{i}" stroke-width="0.6" opacity="0.22" fill="none"/>
  </pattern>
  <pattern id="pat-hills" width="26" height="20" patternUnits="userSpaceOnUse">
    <path d="M2 15 q6 -9 12 0 M12 7 q5 -7 10 0" fill="none" stroke="{i}" stroke-width="0.8" opacity="0.26"/>
  </pattern>
  <pattern id="pat-marsh" width="30" height="14" patternUnits="userSpaceOnUse">
    <path d="M2 7 h10 M16 7 h9" stroke="{t}" stroke-width="0.8" opacity="0.32"/>
    <path d="M8 2 v4 M21 10 v3" stroke="{t}" stroke-width="0.6" opacity="0.26"/>
  </pattern>
  <pattern id="pat-plain" width="22" height="22" patternUnits="userSpaceOnUse">
    <path d="M3 6 l6 3 M12 15 l6 3" stroke="{o}" stroke-width="0.9" opacity="0.34"/>
  </pattern>
  <pattern id="pat-water" width="30" height="16" patternUnits="userSpaceOnUse">
    <path d="M3 8 q5 -4 10 0 t10 0" fill="none" stroke="{t}" stroke-width="0.8" opacity="0.38"/>
  </pattern>
  <pattern id="pat-desert" width="14" height="12" patternUnits="userSpaceOnUse">
    <circle cx="3" cy="3" r="0.9" fill="{i}" opacity="0.30"/>
    <circle cx="10" cy="8" r="0.8" fill="{o}" opacity="0.5"/>
  </pattern>
  {land_defs}
</defs>'''


# ——————————————————————————————— 海面（写实晕渲） ———————————————————————————————
SEA_LABELS = [
    ("渤海", 120.15, 38.55, 17, 3),
    ("黄海", 123.4, 35.4, 22, 5),
    ("东海", 125.6, 28.6, 26, 6),
    ("台湾海峡", 119.55, 23.85, 13, 2),
    ("南海", 115.2, 14.2, 30, 8),
    ("日本海", 135.2, 39.2, 22, 5),
    ("鄂霍次克海", 146.5, 54.0, 20, 4),
    ("太平洋", 146.5, 26.0, 26, 8),
    ("孟加拉湾", 88.5, 13.5, 22, 4),
    ("阿拉伯海", 64.5, 14.0, 22, 5),
    ("安达曼海", 96.5, 9.6, 15, 2),
    ("波斯湾", 52.0, 27.0, 16, 3),
    ("里海", 50.6, 41.6, 18, 4),
    ("咸海", 59.6, 45.3, 14, 2),
]


def draw_sea(pid, plain=False):
    """海面。plain=True 为游戏内清简底图：只留海面深浅，不施鱼鳞波、不置帆船。"""
    o = []
    o.append(f'<rect x="0" y="0" width="{W}" height="{H}" fill="url(#sea-depth)" data-sea="1"/>')
    if plain:
        return "\n".join(o)
    o.append(f'<rect x="0" y="0" width="{W}" height="{H}" fill="url(#pat-sea)" opacity="0.88"/>')
    rng = random.Random((sum(ord(c) for c in pid) * 17) ^ 0x51A7)
    placed = 0
    for _ in range(420):
        lon = rng.uniform(LON0 + 0.3, LON1 - 0.3)
        lat = rng.uniform(LAT0 + 0.3, LAT1 - 0.3)
        if on_land(lon, lat):
            continue
        x, y = P(lon, lat)
        if x < 20 or x > W - 20 or y < 15 or y > H - 70:
            continue
        kind = rng.random()
        if kind < 0.62:
            w = rng.uniform(14, 30)
            o.append(
                f'<path d="M{f(x)} {f(y)} q{f(w*0.18)} -4 {f(w*0.36)} 0 t{f(w*0.36)} 0" fill="none" stroke="{C["teal"]}" '
                f'stroke-width="{f(rng.uniform(1.0, 1.7))}" opacity="{f(rng.uniform(0.2, 0.36))}" stroke-linecap="round"/>'
            )
        else:
            w = rng.uniform(10, 20)
            o.append(
                f'<path d="M{f(x)} {f(y)} q{f(w*0.2)} -3.4 {f(w*0.4)} 0 t{f(w*0.4)} 0" fill="none" stroke="{C["paper"]}" '
                f'stroke-width="1.3" opacity="{f(rng.uniform(0.36, 0.56))}" stroke-linecap="round"/>'
            )
        placed += 1
        if placed >= 170:
            break
    for name, lon, lat, fs, ls in SEA_LABELS:
        x, y = P(lon, lat)
        o.append(
            f'<text x="{f(x)}" y="{f(y)}" text-anchor="middle" font-family="{FONT_TITLE}" font-size="{fs}" '
            f'fill="{C["teal"]}" opacity="0.5" letter-spacing="{ls}">{name}</text>'
        )
    # 近海帆船（写意）
    ships = [
        (122.45, 30.2, 1.35), (123.05, 25.0, 1.2), (123.7, 21.5, 1.1), (122.1, 36.1, 1.05),
        (119.9, 38.1, 0.95), (129.6, 34.4, 1.05), (106.9, 10.3, 1.0), (100.6, 7.2, 0.95),
    ]
    for lon, lat, sc in ships:
        x, y = P(lon, lat)
        o.append(
            f'<g transform="translate({f(x)},{f(y)}) scale({sc})" opacity="0.74">'
            f'<path d="M-11 4 L11 4 L7 8 L-7 8 Z" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.9"/>'
            f'<line x1="0" y1="-14" x2="0" y2="4" stroke="{C["ink"]}" stroke-width="1"/>'
            f'<path d="M0 -14 L9 2 L0 2 Z" fill="{C["ochre"]}" stroke="{C["ink"]}" stroke-width="0.8"/>'
            f'<path d="M-1 -9 L-7 2 L-1 2 Z" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.7"/></g>'
        )
    return "\n".join(o)


# ——————————————————————————————— 海陆轮廓（Natural Earth 真实海岸线） ———————————————————————————————
def draw_land(pid):
    t, i, p = C["teal"], C["ink"], C["paper"]
    o = [f'<g data-land-basemap="natural-earth-50m">']
    for wd, op in [(56, 0.045), (34, 0.06), (18, 0.08), (8, 0.11)]:
        o.append(f'<use href="#landmass" fill="none" stroke="{t}" stroke-width="{wd}" opacity="{op}" stroke-linejoin="round"/>')
    o.append(f'<use href="#landmass" fill="{p}"/>')
    o.append(f'<use href="#landmass" fill="url(#land-tint)"/>')
    o.append(f'<use href="#landmass" fill="none" stroke="{t}" stroke-width="2.1" opacity="0.88" stroke-linejoin="round"/>')
    o.append(f'<use href="#landmass" fill="none" stroke="{i}" stroke-width="0.7" opacity="0.38" transform="translate(0.8 1.1)"/>')
    o.append("</g>")
    return "\n".join(o)


# ——————————————————————————————— 地形区（真实山脉、高原、平原、沙漠、盆地、苔原、低地） ———————————————————————————————
PHYSIO_STYLE = {
    "Range/mtn": (C["ochre"], 0.29, "url(#pat-hills)", 0.56),
    "Plateau":   (C["ochre"], 0.25, "url(#pat-loess)", 0.54),
    "Plain":     (C["ochre"], 0.10, "url(#pat-plain)", 0.44),
    "Desert":    (C["ochre"], 0.31, "url(#pat-desert)", 0.72),
    "Basin":     (C["ochre"], 0.12, "url(#pat-plain)", 0.30),
    "Tundra":    (C["teal"], 0.09, "url(#pat-marsh)", 0.52),
    "Lowland":   (C["teal"], 0.07, "url(#pat-marsh)", 0.46),
    "Valley":    (C["ochre"], 0.11, "url(#pat-plain)", 0.36),
}
PHYSIO_PRIORITY_ZH = {
    "青藏高原": 30, "喜马拉雅山脉": 29, "天山山脉": 27, "昆仑山脉": 26, "蒙古高原": 25,
    "中西伯利亞高原": 25, "中西伯利亚高原": 25, "西西伯利亚平原": 25, "东北平原": 24, "华北平原": 24,
    "塔里木盆地": 24, "黄土高原": 24, "云贵高原": 23, "四川盆地": 23, "大漠": 23,
    "哈萨克草原": 23, "图兰低地": 23, "东西伯利亚": 22, "乌斯秋尔特高原": 21, "德干高原": 21,
}


def draw_terrain(pid):
    o = []
    placer = LabelPlacer(pad=14)
    label_jobs = []
    for reg in REAL["physio"]:
        kind = reg["kind"]
        base, bop, pat, pop = PHYSIO_STYLE.get(kind, (C["ochre"], 0.1, "url(#pat-plain)", 0.3))
        d = rings_to_d(reg["rings"])
        if not d:
            continue
        o.append(f'<path d="{d}" fill="{base}" opacity="{bop}" fill-rule="evenodd" data-physio="{esc(reg["name"])}"/>')
        o.append(f'<path d="{d}" fill="{pat}" opacity="{pop}" fill-rule="evenodd"/>')
        if kind == "Range/mtn":
            o.append(f'<path d="{d}" fill="none" stroke="{C["ink"]}" stroke-width="0.8" opacity="0.16" stroke-dasharray="7 6"/>')
        zh = reg.get("name_zh") or ""
        if zh:
            label_jobs.append((reg, zh))
    # 历史底图的精细核心地形晕染（关中、山东丘陵、江汉、太湖、闽浙、岭南等）
    tex_fill = {
        "loess": ("url(#pat-loess)", 0.86),
        "plain": ("url(#pat-plain)", 0.9),
        "hills": ("url(#pat-hills)", 0.9),
        "basin": ("url(#pat-plain)", 0.8),
        "marsh": ("url(#pat-marsh)", 0.95),
        "water": ("url(#pat-water)", 0.9),
    }
    for reg in DATA["terrainRegions"]:
        pts = [P(*c) for c in reg["polygon"]]
        d = smooth(pts, closed=True, tension=0.16)
        base = C["ochre"] if reg["texture"] not in ("water", "marsh") else C["teal"]
        base_op = {"loess": 0.13, "plain": 0.04, "hills": 0.09, "basin": 0.07, "marsh": 0.12, "water": 0.16}[reg["texture"]]
        o.append(f'<path d="{d}" fill="{base}" opacity="{base_op}" data-terrain="{reg["id"]}"/>')
        pat, pop = tex_fill[reg["texture"]]
        o.append(f'<path d="{d}" fill="{pat}" opacity="{pop}" data-terrain-pattern="{reg["id"]}"/>')
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        fs = 11.5
        o.append(
            f'<text x="{f(cx)}" y="{f(cy)}" text-anchor="middle" font-family="{FONT_TITLE}" font-size="{fs}" '
            f'fill="{C["ink"]}" opacity="0.22" letter-spacing="3">{reg["name"]}</text>'
        )
    # 主要地形区名称（择要标注）
    label_jobs.sort(key=lambda it: (-PHYSIO_PRIORITY_ZH.get(it[1], 0), it[0]["rank"], len(it[1])))
    for reg, zh in label_jobs:
        if len(zh) > 9:
            continue
        if reg["kind"] in ("Range/mtn", "Lowland", "Valley", "Tundra") and reg["rank"] > 2 and zh not in PHYSIO_PRIORITY_ZH:
            continue
        if reg["kind"] in ("Plateau", "Plain", "Desert", "Basin") and reg["rank"] > 3:
            continue
        x, y = P(*reg["center"])
        if x < 60 or x > W - 60 or y < 70 or y > H - 80:
            continue
        pr = PHYSIO_PRIORITY_ZH.get(zh, 0)
        fs = 28 if pr >= 25 else (23 if pr >= 20 else (19 if reg["kind"] in ("Plateau", "Desert", "Plain", "Basin") else 17))
        pos = placer.place(x, y, zh, priority=-pr, font_size=fs, center=True)
        if pos:
            lx, ly = pos
            ls = 5 if fs >= 24 else 2
            op = 0.42 if fs >= 23 else 0.36
            o.append(
                f'<text x="{f(lx)}" y="{f(ly + fs * 0.35)}" text-anchor="middle" font-family="{FONT_TITLE}" font-size="{fs}" '
                f'fill="{C["ink"]}" opacity="{op}" letter-spacing="{ls}" stroke="{C["paper"]}" stroke-width="2.6" stroke-opacity="0.62" paint-order="stroke">{zh}</text>'
            )
    return "\n".join(o)


# ——————————————————————————————— 经纬网（随投影弯曲） ———————————————————————————————
def draw_grid():
    o = []
    for lon in range(50, 151, 10):
        pts = [P(lon, lat) for lat in range(int(LAT0), int(LAT1) + 1, 2)]
        o.append(f'<path d="{poly_d(pts, False)}" fill="none" stroke="{C["gold"]}" stroke-width="0.9" opacity="0.32"/>')
        x, y = P(lon, 68)
        if 30 < y < H - 30 and 30 < x < W - 30:
            o.append(f'<text x="{f(x)}" y="{f(y - 6)}" text-anchor="middle" font-family="{FONT_BODY}" font-size="13" fill="{C["ink"]}" opacity="0.5">{lon}°E</text>')
    for lat in range(10, 71, 10):
        pts = [P(lon, lat) for lon in range(int(LON0), int(LON1) + 1, 2)]
        o.append(f'<path d="{poly_d(pts, False)}" fill="none" stroke="{C["gold"]}" stroke-width="0.9" opacity="0.32"/>')
        x, y = P(47, lat)
        if 26 < y < H - 70 and 20 < x < W - 20:
            o.append(f'<text x="{f(x + 4)}" y="{f(y - 4)}" font-family="{FONT_BODY}" font-size="13" fill="{C["ink"]}" opacity="0.5">{lat}°N</text>')
    return "\n".join(o)


# ——————————————————————————————— 山脉（皴法＋背光压暗） ———————————————————————————————
def draw_mountains():
    o = []
    rng = random.Random(20261226)
    placer = LabelPlacer(pad=12)
    items = sorted(DATA["mountains"], key=lambda m: (-m["level"], m["name"]))
    for m in items:
        pts = [P(*c) for c in m["ridge"]]
        dense = []
        for a, b in zip(pts, pts[1:]):
            steps = max(2, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 8))
            for i in range(steps):
                t = i / steps
                dense.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        dense.append(pts[-1])
        h = {1: 4.2, 2: 6.4, 3: 8.8}[m["level"]]
        d_ridge = smooth(pts, tension=0.18)
        o.append(f'<g {attrs("mtn_" + m["id"], "mountain", m["name"], m["ridge"][0][0], m["ridge"][0][1])}>')
        o.append(f'<path d="{d_ridge}" fill="none" stroke="{C["ochre"]}" stroke-width="{f(h*2.0)}" stroke-linecap="round" opacity="0.28"/>')
        o.append(f'<path d="{d_ridge}" fill="none" stroke="{C["ink"]}" stroke-width="{f(h*0.55)}" stroke-linecap="round" opacity="0.10"/>')
        idx = 0
        while idx < len(dense):
            x, y = dense[idx]
            idx += rng.randint(2, 3)
            jx, jy = rng.uniform(-1.8, 1.8), rng.uniform(-1.4, 1.4)
            hh = h * rng.uniform(0.72, 1.28)
            ww = hh * rng.uniform(0.85, 1.35)
            # 背光山体
            o.append(
                f'<path d="M{f(x-ww*1.15+jx+h*0.22)} {f(y+hh*0.22+jy)} Q{f(x-ww*0.4+jx+h*0.22)} {f(y-hh*0.55+jy)} {f(x+ww*0.2+jx+h*0.22)} {f(y-hh*0.78+jy)} '
                f'L{f(x+ww*1.1+jx+h*0.22)} {f(y+hh*0.22+jy)} Z" fill="{C["ochre"]}" stroke="{C["ink"]}" stroke-width="0.4" opacity="0.42"/>'
            )
            o.append(
                f'<path d="M{f(x-ww+jx)} {f(y+hh*0.22+jy)} Q{f(x-ww*0.35+jx)} {f(y-hh*0.35+jy)} {f(x+jx)} {f(y-hh+jy)} '
                f'Q{f(x+ww*0.35+jx)} {f(y-hh*0.4+jy)} {f(x+ww+jx)} {f(y+hh*0.22+jy)} Z" fill="{C["ochre"]}" stroke="{C["ink"]}" stroke-width="0.5" opacity="0.62"/>'
            )
            o.append(
                f'<path d="M{f(x+jx)} {f(y-hh+jy)} Q{f(x+ww*0.35+jx)} {f(y-hh*0.4+jy)} {f(x+ww+jx)} {f(y+hh*0.2+jy)} L{f(x+ww*0.18+jx)} {f(y+hh*0.2+jy)} '
                f'Q{f(x+ww*0.12+jx)} {f(y-hh*0.45+jy)} {f(x+jx)} {f(y-hh+jy)} Z" fill="{C["ink"]}" opacity="0.2"/>'
            )
            o.append(
                f'<path d="M{f(x+jx)} {f(y-hh+jy)} Q{f(x-ww*0.24+jx)} {f(y-hh*0.52+jy)} {f(x-ww*0.5+jx)} {f(y-hh*0.05+jy)} L{f(x-ww*0.2+jx)} {f(y-hh*0.1+jy)} '
                f'Q{f(x-ww*0.06+jx)} {f(y-hh*0.5+jy)} {f(x+jx)} {f(y-hh+jy)} Z" fill="{C["paper"]}" opacity="0.42"/>'
            )
        o.append(f'<path d="{d_ridge}" fill="none" stroke="{C["ink"]}" stroke-width="0.5" opacity="0.26"/>')
        o.append("</g>")
        mx, my = pts[len(pts) // 2]
        fs = 15 if m["level"] >= 2 else 13
        pos = placer.place(mx + 4, my - h * 1.5, m["name"], priority=-m["level"], font_size=fs, offsets=TIGHT_OFFSETS)
        if pos:
            lx, ly = pos
            o.append(
                f'<text x="{f(lx)}" y="{f(ly + fs * 0.35)}" text-anchor="middle" font-family="{FONT_TITLE}" font-size="{fs}" fill="{C["ink"]}" '
                f'opacity="0.76" stroke="{C["paper"]}" stroke-width="2.8" paint-order="stroke">{m["name"]}</text>'
            )
    return "\n".join(o)


# ——————————————————————————————— 真实河湖（Natural Earth） ———————————————————————————————
REAL_RIVER_LABELS = {
    "Ob": 1, "Irtysh": 1, "Ertis": 0, "Ertix": 0, "Tobol": 0.5, "Yenisey": 1, "Angara": 0.8,
    "Lower Tunguska": 0.5, "Selenge (Selenga)": 0.7, "Lena": 1, "Aldan": 0.6, "Vilyuy": 0.5,
    "Olenëk": 0.5, "Kolyma": 0.8, "Indigirka": 0.6, "Amur": 1, "Heilong Jiang": 0, "Argun’": 0.8,
    "Songhua": 0.8, "Liao": 0.7, "Xiliao": 0.5, "Syr Darya": 1, "Amu  Darya": 1, "Panj": 0.6,
    "Helmand": 0.6, "Ural": 0.9, "Volga": 1, "Kama": 0.6, "Pechora": 0.6, "Indus": 1,
    "Sutlej": 0.6, "Chenab": 0.5, "Ganges": 1, "Yamuna": 0.6, "Brahmaputra": 1, "Yarlung": 0.8,
    "Salween": 0.9, "Nu": 0.5, "Ayeyarwady": 1, "Irrawaddy Delta": 0, "Mekong": 1, "Lancang": 0.7,
    "Hong": 0.8, "Tarim": 0.9, "Yarkant": 0.6, "Konqi": 0.5, "Krishna": 0.5, "Godävari": 0.5,
    "Tigris": 0.6, "Euphrates": 0.6, "Severnaya Dvina": 0.5, "Vychegda": 0.4, "Khatanga": 0.5,
    "Taz": 0.4, "Dihang": 0, "Kyzyl-Khem": 0.5, "Malyy Yenisey": 0.5, "Verkhniy Yenisey": 0.6,
}


def draw_real_water(pid):
    """Natural Earth 真实湖泊、河流（域内除中国本部历史水系外的其余水系）。"""
    o = []
    placer_lake = LabelPlacer(pad=10)
    placer_river = LabelPlacer(pad=8)
    for lk in REAL["lakes"]:
        d = rings_to_d(lk["rings"])
        if not d:
            continue
        o.append(f'<path d="{d}" fill="{C["teal"]}" fill-opacity="0.30" fill-rule="evenodd" stroke="{C["teal"]}" stroke-width="1.2" stroke-opacity="0.8"/>')
        o.append(f'<path d="{d}" fill="url(#pat-water)" opacity="0.75" fill-rule="evenodd"/>')
    seen_lake = set()
    for lk in sorted(REAL["lakes"], key=lambda x: x["rank"]):
        zh = lk.get("name_zh") or ""
        if not zh or zh in seen_lake:
            continue
        seen_lake.add(zh)
        x, y = P(*lk["center"])
        if x < 30 or x > W - 30 or y < 70 or y > H - 60:
            continue
        fs = 18 if len(zh) <= 4 and lk["rank"] == 0 else 15
        pos = placer_lake.place(x, y, zh, priority=0, font_size=fs)
        if pos:
            lx, ly = pos
            o.append(
                f'<text x="{f(lx)}" y="{f(ly + fs * 0.35)}" text-anchor="middle" font-family="{FONT_BODY}" font-size="{fs}" fill="{C["teal"]}" '
                f'opacity="0.86" stroke="{C["paper"]}" stroke-width="2.8" paint-order="stroke">{zh}</text>'
            )
    # 河流
    river_jobs = []
    for rv in REAL["rivers"]:
        rank = rv["rank"]
        wd = 2.8 if rank <= 2 else (2.2 if rank == 3 else (1.8 if rank == 4 else 1.4))
        ds = [poly_d([P(lon, lat) for lon, lat in path], False) for path in rv["paths"]]
        ds = [d for d in ds if d]
        if not ds:
            continue
        o.append(f'<g data-real-river="{esc(rv["name"])}">')
        for d in ds:
            o.append(f'<path d="{d}" fill="none" stroke="{C["paper"]}" stroke-width="{f(wd + 2.2)}" opacity="0.4" stroke-linecap="round" stroke-linejoin="round"/>')
        for d in ds:
            o.append(f'<path d="{d}" fill="none" stroke="{C["teal"]}" stroke-width="{f(wd)}" opacity="0.72" stroke-linecap="round" stroke-linejoin="round"/>')
        o.append("</g>")
        zh = rv.get("name_zh") or ""
        score = REAL_RIVER_LABELS.get(rv["name"], 0)
        if zh and score > 0:
            longest = max(rv["paths"], key=len)
            mid = longest[len(longest) // 2]
            river_jobs.append((score, zh, P(*mid)))
    river_jobs.sort(key=lambda j: -j[0])
    placed_rivers = 0
    for score, zh, (x, y) in river_jobs:
        if placed_rivers >= 34:
            break
        fs = 17 if score >= 1 else 14.5
        pos = placer_river.place(x, y, zh, priority=0, font_size=fs)
        if pos:
            lx, ly = pos
            o.append(
                f'<text x="{f(lx)}" y="{f(ly + fs * 0.35)}" text-anchor="middle" font-family="{FONT_BODY}" font-size="{fs}" fill="{C["teal"]}" '
                f'opacity="0.82" stroke="{C["paper"]}" stroke-width="2.8" paint-order="stroke">{zh}</text>'
            )
            placed_rivers += 1
    return "\n".join(o)


# ——————————————————————————————— 历史河湖水系（黄河故道、运河、湖泊变迁） ———————————————————————————————
def draw_rivers(pid):
    o = []
    placer = LabelPlacer(pad=6)
    jobs = []
    for rv in DATA["rivers"]:
        if not active(rv, pid):
            continue
        pts = [P(*c) for c in rv["path"]]
        d = smooth(pts, tension=0.18)
        w = rv["width"] * 1.05
        is_canal = rv["id"].startswith("canal_")
        col = C["teal"] if not is_canal else C["ink"]
        dash = ' stroke-dasharray="10,3"' if is_canal else ""
        mid = rv["path"][len(rv["path"]) // 2]
        o.append(
            f'<g {attrs(rv["id"], "canal" if is_canal else "river", rv["name"], mid[0], mid[1])}>'
            f'<path d="{d}" fill="none" stroke="{C["ochre"]}" stroke-width="{f(w+5)}" opacity="0.26" stroke-linecap="round"/>'
            f'<path d="{d}" fill="none" stroke="{C["paper"]}" stroke-width="{f(w+2.4)}" opacity="0.7" stroke-linecap="round"/>'
            f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{f(w)}" opacity="0.82" stroke-linecap="round"{dash}/>'
            f'<path d="{d}" fill="none" stroke="{C["paper"]}" stroke-width="{f(max(0.5, w*0.22))}" opacity="0.4"/></g>'
        )
        mx, my = pts[len(pts) // 2]
        jobs.append((rv["name"], mx + 8, my - 7, -8))
    for name, mx, my, rot in jobs:
        fs = 15
        pos = placer.place(mx, my, name, priority=0, font_size=fs, offsets=[(0, 0), (0.8, -0.9), (-0.8, -0.9), (0.8, 0.9), (-0.8, 0.9), (0, -1.8), (0, 1.8)])
        if pos:
            lx, ly = pos
            o.append(
                f'<text x="{f(lx)}" y="{f(ly + fs * 0.35)}" text-anchor="middle" font-family="{FONT_BODY}" font-size="{fs}" fill="{C["teal"]}" opacity="0.9" '
                f'stroke="{C["paper"]}" stroke-width="2.8" paint-order="stroke" transform="rotate({rot} {f(lx)} {f(ly)})">{name}</text>'
            )
    return "\n".join(o)


def draw_lakes(pid):
    o = []
    placer = LabelPlacer(pad=4)
    for lk in DATA["lakes"]:
        if not active(lk, pid):
            continue
        pts = [P(*c) for c in lk["shape"]]
        cx, cy = P(*lk["center"])
        d = smooth(pts, closed=True, tension=0.2)
        o.append(
            f'<g {attrs(lk["id"], "lake", lk["name"], lk["center"][0], lk["center"][1])}>'
            f'<path d="{d}" fill="{C["teal"]}" opacity="0.36" stroke="{C["teal"]}" stroke-width="1.6"/>'
            f'<path d="{d}" fill="url(#pat-water)" opacity="0.8"/></g>'
        )
        fs = 15.5
        pos = placer.place(cx, cy - 14, lk["name"], priority=0, font_size=fs)
        if pos:
            lx, ly = pos
            o.append(
                f'<text x="{f(lx)}" y="{f(ly + fs * 0.35)}" text-anchor="middle" font-family="{FONT_BODY}" font-size="{fs}" fill="{C["ink"]}" '
                f'opacity="0.85" stroke="{C["paper"]}" stroke-width="2.8" paint-order="stroke">{lk["name"]}</text>'
            )
    return "\n".join(o)


# ——————————————————————————————— 路线 ———————————————————————————————
def draw_routes(pid, kinds=None):
    """交通迁徙线。kinds 给定时只绘其中若干类（清简底图仅留运河，视同水系）。"""
    o = []
    style = {
        "road":      (C["cinnabar"], "7,4", 2.0, 0.74),
        "canal":     (C["teal"], "10,2,2,2", 2.3, 0.8),
        "migration": (C["cinnabar"], "3,4", 2.2, 0.86),
        "sea":       (C["teal"], "2,5", 2.2, 0.78),
    }
    for rt in DATA["routes"]:
        if rt["period"] != pid:
            continue
        if kinds is not None and rt["kind"] not in kinds:
            continue
        pts = [P(*c) for c in rt["path"]]
        col, dash, w, op = style[rt["kind"]]
        d = smooth(pts, tension=0.16)
        o.append(
            f'<g {attrs(rt["id"], rt["kind"], rt["name"])}>'
            f'<path d="{d}" fill="none" stroke="{C["paper"]}" stroke-width="{f(w+2.4)}" opacity="0.6"/>'
            f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{f(w)}" stroke-dasharray="{dash}" opacity="{op}" stroke-linecap="round"/></g>'
        )
        a = pts[int(len(pts) * 0.62)]
        b = pts[min(len(pts) - 1, int(len(pts) * 0.62) + 1)]
        ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        o.append(
            f'<path d="M-6 -3 L0 0 L-6 3" transform="translate({f(a[0])},{f(a[1])}) rotate({f(ang)})" '
            f'fill="none" stroke="{col}" stroke-width="1.6" opacity="{op}"/>'
        )
    return "\n".join(o)


# ——————————————————————————————— 城邑与地标 ———————————————————————————————
def pseudo3d_city(x, y, kind, scale=1.42):
    o = [f'<g transform="translate({f(x)},{f(y)}) scale({scale})">']
    if kind == "capital":
        o.append(f'<path d="M-14 3 L0 -4 L14 3 L0 10 Z" fill="{C["ochre"]}" stroke="{C["ink"]}" stroke-width="0.8"/>')
        o.append(f'<path d="M-12 2 L-12 -8 L0 -14 L12 -8 L12 2 L0 -4 Z" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.9"/>')
        o.append(f'<path d="M-13 -8 L0 -19 L13 -8 L0 -14 Z" fill="{C["cinnabar"]}" stroke="{C["ink"]}" stroke-width="0.9"/>')
        o.append(f'<rect x="-3" y="-1" width="6" height="3" fill="{C["cinnabar"]}"/>')
    elif kind == "port":
        o.append(f'<path d="M-9 4 L9 4 L5 7 L-5 7 Z" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.9"/>')
        o.append(f'<line x1="0" y1="-10" x2="0" y2="4" stroke="{C["ink"]}" stroke-width="1"/>')
        o.append(f'<path d="M0 -10 L7 2 L0 2 Z" fill="{C["teal"]}" stroke="{C["ink"]}" stroke-width="0.8"/>')
    elif kind == "fort":
        o.append(f'<path d="M-8 5 V-3 h2 v-3 h3 v3 h3 v-3 h3 v3 h2 v8 Z" fill="{C["paper"]}" stroke="{C["cinnabar"]}" stroke-width="1.1"/>')
    elif kind == "academy":
        o.append(f'<path d="M-8 3 V-3 L0 -9 L8 -3 V3 Z" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.9"/>')
        o.append(f'<path d="M-10 -3 L0 -11 L10 -3" fill="none" stroke="{C["cinnabar"]}" stroke-width="1.3"/>')
    elif kind == "clan":
        o.append(f'<path d="M-8 4 V-3 L0 -9 L8 -3 V4 Z" fill="{C["gold"]}" stroke="{C["ink"]}" stroke-width="0.9"/>')
        o.append(f'<rect x="-10" y="-6" width="20" height="2.4" fill="{C["cinnabar"]}"/>')
    elif kind == "site":
        o.append(f'<circle r="4.5" fill="{C["gold"]}" stroke="{C["ink"]}" stroke-width="0.9"/><circle r="1.6" fill="{C["cinnabar"]}"/>')
    else:
        o.append(f'<rect x="-4.2" y="-4.2" width="8.4" height="8.4" fill="{C["paper"]}" stroke="{C["cinnabar"]}" stroke-width="1.5"/>')
    o.append("</g>")
    return "".join(o)


def draw_settlements(pid):
    o = []
    placer = LabelPlacer(pad=6)
    prio = {"capital": 0, "port": 1, "clan": 2, "city": 3, "commandery": 4, "site": 5}
    items = [s for s in DATA["settlements"] if active(s, pid)]
    seen = {}
    for s in items:
        key = (round(s["lon"], 2), round(s["lat"], 2))
        if key in seen and prio.get(s["kind"], 6) >= prio.get(seen[key]["kind"], 6):
            continue
        seen[key] = s
    ordered = sorted(seen.values(), key=lambda s: (prio.get(s["kind"], 6), s["name"]))
    catalog = []
    for s in ordered:
        x, y = P(s["lon"], s["lat"])
        kind = s["kind"]
        s_extra = f'data-modern="{esc(s["modern"])}" data-source="{esc(s["source"])}"'
        o.append(
            f'<g {attrs(s["id"], kind, s["name"], s["lon"], s["lat"], s_extra)}>{pseudo3d_city(x, y, kind)}'
            f'<title>{esc(s["name"])}（{esc(s["modern"])}）｜{esc(s["source"])}</title></g>'
        )
        fs = 24 if kind == "capital" else (19.5 if kind in ("port", "clan", "commandery") else 16.5)
        pos = placer.place(x, y, s["name"], prio.get(kind, 6), fs, offsets=TIGHT_OFFSETS)
        if pos:
            lx, ly = pos
            col = C["cinnabar"] if kind == "capital" else C["ink"]
            fw = "bold" if kind in ("capital", "port", "clan") else "normal"
            o.append(
                f'<text class="map-label" x="{f(lx)}" y="{f(ly + fs * 0.35)}" text-anchor="middle" font-family="{FONT_TITLE}" '
                f'font-size="{fs}" font-weight="{fw}" fill="{col}" stroke="{C["paper"]}" stroke-width="4" paint-order="stroke">{s["name"]}</text>'
            )
        catalog.append({
            "id": s["id"], "name": s["name"], "kind": kind, "lon": s["lon"], "lat": s["lat"],
            "modern": s["modern"], "source": s["source"], "layer": "settlements", "interactive": True,
        })
    return "\n".join(o), catalog


def draw_landmarks(pid):
    o = []
    placer = LabelPlacer(pad=4)
    items = [l for l in DATA["landmarks"] if active(l, pid)]
    catalog = []
    for l in items:
        x, y = P(l["lon"], l["lat"])
        kind = l["kind"]
        if kind == "pass":
            sym = f'<path d="M-6 4 V-3 h2 v-3 h2 v3 h2 v-3 h2 v3 h2 v7 Z" fill="{C["paper"]}" stroke="{C["cinnabar"]}" stroke-width="1"/>'
        elif kind == "academy":
            sym = f'<path d="M-6 3 V-2 L0 -7 L6 -2 V3 Z M-8 -2 L0 -9 L8 -2" fill="{C["gold"]}" stroke="{C["ink"]}" stroke-width="0.9"/>'
        elif kind in ("port_site", "clan_site"):
            sym = f'<path d="M-5 4 L0 -5 L5 4 Z" fill="{C["cinnabar"]}" stroke="{C["ink"]}" stroke-width="0.8"/>'
        elif kind == "ancestral":
            sym = f'<path d="M-7 -3 H7 M-5 -3 V4 H5 V-3 M-8 -5 L0 -9 L8 -5" fill="{C["paper"]}" stroke="{C["cinnabar"]}" stroke-width="1"/>'
        elif kind == "tower":
            sym = f'<path d="M-4 4 V-5 L0 -9 L4 -5 V4 Z M-6 -5 L0 -11 L6 -5" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.9"/>'
        elif kind == "ferry":
            sym = f'<path d="M-7 3 L7 3 L4 6 L-4 6 Z M0 -7 L0 3 M0 -7 L5 1 L0 1 Z" fill="{C["paper"]}" stroke="{C["teal"]}" stroke-width="0.9"/>'
        elif kind == "bridge":
            sym = f'<path d="M-8 3 Q0 -5 8 3 M-8 5 H8" fill="none" stroke="{C["ink"]}" stroke-width="1.2"/>'
        elif kind == "industry":
            sym = f'<path d="M-6 4 L0 -5 L6 4 Z M-4 4 V0 H4 V4" fill="{C["gold"]}" stroke="{C["cinnabar"]}" stroke-width="0.9"/>'
        elif kind == "temple":
            sym = f'<path d="M-7 4 V-2 L0 -8 L7 -2 V4 Z M-9 -2 L0 -10 L9 -2" fill="{C["paper"]}" stroke="{C["cinnabar"]}" stroke-width="0.9"/>'
        elif kind == "observatory":
            sym = f'<path d="M-6 4 L0 -6 L6 4 Z M-4 4 H4" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.9"/><circle cy="-7" r="1.6" fill="{C["cinnabar"]}"/>'
        else:
            sym = f'<circle r="4" fill="{C["gold"]}" stroke="{C["ink"]}" stroke-width="0.9"/>'
        l_extra = f'data-source="{esc(l["source"])}"'
        o.append(
            f'<g {attrs(l["id"], l["kind"], l["name"], l["lon"], l["lat"], l_extra)}>'
            f'<g transform="translate({f(x)},{f(y)}) scale(1.34)">{sym}</g>'
            f'<title>{esc(l["name"])}｜{esc(l["source"])}</title></g>'
        )
        fs = 15
        pos = placer.place(x, y, l["name"], 7, fs, offsets=TIGHT_OFFSETS)
        if pos:
            lx, ly = pos
            o.append(
                f'<text class="map-label" x="{f(lx)}" y="{f(ly + fs * 0.35)}" text-anchor="middle" font-family="{FONT_BODY}" font-size="{fs}" '
                f'fill="{C["ink"]}" opacity="0.92" stroke="{C["paper"]}" stroke-width="3" paint-order="stroke">{l["name"]}</text>'
            )
        catalog.append({
            "id": l["id"], "name": l["name"], "kind": l["kind"], "lon": l["lon"], "lat": l["lat"],
            "source": l["source"], "layer": "landmarks", "interactive": True,
        })
    return "\n".join(o), catalog


# ——————————————————————————————— 风物装饰 ———————————————————————————————
def draw_decor(pid, catalog):
    rng = random.Random((sum(ord(c) for c in pid) * 31) ^ 0x3C5B)
    o = [f'<g class="map-foreground-detail">']
    count = 0
    for _ in range(260):
        lon = rng.uniform(LON0 + 0.8, LON1 - 0.8)
        lat = rng.uniform(LAT0 + 0.8, LAT1 - 1.2)
        if not on_land(lon, lat):
            continue
        x, y = P(lon, lat)
        if x < 30 or x > W - 30 or y < 80 or y > H - 120:
            continue
        kind = rng.choice(["tree", "tree", "tree", "cloud", "field", "reed"])
        if kind == "tree":
            o.append(
                f'<g transform="translate({f(x)},{f(y)})" opacity="0.58">'
                f'<path d="M0 0 V6" stroke="{C["ink"]}" stroke-width="0.8"/><path d="M0 1.5 L-3.8 4.5 M0 1.5 L3.8 4.5" stroke="{C["ink"]}" stroke-width="0.55"/>'
                f'<path d="M-4.2 5.5 L0 -3.6 L4.2 5.5 M-2.6 2 L0 -5.2 L2.6 2" fill="{C["teal"]}" stroke="{C["ink"]}" stroke-width="0.5" opacity="0.8"/></g>'
            )
        elif kind == "cloud":
            o.append(
                f'<path d="M{f(x-12)} {f(y)} q4.5 -5.5 9.8 -1.4 q5.2 -4.8 10.4 0.6 q3.8 -2 6.4 2" fill="none" stroke="{C["ink"]}" stroke-width="0.6" opacity="0.3" stroke-linecap="round"/>'
            )
        elif kind == "field":
            o.append(
                f'<g transform="translate({f(x)},{f(y)})" opacity="0.30"><path d="M-8 0 H8 M-8 3.6 H8 M-4 -3 V6 M2.6 -3 V6" stroke="{C["gold"]}" stroke-width="0.65" fill="none"/></g>'
            )
        else:
            o.append(
                f'<g transform="translate({f(x)},{f(y)})" opacity="0.46"><path d="M0 3 V-4 M-2.2 3 V-2.4 M2.2 3 V-3 M-3.6 3 q3.6 -2.2 7.2 0" stroke="{C["teal"]}" stroke-width="0.6" fill="none"/></g>'
            )
        count += 1
        if count >= 150:
            break
    # 云端飞鸟
    birds = [(118.6, 32.6), (121.0, 28.4), (124.6, 24.2), (130.4, 30.2), (139.5, 38.2), (108.6, 11.8), (119.8, 37.0), (142.0, 30.5)]
    for lon, lat in birds:
        x, y = P(lon, lat)
        o.append(
            f'<path d="M{f(x-7)} {f(y)} q4 -4 8 0 q4 -4 8 0" fill="none" stroke="{C["ink"]}" stroke-width="1.1" opacity="0.4" stroke-linecap="round"/>'
        )
    o.append("</g>")
    for rt in DATA["routes"]:
        if rt["period"] == pid:
            catalog.append({
                "id": rt["id"], "name": rt["name"], "kind": rt["kind"],
                "lon": rt["path"][0][0], "lat": rt["path"][0][1],
                "source": rt["source"], "layer": "routes", "interactive": True, "path": rt["path"],
            })
    for rv in DATA["rivers"]:
        if active(rv, pid):
            catalog.append({
                "id": rv["id"], "name": rv["name"], "kind": "canal" if rv["id"].startswith("canal_") else "river",
                "lon": rv["path"][len(rv["path"]) // 2][0], "lat": rv["path"][len(rv["path"]) // 2][1],
                "source": "《中国历史地理概述》与断代水利史", "layer": "water", "interactive": True,
            })
    for lk in DATA["lakes"]:
        if active(lk, pid):
            catalog.append({
                "id": lk["id"], "name": lk["name"], "kind": "lake", "lon": lk["center"][0], "lat": lk["center"][1],
                "source": "《中国历史时期东部平原的水系变迁》", "layer": "water", "interactive": True,
            })
    for m in DATA["mountains"]:
        catalog.append({
            "id": "mtn_" + m["id"], "name": m["name"], "kind": "mountain",
            "lon": m["ridge"][0][0], "lat": m["ridge"][0][1],
            "source": "《中国历史地图集》山岭图层与自然地理地貌", "layer": "mountains", "interactive": True,
        })
    return "\n".join(o)


# ——————————————————————————————— 岛屿（台湾、澎湖、钓鱼岛、赤尾屿、舟山、崇明） ———————————————————————————————
def draw_islands(pid, placer):
    o = []
    catalog = []
    for isl in DATA.get("islands", []):
        pts = [P(*c) for c in isl["polygon"]]
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        w, h = max(xs) - min(xs), max(ys) - min(ys)
        d = smooth(pts, closed=True, tension=0.18)
        isl_extra = f'data-source="{esc(isl["source"])}"'
        o.append(f'<g {attrs(isl["id"], isl["kind"], isl["name"], isl["polygon"][0][0], isl["polygon"][0][1], isl_extra)}>')
        o.append(f'<title>{esc(isl["name"])}｜{esc(isl["source"])}</title>')
        for wd, op in [(10, 0.07), (5.5, 0.1), (2.6, 0.13)]:
            o.append(f'<path d="{d}" fill="none" stroke="{C["teal"]}" stroke-width="{wd}" opacity="{op}"/>')
        cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
        if w < 11 and h < 11:
            o.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="3.0" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.9"/>')
            o.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="5.2" fill="none" stroke="{C["teal"]}" stroke-width="1" opacity="0.72"/>')
        else:
            o.append(f'<path d="{d}" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.9"/>')
            o.append(f'<path d="{d}" fill="{C["ochre"]}" opacity="0.34"/>')
            o.append(f'<path d="{d}" fill="none" stroke="{C["teal"]}" stroke-width="1.5" opacity="0.86"/>')
            for k in range(1, 5):
                t = k / 5
                ox = (cx - min(xs)) * (1 - abs(2 * t - 1)) * 0.6 + 2
                yy = min(ys) + h * t
                o.append(f'<path d="M{f(cx - ox)} {f(yy)} q{f(ox * 0.5)} -2.6 {f(ox)} 0" fill="none" stroke="{C["ink"]}" stroke-width="0.6" opacity="0.24"/>')
        o.append("</g>")
        # 名称（与南海诸岛共用避让器）
        lx, ly = P(*isl["label"])
        fs = 22 if w > 30 else 15.5
        pos = placer.place(lx, ly, isl["name"], priority=0, font_size=fs, center=True)
        if pos:
            tx, ty = pos
            o.append(
                f'<text x="{f(tx)}" y="{f(ty + fs * 0.35)}" text-anchor="middle" font-family="{FONT_TITLE}" font-size="{fs}" font-weight="bold" '
                f'fill="{C["ink"]}" stroke="{C["paper"]}" stroke-width="3.4" paint-order="stroke" opacity="0.95">{esc(isl["name"])}</text>'
            )
        catalog.append({
            "id": isl["id"], "name": isl["name"], "kind": isl["kind"], "lon": isl["polygon"][0][0], "lat": isl["polygon"][0][1],
            "source": isl["source"], "layer": "islands", "interactive": True,
        })
    return "\n".join(o), catalog


# ——————————————————————————————— 南海诸岛（按真实比例与位置汇入主图，不设附图） ———————————————————————————————
def draw_southsea(pid, placer):
    ss = DATA.get("southSea")
    catalog = []
    if not ss:
        return "", catalog
    o = [f'<g id="south-sea-islands" data-merged="1" data-scale="true" data-note="{esc(ss.get("note", ""))}">']
    jobs = []
    for ft in ss["features"]:
        kind = ft["kind"]
        if kind == "island" and "polygon" in ft:
            pts = [P(*c) for c in ft["polygon"]]
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            d = smooth(pts, closed=True, tension=0.18)
            for wd, op in [(10, 0.07), (5.5, 0.1), (2.6, 0.13)]:
                o.append(f'<path d="{d}" fill="none" stroke="{C["teal"]}" stroke-width="{wd}" opacity="{op}"/>')
            o.append(f'<path d="{d}" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="1"/>')
            o.append(f'<path d="{d}" fill="{C["ochre"]}" opacity="0.34"/>')
            o.append(f'<path d="{d}" fill="none" stroke="{C["teal"]}" stroke-width="1.6" opacity="0.86"/>')
            cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
            for k in range(1, 4):
                t = k / 4
                ox = (cx - min(xs)) * (1 - abs(2 * t - 1)) * 0.55 + 2
                yy = min(ys) + (max(ys) - min(ys)) * t
                o.append(f'<path d="M{f(cx - ox)} {f(yy)} q{f(ox * 0.5)} -2.2 {f(ox)} 0" fill="none" stroke="{C["ink"]}" stroke-width="0.55" opacity="0.24"/>')
            anchor = (cx, cy)
        elif kind == "group":
            cx, cy = P(*ft["center"])
            for dx, dy, r in [(0, 0, 2.6), (6.5, -5.5, 2.0), (-7.2, 4.2, 2.0), (4.8, 7.4, 1.8), (-5.4, -7.8, 1.8), (9.2, 1.8, 1.6), (-10.2, -1.6, 1.6)]:
                o.append(f'<circle cx="{f(cx+dx)}" cy="{f(cy+dy)}" r="{r}" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.7"/>')
                o.append(f'<circle cx="{f(cx+dx)}" cy="{f(cy+dy)}" r="{f(r+2.0)}" fill="none" stroke="{C["teal"]}" stroke-width="0.6" opacity="0.62"/>')
            anchor = (cx, cy)
        elif "center" in ft:
            cx, cy = P(*ft["center"])
            if kind == "reef":
                o.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="4.2" fill="none" stroke="{C["teal"]}" stroke-width="1.2" stroke-dasharray="2 1.5"/>')
                o.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="1.5" fill="{C["cinnabar"]}"/>')
                o.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="7.5" fill="none" stroke="{C["teal"]}" stroke-width="0.6" opacity="0.5"/>')
            else:
                o.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="2.6" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.8"/>')
                o.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="5" fill="none" stroke="{C["teal"]}" stroke-width="0.8" opacity="0.72"/>')
            anchor = (cx, cy)
        else:
            continue
        jobs.append((ft, anchor))

    for ft, (cx, cy) in jobs:
        fs = 19 if ft["id"] == "ss_hainan" else (17 if ft["kind"] == "group" else 15.5)
        lx0, ly0 = P(*ft.get("label", (ft.get("center") or [0, 0])))
        # 优先使用资料标注点；冲突时就近挪位并画引线
        w, h = LabelPlacer.size(ft["name"], fs)
        chosen = None
        offs = [(0, 0), (0.9, -0.9), (0.9, 0.9), (-0.9, -0.9), (-0.9, 0.9), (0, -1.7), (0, 1.7), (1.8, 0), (-1.8, 0), (1.6, -1.6), (-1.6, 1.6)]
        for ox, oy in offs:
            tx, ty = lx0 + ox * fs, ly0 + oy * fs
            bx, by = tx - w / 2, ty - h / 2
            if placer.free(bx, by, w, h):
                placer.boxes.append((bx, by, w, h))
                chosen = (tx, ty, bx, by)
                break
        if not chosen:
            tx, ty = lx0, ly0
            bx, by = tx - w / 2, ty - h / 2
        else:
            tx, ty, bx, by = chosen
        if math.hypot(tx - cx, ty - cy) > fs * 1.1:
            # 引线指向标注文字边缘
            ex = min(max(cx, bx), bx + w)
            ey = min(max(cy, by), by + h)
            o.append(f'<line x1="{f(cx)}" y1="{f(cy)}" x2="{f(ex)}" y2="{f(ey)}" stroke="{C["teal"]}" stroke-width="0.9" opacity="0.62" data-leader="{ft["id"]}"/>')
        o.append(
            f'<text x="{f(tx)}" y="{f(ty + fs * 0.35)}" text-anchor="middle" font-family="{FONT_TITLE}" font-size="{fs}" font-weight="bold" '
            f'fill="{C["ink"]}" stroke="{C["paper"]}" stroke-width="3" paint-order="stroke" opacity="0.94">{esc(ft["name"])}</text>'
        )
        lon = ft["center"][0] if "center" in ft else ft["polygon"][0][0]
        lat = ft["center"][1] if "center" in ft else ft["polygon"][0][1]
        catalog.append({
            "id": ft["id"], "name": ft["name"], "kind": ft["kind"], "lon": lon, "lat": lat,
            "source": "国家标准地图·南海诸岛（按真实比例汇入主图）", "layer": "southsea", "interactive": True,
        })
    o.append("</g>")
    return "\n".join(o), catalog


# ——————————————————————————————— 断代地名层：族谱地名与域外古城按当时称谓标注 ———————————————————————————————
TEXT_TAG_RE = re.compile(
    r'<text\b([^>]*)>(.*?)</text>', re.S
)


def collect_label_boxes(layer_strings, placer):
    """登记既有各层文字的占位框，供断代地名避让，防止叠字。"""
    for text in layer_strings:
        for m in TEXT_TAG_RE.finditer(text):
            head, body = m.group(1), re.sub(r"<[^>]+>", "", m.group(2)).strip()
            if not body:
                continue
            xm = re.search(r'\bx="(-?[\d.]+)"', head)
            ym = re.search(r'\by="(-?[\d.]+)"', head)
            fm = re.search(r'font-size="([\d.]+)"', head)
            vm = re.search(r'writing-mode="(vertical-rl|tb)"', head)
            if not (xm and ym and fm):
                continue
            x, y, fs = float(xm.group(1)), float(ym.group(1)), float(fm.group(1))
            w, h = LabelPlacer.size(body, fs, bool(vm))
            anchor = 'text-anchor="middle"' in head
            bx = x - w / 2 if anchor else x
            by = y - fs * 0.82
            placer.boxes.append((bx - 3, by - 3, w + 6, h + 6))


def era_name_for_period(site, pid):
    """取该时期通行的城邑称谓（按时期内年代重叠度择优，同分取较晚者）。"""
    lo, hi = ERA["periodYears"][pid]
    mid = (lo + hi) / 2
    cands = [n for n in site["names"] if pid in n["periods"]]
    if not cands:
        return None
    def score(n):
        overlap = max(0, min(hi, n["to"]) - max(lo, n["from"]) + 1)
        covers_mid = 1 if n["from"] <= mid <= n["to"] else 0
        return (overlap, covers_mid, n["from"], n["to"])
    return max(cands, key=score)


def era_marker(x, y, scope, kind):
    """断代地名点位符号：族谱朱砂菱、域外青黛双环城楼、西域赭金小城。"""
    if scope == "foreign":
        return (
            f'<g transform="translate({f(x)},{f(y)})">'
            f'<circle r="7.4" fill="{C["paper"]}" stroke="{C["teal"]}" stroke-width="1.4" opacity="0.94"/>'
            f'<circle r="4.4" fill="none" stroke="{C["ink"]}" stroke-width="0.7" opacity="0.7"/>'
            f'<path d="M-3.4 2.6 V-1.6 L0 -3.6 L3.4 -1.6 V2.6 Z" fill="{C["ochre"]}" stroke="{C["ink"]}" stroke-width="0.7"/>'
            f'</g>'
        )
    if scope == "silkroad":
        return (
            f'<g transform="translate({f(x)},{f(y)})">'
            f'<rect x="-4.6" y="-4.6" width="9.2" height="9.2" transform="rotate(45)" fill="{C["paper"]}" stroke="{C["gold"]}" stroke-width="1.4"/>'
            f'<circle r="1.7" fill="{C["ink"]}" opacity="0.72"/></g>'
        )
    # genealogy：朱砂印记菱＋纸底高光，与既有城邑方块区别
    col = C["cinnabar"] if kind in ("capital", "prefecture", "port") else C["gold"]
    return (
        f'<g transform="translate({f(x)},{f(y)})">'
        f'<path d="M0 -6.6 L6.6 0 L0 6.6 L-6.6 0 Z" fill="{C["paper"]}" stroke="{col}" stroke-width="1.6"/>'
        f'<circle r="2.1" fill="{col}"/></g>'
    )


def draw_era_places(pid, prior_layers):
    """按历史时期当时称谓绘制八姓族谱地名、中国西域丝路古城与域外重要古城。"""
    placer = LabelPlacer(pad=6)
    collect_label_boxes(prior_layers, placer)
    catalog = []
    jobs = []
    for s in ERA["sites"]:
        name_rec = era_name_for_period(s, pid)
        if not name_rec:
            continue
        # 排序权重：族谱地名优先、其次域外古城、再次西域丝路；同名类按重要度与经纬度稳定排序
        scope_rank = {"genealogy": 0, "foreign": 1, "silkroad": 2}[s["scope"]]
        kind_rank = {"capital": 0, "prefecture": 1, "port": 2, "county": 3, "city": 4}.get(s["kind"], 5)
        jobs.append((scope_rank, kind_rank, s["id"], s, name_rec))
    jobs.sort(key=lambda j: (j[0], j[1], j[2]))
    o = []
    for scope_rank, kind_rank, sid, s, name_rec in jobs:
        x, y = P(s["lon"], s["lat"])
        if x < 8 or x > W - 8 or y < 8 or y > H - 8:
            continue
        era_name = name_rec["name"]
        eid = "ep_" + sid
        scope = s["scope"]
        src = name_rec["source"]
        extra = (
            f'data-scope="{scope}" data-modern="{esc(s["modern"])}" '
            f'data-source="{esc(src)}" data-era-name="{esc(era_name)}" '
            f'data-years="{name_rec["from"]}-{name_rec["to"]}"'
        )
        if scope == "foreign":
            extra += f' data-region="{esc(s.get("region", ""))}"'
        o.append(
            f'<g {attrs(eid, "era_place", era_name, s["lon"], s["lat"], extra)}>'
            f'{era_marker(x, y, scope, s["kind"])}'
            f'<title>{esc(era_name)}（{esc(s["modern"])}）｜{esc(src)}</title></g>'
        )
        fs = 14.5 if scope == "genealogy" else (15 if scope == "foreign" else 14)
        pos = placer.place(x, y, era_name, priority=scope_rank, font_size=fs, offsets=TIGHT_OFFSETS)
        if pos:
            lx, ly = pos
            col = C["cinnabar"] if scope == "genealogy" and s["kind"] in ("capital", "prefecture") else (
                C["teal"] if scope == "foreign" else C["ink"]
            )
            fw = "bold" if (scope == "foreign" and s["kind"] == "capital") or (scope == "genealogy" and s["kind"] == "capital") else "normal"
            o.append(
                f'<text class="map-label" x="{f(lx)}" y="{f(ly + fs * 0.35)}" text-anchor="middle" font-family="{FONT_TITLE}" '
                f'font-size="{fs}" font-weight="{fw}" fill="{col}" stroke="{C["paper"]}" stroke-width="3.4" paint-order="stroke">{esc(era_name)}</text>'
            )
        catalog.append({
            "id": eid, "name": era_name, "kind": "era_place", "lon": s["lon"], "lat": s["lat"],
            "scope": scope, "modern": s["modern"], "source": src, "years": [name_rec["from"], name_rec["to"]],
            "period": pid, "layer": "eratoponyms", "interactive": True,
        })
    return "\n".join(o), catalog


# ——————————————————————————————— 图面点景（无外框与留白：满幅铺展，仅余罗盘、比例尺与图跋） ———————————————————————————————
def draw_frame(pid, meta, counts):
    o = []
    # 罗盘（右下）
    cx, cy, r = W - 78, H - 92, 34
    o.append(
        f'<g id="compass" transform="translate({cx},{cy})">'
        f'<circle r="{r}" fill="{C["paper"]}" stroke="{C["gold"]}" stroke-width="1.6" opacity="0.92"/>'
        f'<circle r="{r-6}" fill="none" stroke="{C["ink"]}" stroke-width="0.6" opacity="0.6"/>'
        f'<path d="M0 -28 L5.5 0 L0 28 L-5.5 0 Z" fill="{C["cinnabar"]}" opacity="0.88"/>'
        f'<path d="M-28 0 L0 5.5 L28 0 L0 -5.5 Z" fill="{C["ink"]}" opacity="0.5"/>'
        f'<circle r="3" fill="{C["paper"]}" stroke="{C["ink"]}" stroke-width="0.8"/>'
        f'<text x="0" y="-39" text-anchor="middle" font-family="{FONT_TITLE}" font-size="15" font-weight="bold" fill="{C["cinnabar"]}">北</text>'
        f'</g>'
    )
    # 比例尺（约千里）
    sx, sy = W - 560, H - 48
    o.append(f'<g id="scale-bar"><text x="{f(sx)}" y="{f(sy - 8)}" font-family="{FONT_BODY}" font-size="13" fill="{C["ink"]}">约 千里</text>')
    for i in range(4):
        o.append(
            f'<rect x="{f(sx + i * 24)}" y="{f(sy)}" width="24" height="6" fill="{C["cinnabar"] if i % 2 == 0 else C["paper"]}" stroke="{C["ink"]}" stroke-width="0.8"/>'
        )
    o.append("</g>")
    # 图跋（右下角）
    o.append(
        f'<g id="colophon">'
        f'<text x="{W - 26}" y="{H - 26}" text-anchor="end" font-family="{FONT_BODY}" font-size="13" fill="{C["ink"]}" opacity="0.8">史料依据：{esc(meta["note"])}</text>'
        f'<text x="{W - 26}" y="{H - 9}" text-anchor="end" font-family="{FONT_BODY}" font-size="11" fill="{C["ink"]}" opacity="0.6">底图：Natural Earth 公开领域真实海岸线·河湖·地形区，兰勃特等角圆锥投影满幅铺展；历史要素据谭其骧《中国历史地图集》等文献，八姓族谱地名与域外古城按本时期当时称谓标注。仅绘自然地理、城邑与交通，不绘国界与行政边界；台湾岛、钓鱼岛及其附属岛屿、南海诸岛按真实比例汇入主图。</text>'
        f'</g>'
    )
    return "\n".join(o)


# ——————————————————————————————— 汇总一期 ———————————————————————————————
LAYER_ORDER = ["sea", "land", "terrain", "grid", "mountains", "water", "decor", "routes", "islands", "southsea", "settlements", "landmarks", "eratoponyms"]


def build_period(pid):
    meta = PERIOD_META[pid]
    layers = {}
    layers["sea"] = draw_sea(pid)
    layers["land"] = draw_land(pid)
    layers["terrain"] = draw_terrain(pid)
    layers["grid"] = draw_grid()
    layers["mountains"] = draw_mountains()
    layers["water"] = draw_real_water(pid) + "\n" + draw_rivers(pid) + "\n" + draw_lakes(pid)
    cat_d = []
    layers["decor"] = draw_decor(pid, cat_d)
    layers["routes"] = draw_routes(pid)
    scs_placer = LabelPlacer(pad=14)
    # 先让南海诸岛占位标注，再摆台湾等岛屿，避免彼此叠字
    layers["southsea"], cat_ss = draw_southsea(pid, scs_placer)
    layers["islands"], cat_i = draw_islands(pid, scs_placer)
    sets, cat_s = draw_settlements(pid)
    layers["settlements"] = sets
    marks, cat_m = draw_landmarks(pid)
    layers["landmarks"] = marks
    # 断代地名层在全部既有层之后绘制：收集既有标签占位框后避让叠字
    era_marks, cat_e = draw_era_places(pid, [
        layers[k] for k in ["mountains", "water", "terrain", "southsea", "islands", "settlements", "landmarks"]
    ])
    layers["eratoponyms"] = era_marks
    catalog = cat_s + cat_m + cat_i + cat_ss + cat_d + cat_e
    counts = {
        "total": len(catalog), "settlements": len(cat_s), "landmarks": len(cat_m),
        "islands": len(cat_i), "southSeaFeatures": len(cat_ss), "eraPlaces": len(cat_e),
        "eraGenealogy": len([e for e in cat_e if e["scope"] == "genealogy"]),
        "eraForeign": len([e for e in cat_e if e["scope"] == "foreign"]),
        "routes": len([r for r in DATA["routes"] if r["period"] == pid]),
        "rivers": len([r for r in DATA["rivers"] if active(r, pid)]),
        "lakes": len([l for l in DATA["lakes"] if active(l, pid)]),
        "mountains": len(DATA["mountains"]),
        "realLandPolygons": len(REAL["land"]), "physioRegions": len(REAL["physio"]),
        "realRivers": len(REAL["rivers"]), "realLakes": len(REAL["lakes"]),
    }
    frame = draw_frame(pid, meta, counts)
    body = "\n".join(f'<g id="layer-{k}" data-layer="{k}">{layers[k]}</g>' for k in LAYER_ORDER)
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" '
        f'id="world-map-{pid}" data-period="{pid}" data-projection="lambert_conformal_conic" '
        f'data-lon-range="{LON0}-{LON1}" data-lat-range="{LAT0}-{LAT1}" '
        f'data-basis="real-historical-geography" data-compliance="no-borders">\n'
        f'<title>{meta["title"]}</title>\n'
        f'<desc>{esc(meta["note"])}；{esc(DATA["compliance"])}</desc>\n'
        f'{draw_defs()}\n'
        f'<rect width="{W}" height="{H}" fill="{C["paper"]}" id="paper-base"/>\n'
        f'{body}\n<g id="layer-frame" data-layer="frame">{frame}</g>\n</svg>\n'
    )
    (MAPS / f"{pid}_world.svg").write_text(svg, encoding="utf-8")
    # 游戏内专用无底图文字底图（_clean.svg）：去除全部文字与城邑/地标/断代点标记，
    # 由前端按缩放级别筛选重要城市并以恒定屏幕字号、避让算法统一标注，保证缩放不改字号、标签互不遮挡。
    strip_text = lambda s: re.sub(r"<text\b[^>]*>.*?</text>", "", s, flags=re.S)
    clean_layers = dict(layers)
    clean_layers["settlements"] = ""
    clean_layers["landmarks"] = ""
    clean_layers["eratoponyms"] = ""
    # 清简舆图：只留地形要素（海陆轮廓／地形区／山脉／河湖＋运河），
    # 去经纬网、风物装饰（林木云气田畴芦苇飞鸟）、驿道与海路、帆船海波，底图更静以突出城邑与山川。
    clean_layers["sea"] = draw_sea(pid, plain=True)
    clean_layers["grid"] = ""
    clean_layers["decor"] = ""
    clean_layers["routes"] = draw_routes(pid, kinds=("canal",))
    clean_body = "\n".join(f'<g id="layer-{k}" data-layer="{k}">{strip_text(clean_layers[k])}</g>' for k in LAYER_ORDER)
    clean_svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" '
        f'id="world-map-clean-{pid}" data-period="{pid}" data-clean="1" '
        f'data-projection="lambert_conformal_conic" '
        f'data-lon-range="{LON0}-{LON1}" data-lat-range="{LAT0}-{LAT1}" '
        f'data-basis="real-historical-geography" data-compliance="no-borders">\n'
        f'<title>{meta["title"]}（无底图文字游戏底图）</title>\n'
        f'<desc>{esc(meta["note"])}；{esc(DATA["compliance"])}</desc>\n'
        f'{draw_defs()}\n'
        f'<rect width="{W}" height="{H}" fill="{C["paper"]}" id="paper-base"/>\n'
        f'{clean_body}\n<g id="layer-frame" data-layer="frame"></g>\n</svg>\n'
    )
    (MAPS / f"{pid}_clean.svg").write_text(clean_svg, encoding="utf-8")
    proj_out = dict(PROJ)
    proj_out["bounds"] = {"xmin": XMIN, "ymax": YMAX}
    out = {
        "period": pid, "name": meta["name"], "era": meta["era"], "title": meta["title"],
        "note": meta["note"], "projection": proj_out, "compliance": DATA["compliance"],
        "authority": DATA["authority"], "counts": counts,
        "svg": f"{pid}_world.svg", "layers": LAYER_ORDER + ["frame"], "entities": catalog,
    }
    (MAPS / f"{pid}_world.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"{pid:10s} 要素 {counts['total']:3d} | 城邑 {counts['settlements']:2d} | 地标 {counts['landmarks']:2d} | 岛屿 {counts['islands']} | 南海 {counts['southSeaFeatures']} | "
        f"断代地名 {counts['eraPlaces']:3d}（族谱 {counts['eraGenealogy']:2d}／域外 {counts['eraForeign']:2d}）| "
        f"路线 {counts['routes']} | 河 {counts['rivers']} | 湖 {counts['lakes']} | SVG {len(svg) // 1024} KB"
    )
    return out


def build_preview(results):
    tabs = "".join(
        f'<button class="tab{" on" if i == 0 else ""}" data-p="{p}">{PERIOD_META[p]["name"]}</button>'
        for i, p in enumerate(PERIOD_META)
    )
    cards = []
    for p, d in results.items():
        m = PERIOD_META[p]
        cards.append(
            f'''<section class="pane" data-p="{p}" style="display:{'block' if p == 'shanggu' else 'none'}">
          <div class="bar"><b>{m["title"]}</b><span>{m["era"]}</span><span>要素 {d["counts"]["total"]} · 城邑 {d["counts"]["settlements"]} · 地标 {d["counts"]["landmarks"]} · 断代地名 {d["counts"]["eraPlaces"]}（族谱 {d["counts"]["eraGenealogy"]}／域外 {d["counts"]["eraForeign"]}）· 岛屿 {d["counts"]["islands"]} · 南海 {d["counts"]["southSeaFeatures"]} · 路线 {d["counts"]["routes"]}</span></div>
          <div class="stage"><iframe id="obj-{p}" src="{p}_world.svg" title="{m["title"]}" style="border:0"></iframe></div>
          <p class="note">{m["note"]}。范围约 45°—150°E、0°—74°N（含域外缓冲，含西伯利亚、中亚、日本、朝鲜半岛、中南半岛）；南海诸岛按真实比例直接汇入主图，不设附图；底图海岸线、河湖与地形区取自 Natural Earth 1:50m 公开领域数据。八姓族谱涉及地名与域外重要古城均按本时期当时称谓、真实经纬度标注（朱砂菱为族谱地名、青黛双环为域外古城、赭金菱为西域古城），悬停可查看当时名、今地与文献出处；右侧图层开关可切换显示。</p>
        </section>'''
        )
    html = f'''<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>寻姓 · 七时期真实历史大地图总览</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#EFE0BD;color:#3A2C1E;font-family:SimSun,FangSong,serif}}
header{{background:#F6E7C1;border-bottom:2px solid #C99A4E;padding:14px 24px;display:flex;align-items:center;gap:18px;flex-wrap:wrap}}
h1{{margin:0;font-family:STKaiti,KaiTi,serif;font-size:22px;letter-spacing:2px}}
.seal{{background:#A83424;color:#F6E7C1;padding:6px 8px;font-family:STKaiti,serif;letter-spacing:3px;font-size:14px}}
.tabs{{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}}
.tab{{border:1px solid #C99A4E;background:#F6E7C1;color:#3A2C1E;padding:7px 13px;cursor:pointer;font-family:STKaiti,serif;font-size:14px}}
.tab.on{{background:#A83424;color:#F6E7C1;border-color:#A83424}}
.layout{{display:flex;gap:14px;padding:14px 24px;align-items:flex-start}}
.side{{width:186px;flex:none;background:#F6E7C1;border:1px solid #C99A4E;padding:12px;font-size:11.5px}}
.side h3{{margin:0 0 8px;font-family:STKaiti,serif;font-size:15px;color:#A83424}}
.side label{{display:flex;gap:7px;align-items:center;margin:5px 0;cursor:pointer}}
.side .tip{{margin-top:14px;line-height:1.7;color:#3A2C1E;opacity:.85;font-size:11px}}
.main{{flex:1;min-width:0}}
.bar{{background:#F6E7C1;border:1px solid #C99A4E;border-bottom:none;padding:9px 14px;display:flex;gap:16px;align-items:baseline;flex-wrap:wrap;font-size:13px}}
.bar span{{font-size:11.5px;color:#A83424}}
.stage{{height:76vh;border:1px solid #C99A4E;background:#F6E7C1;overflow:hidden;position:relative;cursor:grab}}
.stage.drag{{cursor:grabbing}}
.stage iframe{{width:100%;height:100%;display:block;border:0;transform-origin:0 0}}
.note{{margin:8px 0;font-size:12px;opacity:.85}}
</style></head><body>
<header><span class="seal">寻姓</span><h1>九州迁徙录 · 七时期真实历史大地图</h1><div class="tabs">{tabs}</div></header>
<div class="layout"><aside class="side"><h3>图层开关</h3>
<div id="layers"></div>
<h3 style="margin-top:16px">缩放</h3>
<button class="tab" id="zin">放大</button> <button class="tab" id="zout">缩小</button> <button class="tab" id="zreset">复位</button>
<div class="tip">底图海岸线、河湖与山脉高原平原沙漠盆地等图斑来自 Natural Earth 1:50m 公开领域数据，历史要素据谭其骧主编《中国历史地图集》及历史地理文献，按兰勃特等角圆锥投影（中央经线 100°E，标准纬线 25°N／50°N）构建，七时期同城同坐标。范围约 45°—150°E、0°—74°N，含西伯利亚、中亚、日本、朝鲜半岛、中南半岛。仅绘自然地理、城邑与交通，不绘国界、行政界、历史疆界与争议地区界线；台湾岛、钓鱼岛及其附属岛屿、南海诸岛按国家标准完整表示，南海诸岛以真实比例直接汇入主图。</div>
</aside><main class="main">{''.join(cards)}</main></div>
<script>
const LAYERS=[["sea","海面晕渲"],["land","海陆轮廓"],["terrain","地形区"],["grid","经纬网"],["mountains","山脉皴法"],["water","河湖水系"],["decor","风物装饰"],["routes","交通迁徙"],["islands","岛屿"],["southsea","南海诸岛"],["settlements","城邑聚落"],["landmarks","关隘寺塔"],["eratoponyms","断代地名·域外古城"],["frame","罗盘比例尺"]];
const box=document.getElementById('layers');
LAYERS.forEach(([k,label])=>{{const l=document.createElement('label');l.innerHTML=`<input type="checkbox" checked data-k="${{k}}"> ${{label}}`;l.querySelector('input').onchange=e=>{{
  document.querySelectorAll('.pane').forEach(p=>{{const g=p.querySelector('iframe')?.contentDocument?.getElementById('layer-'+e.target.dataset.k);if(g)g.style.display=e.target.checked?'':'none';}});
}};box.appendChild(l);}});
document.querySelectorAll('.tab[data-p]').forEach(b=>b.onclick=()=>{{
  document.querySelectorAll('.tab[data-p]').forEach(x=>x.classList.remove('on'));b.classList.add('on');
  document.querySelectorAll('.pane').forEach(p=>p.style.display=p.dataset.p===b.dataset.p?'block':'none');
  syncLayers();
}});
function syncLayers(){{document.querySelectorAll('#layers input').forEach(i=>{{
  const p=document.querySelector('.pane[style*="block"]');const g=p?.querySelector('iframe')?.contentDocument?.getElementById('layer-'+i.dataset.k);
  if(g)g.style.display=i.checked?'':'none';}});}}
let zoom=1,tx=0,ty=0;
const stage=()=>document.querySelector('.pane[style*="block"] .stage');
const frame=()=>document.querySelector('.pane[style*="block"] iframe');
function apply(){{const f=frame();if(!f||!stage())return;const r=stage().getBoundingClientRect();f.style.transform=`translate(${{r.width*(1-zoom)/2+tx}}px,${{r.height*(1-zoom)/2+ty}}px) scale(${{zoom}})`;}}
function setZoom(z){{zoom=Math.max(1,Math.min(3.2,z));const r=stage().getBoundingClientRect();tx=Math.max(-r.width*zoom,r.width*(1-zoom)/2+tx);ty=Math.max(-r.height*zoom,r.height*(1-zoom)/2+ty);apply();}}
document.getElementById('zin').onclick=()=>setZoom(zoom*1.25);
document.getElementById('zout').onclick=()=>setZoom(zoom/1.25);
document.getElementById('zreset').onclick=()=>{{zoom=1;tx=0;ty=0;apply();}};
document.addEventListener('wheel',e=>{{const s=e.target.closest('.stage');if(!s)return;e.preventDefault();setZoom(zoom*(e.deltaY<0?1.12:0.89));}},{{passive:false}});
let drag=null;
document.addEventListener('pointerdown',e=>{{const s=e.target.closest('.stage');if(!s)return;drag={{x:e.clientX,y:e.clientY,tx,ty,s}};s.classList.add('drag');}});
document.addEventListener('pointermove',e=>{{if(!drag)return;tx=drag.tx+(e.clientX-drag.x);ty=drag.ty+(e.clientY-drag.y);apply();}});
document.addEventListener('pointerup',()=>{{if(drag){{drag.s.classList.remove('drag');drag=null;}}}});
setTimeout(syncLayers,800);
</script></body></html>'''
    (MAPS / "preview.html").write_text(html, encoding="utf-8")


def main():
    results = {}
    for pid in DATA["periods"]:
        results[pid] = build_period(pid)
    build_preview(results)
    print("已输出七时期大地图 SVG / JSON 与交互总览页")


if __name__ == "__main__":
    main()
