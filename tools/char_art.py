#!/usr/bin/env python3
"""Pseudo-3D ancient-style character renderer (SVG) shared by all periods.

Projection: 2.5D billboard — upright figures anchored on a 2:1 isometric ground
ellipse with directional volume shading (upper-left light), matching the
isometric building & map assets (§10.6/§10.7). Attire follows historical costume
research per period (see docs/SDD.md §10.8). Palette strictly six colors.
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAL = json.loads((ROOT / "assets" / "theme.json").read_text(encoding="utf-8"))["palette"]
FONT_T = "STKaiti, KaiTi, SimSun, serif"
FONT_B = "SimSun, FangSong, serif"

AGE_H = {"normal": 256, "slender": 260, "stocky": 250, "elder": 250, "child": 196}


class _Num(str):
    """Formatted number that also survives unary minus / arithmetic in f-strings."""

    def __neg__(self):
        return _Num(_fmt(-float(self)))

    def __add__(self, o):
        return _Num(_fmt(float(self) + float(o)))

    def __radd__(self, o):
        return _Num(_fmt(float(o) + float(self)))

    def __sub__(self, o):
        return _Num(_fmt(float(self) - float(o)))

    def __rsub__(self, o):
        return _Num(_fmt(float(o) - float(self)))

    def __mul__(self, o):
        return _Num(_fmt(float(self) * float(o)))

    def __rmul__(self, o):
        return _Num(_fmt(float(o) * float(self)))


def _fmt(v):
    if abs(v - round(v)) < 1e-6:
        return str(int(round(v)))
    return f"{v:.1f}".rstrip("0").rstrip(".")


def n(v):
    if isinstance(v, str):
        return v
    return _Num(_fmt(v))


def F(c, op=1.0):
    if c == "none":
        return 'fill="none"'
    return f'fill="{PAL.get(c, c)}"' + (f' fill-opacity="{op:g}"' if op < 1 else "")


def S(c, w=1.2, op=1.0, extra=""):
    s = f'stroke="{PAL.get(c, c)}" stroke-width="{w:g}" stroke-linecap="round" stroke-linejoin="round"'
    if op < 1:
        s += f' stroke-opacity="{op:g}"'
    return s + (" " + extra if extra else "")


def P(d, fill="none", stroke=None, sw=1.0, op=1.0, sop=1.0, extra=""):
    s = f'<path d="{d}" '
    s += f'fill="{PAL[fill]}"' + (f' fill-opacity="{op:g}"' if fill != "none" and op < 1 else "") if fill != "none" else 'fill="none"'
    if stroke:
        s += " " + S(stroke, sw, sop)
    if extra:
        s += " " + extra
    return s + "/>"


def E(cx, cy, rx, ry, fill, stroke=None, sw=1.0, op=1.0, sop=1.0):
    s = f'<ellipse cx="{n(cx)}" cy="{n(cy)}" rx="{n(rx)}" ry="{n(ry)}" {F(fill, op)}'
    if stroke:
        s += " " + S(stroke, sw, sop)
    return s + "/>"


def L(x1, y1, x2, y2, c="ink", w=1.2, op=1.0, extra=""):
    return f'<line x1="{n(x1)}" y1="{n(y1)}" x2="{n(x2)}" y2="{n(y2)}" {S(c, w, op, extra)}/>'


def R(x, y, w, h, fill="none", stroke=None, sw=1.0, rx=0, op=1.0, sop=1.0, extra=""):
    s = f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" {F(fill, op) if fill != "none" else "fill=\"none\""}'
    if rx:
        s += f' rx="{n(rx)}"'
    if stroke:
        s += " " + S(stroke, sw, sop)
    if extra:
        s += " " + extra
    return s + "/>"


def quad(points, close=True):
    return "M " + " L ".join(f"{n(x)} {n(y)}" for x, y in points) + (" Z" if close else "")


# ---------------------------------------------------------------- motifs
def motif(name, x, y, s=3.0, col="gold", op=0.92, sw=1.1):
    if not name or name == "none":
        return ""
    body = ""
    if name == "yunlei":      # 云雷纹
        body = f'<path d="M {-s} {s} H {s} V {-s} H {-s} V {s/3} H {s/3} V {-s/3}"/>'
    elif name == "taotie":    # 饕餮纹（简化为双目与鼻梁）
        body = (f'<path d="M {-s} {-s/2} Q {-s/2} {-s*1.1} 0 {-s/2} Q {s/2} {-s*1.1} {s} {-s/2}"/>'
                f'<circle cx="{-s*0.5}" cy="0" r="{max(0.6, s*0.26)}"/><circle cx="{s*0.5}" cy="0" r="{max(0.6, s*0.26)}"/>'
                f'<path d="M 0 {-s/2} V {s} M {-s*0.6} {s} H {s*0.6}"/>')
    elif name == "huiwen":    # 回纹
        body = f'<path d="M {-s} {s} H {s} V {-s} H {-s} V {s*0.35} H {s*0.35}"/>'
    elif name == "juancao":   # 卷草纹
        body = f'<path d="M {-s} 0 Q {-s*0.4} {-s} {s*0.15} {-s*0.1} Q {s*0.6} {s*0.8} {s} 0 M {s*0.15} {-s*0.1} Q {-s*0.2} {s*0.4} {-s*0.6} {s*0.2}"/>'
    elif name == "baoxiang":  # 宝相花
        body = (f'<circle cx="0" cy="0" r="{max(0.7, s*0.22)}"/><path d="M 0 {-s} Q {s*0.35} {-s*0.3} 0 0 Q {-s*0.35} {-s*0.3} 0 {-s} '
                f'M {s} 0 Q {s*0.3} {s*0.35} 0 0 Q {s*0.3} {-s*0.35} {s} 0 M 0 {s} Q {-s*0.35} {s*0.3} 0 0 '
                f'Q {s*0.35} {s*0.3} 0 {s} M {-s} 0 Q {-s*0.3} {-s*0.35} 0 0 Q {-s*0.3} {s*0.35} {-s} 0"/>')
    elif name == "binglie":   # 冰裂纹
        body = f'<path d="M {-s} {-s*0.4} L {-s*0.2} 0 L {-s} {s*0.6} M {-s*0.2} 0 L {s*0.6} {-s*0.8} M {-s*0.2} 0 L {s} {s*0.7}"/>'
    elif name == "fangsheng": # 方胜纹
        body = f'<path d="M {-s*0.55} {-s*0.7} L {s*0.3} 0 L {-s*0.55} {s*0.7} L {-s*1.4} 0 Z M {s*1.4} {-s*0.7} L {s*0.55} 0 L {s*1.4} {s*0.7} L {s*2.25} 0 Z"/>'
    elif name == "cloud":
        body = f'<path d="M {-s} {s*0.3} q {s*0.2} {-s*0.9} {s*0.9} {-s*0.5} q {s*0.1} {-s*0.7} {s*0.8} {-s*0.2} q {s*0.4} {s*0.5} {-s*0.3} {s*0.7} Z"/>'
    elif name == "wave":
        body = f'<path d="M {-s} 0 q {s*0.5} {-s*0.8} {s} 0 t {s} 0"/>'
    return (f'<g transform="translate({n(x)},{n(y)})" fill="none" stroke="{PAL[col]}" '
            f'stroke-width="{sw:g}" stroke-opacity="{op:g}" stroke-linecap="round" stroke-linejoin="round">{body}</g>')


PALETTES = [
    ("cinnabar", "ink", "gold", "paper"),
    ("teal", "ink", "gold", "paper"),
    ("ink", "cinnabar", "gold", "paper"),
    ("ochre", "ink", "cinnabar", "paper"),
    ("paper", "teal", "gold", "ochre"),
    ("teal", "paper", "cinnabar", "paper"),
    ("ink", "gold", "cinnabar", "paper"),
    ("ochre", "teal", "ink", "paper"),
    ("paper", "cinnabar", "teal", "ochre"),
    ("cinnabar", "teal", "gold", "paper"),
]


class Fig:
    """Renders one character sprite (front/back) in local coordinates (feet at 0,0)."""

    def __init__(self, ch, view="front", uid="c"):
        self.ch = ch
        self.view = view
        self.uid = uid
        self.fem = ch.get("gender") == "f"
        self.build = ch.get("build", "normal")
        H = ch.get("h") or AGE_H.get(self.build, 256)
        if self.fem and "h" not in ch:
            H -= 4
        self.H = H
        self.hc = -H + 34
        self.sh = self.hc + 27
        self.wl = self.hc + 75
        self.hp = self.hc + 88
        self.kn = self.hp * 0.56
        hw = {"normal": 26, "slender": 22, "stocky": 30, "elder": 25, "child": 20}.get(self.build, 26)
        if self.fem:
            hw = {"normal": 22, "slender": 20, "stocky": 25, "elder": 22, "child": 19}.get(self.build, 22)
        self.hw = hw
        self.cw = hw - 5
        if self.build == "child":
            ww = hw - 6
        elif self.fem:
            ww = hw - 9
        elif self.build == "stocky":
            ww = hw - 8
        else:
            ww = hw - 10
        self.ww = ww
        self.main = ch.get("main", "teal")
        self.sub = ch.get("sub", "ink")
        self.accent = ch.get("accent", "gold")
        self.inner = ch.get("inner", "paper")
        self.trim = ch.get("trim", self.sub)
        self.skin = ch.get("skin", "paper")
        self.main_op = ch.get("mainOp", 1.0)
        length = ch.get("length", "long")
        self.length = length
        self.hem = {"long": -18, "knee": self.kn - 8, "short": int(self.hp * 0.78)}[length]
        self.base = []
        self.behind = []
        self.detail = []
        self.fg = []
        self.sil = []
        self.hand = (self.hw + 12, self.sh + 62)
        self.floor = 2

    # ----------------------------------------------------------- helpers
    def add(self, bucket, s):
        if s:
            bucket.append(s)

    def ground(self):
        rx = self.hw + (26 if self.build != "child" else 18)
        ry = rx * 0.30
        return (E(0, 3, rx, ry, "ink", op=0.13) +
                E(0, 3, rx - 9, (rx - 9) * 0.30, "none", "gold", 1.0, 1.0, 0.55) +
                E(0, 3, rx - 20, (rx - 20) * 0.30, "none", "teal", 0.8, 1.0, 0.30))

    # ----------------------------------------------------------- lower body
    def legs(self):
        sub = self.ch.get("pants", self.sub)
        top = self.wl + 4
        for s in (-1, 1):
            d = quad([(s * (self.ww - 2), top), (s * 2, top), (s * 3, -15), (s * 17, -15)])
            self.base.append(P(d, sub, "ink", 1.2))
        if self.ch.get("binded"):  # 缚裤绑腿
            for s in (-1, 1):
                for yy in (self.kn + 6, -30):
                    self.detail.append(L(s * 4, yy, s * 16, yy + 1, "gold", 2.2, 0.9))
        shoes = self.ch.get("shoes", "shoes")
        if shoes == "bare":
            for s in (-1, 1):
                self.base.append(E(s * 11, self.hp * 0 + -3, 8, 4.2, self.skin, "ink", 1.1))
        elif shoes == "boots":
            for s in (-1, 1):
                d = (f"M {s * 19} -34 L {s * 4} -34 L {s * 5} -4 Q {s * 12} 2 {s * 22} -1 Z")
                self.base.append(P(d, self.ch.get("boot", "ink"), "ink", 1.2))
                self.detail.append(L(s * 19, -32, s * 4, -32, "gold", 1.6, 0.9))
        else:
            for s in (-1, 1):
                d = (f"M {s * 20} -10 Q {s * 11} -13 {s * 3} -9 Q {s * 1} -2 {s * 8} 1 Q {s * 17} 2 {s * 21} -3 Z")
                self.base.append(P(d, self.ch.get("shoe", "ink"), "ink", 1.1))
                self.detail.append(f'<path d="M {s * 6} -4 Q {s * 11} -7 {s * 16} -5" {S("gold", 0.9, 0.8)} fill="none"/>')

    def skirt_path(self, top_w, top_y, hemw, hem):
        return (f"M {-n(top_w)} {n(top_y)} C {-n(top_w + 4)} {n(top_y + 24)} {-n(hemw - 3)} {n(hem - 46)} {-n(hemw)} {n(hem)} "
                f"Q 0 {n(hem + 7)} {n(hemw)} {n(hem)} C {n(hemw - 3)} {n(hem - 46)} {n(top_w + 4)} {n(top_y + 24)} {n(top_w)} {n(top_y)} Z")

    def lower_body(self):
        ch = self.ch
        st = ch.get("lower", "robe")
        length = self.length
        hem = self.hem
        hw, ww, wl, hp = self.hw, self.ww, self.wl, self.hp
        if length == "short" or st in ("pants", "armor_legs"):
            self.legs()
        if st in ("pants", "armor_legs"):
            return
        hemw = ww + (16 if self.fem else 12)
        hemw += {"jianse": 6, "mamian": 3, "baidie": 4, "yisa": 4}.get(st, 0)
        hemw += ch.get("flare", 0)
        if self.fem and ch.get("waist") == "high":
            return  # high-waist skirt drawn over torso in detail
        d = self.skirt_path(ww, wl - 2, hemw, hem)
        base_fill = ch.get("skirtColor", self.main)
        self.base.append(P(d, base_fill, "ink", 1.3, self.main_op))
        self.sil.append(d)
        self.skirt_detail(st, ww, wl, hemw, hem)
        self.skirt = (ww, wl, hemw, hem)

    def skirt_detail(self, st, ww, wl, hemw, hem):
        ch = self.ch
        pat = ch.get("pattern", "none")
        bandh = ch.get("bandh", 9)
        hem_col = ch.get("hemColor", self.accent)
        # pleats / folds
        folds = {"robe": 3, "pleat": 7, "jianse": 0, "mamian": 2, "baidie": 8, "yisa": 2}.get(st, 3)
        for k in range(-folds, folds + 1):
            if folds == 0:
                break
            frac = k / (folds + 0.6)
            xt, xb = ww * frac, hemw * frac * 0.94
            op = 0.30 if k else 0.22
            self.detail.append(f'<path d="M {n(xt)} {n(wl + 6)} Q {n(xt * 1.1)} {n((wl + hem) / 2)} {n(xb)} {n(hem - bandh - 3)}" {S("ink", 1.0, op)} fill="none"/>')
        if st in ("jianse", "pleat"):
            alt = ch.get("stripeColor", self.sub)
            cnt = 6
            for i in range(cnt):
                frac = -0.84 + i * (1.68 / (cnt - 1))
                if st == "pleat" and i % 2 == 0:
                    continue
                xt, xb = ww * frac, hemw * frac
                wtop = 2.6 + 3.0 * (1 - abs(frac))
                wbot = 4.0 + 6.0 * (1 - abs(frac))
                pts = [(xt - wtop * 0.4, wl + 2), (xt + wtop, wl + 2), (xb + wbot, hem), (xb - wbot, hem)]
                self.detail.append(P(quad(pts), alt, op=0.82 if st == "jianse" else 0.55))
        if st == "mamian":  # 马面裙中央裙门
            pcol = ch.get("panelColor", self.accent)
            pts = [(-12, wl + 4), (12, wl + 4), (20, hem), (-20, hem)]
            self.detail.append(P(quad(pts), pcol, "gold", 1.6, 0.34))
            for s in (-1, 1):
                self.detail.append(L(s * 21, hem, s * 13, wl + 6, "gold", 1.4, 0.75))
                for j in range(3):
                    xx = s * (24 + j * 4)
                    self.detail.append(L(xx, wl + 14, xx * 1.12, hem - 2, "ink", 1.0, 0.28))
            for i in range(-2, 3):
                self.detail.append(motif(ch.get("panelMotif", "cloud"), i * 7.5, (wl + hem * 2) / 3 + 4, 2.8, "gold", 0.85))
        # hem band
        band = (f"M {-n(hemw - 1)} {n(hem - bandh)} Q 0 {n(hem - bandh + 6)} {n(hemw - 1)} {n(hem - bandh)} "
                f"L {n(hemw - 1)} {n(hem)} Q 0 {n(hem + 6)} {-n(hemw - 1)} {n(hem)} Z")
        self.detail.append(P(band, hem_col, "ink", 0.8, 0.86))
        if pat and pat != "none":
            for i in range(-2, 3):
                x = i * (hemw - 6) * 0.36
                yb = hem - bandh / 2 + 2 + 3 * (1 - (x / max(hemw, 1)) ** 2)
                self.detail.append(motif(pat, x, yb, 2.6, "gold" if hem_col != "gold" else "paper", 0.92, 1.0))
        # 襕 (horizontal band at knee)
        if ch.get("lan"):
            yy = hem - 34 if self.length == "long" else hem + 22
            self.detail.append(f'<path d="M {-n(hemw * 0.95)} {n(yy)} Q 0 {n(yy + 6)} {n(hemw * 0.95)} {n(yy)}" {S("none" if False else self.sub, 9, 0.92)} fill="none"/>')
            self.detail.append(f'<path d="M {-n(hemw * 0.95)} {n(yy)} Q 0 {n(yy + 6)} {n(hemw * 0.95)} {n(yy)}" {S("gold", 0.9, 0.8)} fill="none"/>')
        if ch.get("apron"):  # 围裳/蔽膝
            acol = ch.get("apronColor", self.accent)
            pts = [(-ww * 0.45, wl + 2), (ww * 0.45, wl + 2), (ww * 0.62, wl + 58), (0, wl + 70), (-ww * 0.62, wl + 58)]
            self.detail.append(P(quad(pts), acol, "gold", 1.3, 0.9))
            self.detail.append(motif(ch.get("apronMotif", "taotie"), 0, wl + 34, 3.6, "gold", 0.95))

    # ----------------------------------------------------------- torso
    def torso(self):
        hw, cw, ww, sh, wl = self.hw, self.cw, self.ww, self.sh, self.wl
        d = (f"M {-n(hw - 5)} {n(sh + 2)} Q 0 {n(sh - 7)} {n(hw - 5)} {n(sh + 2)} "
             f"L {n(hw - 3)} {n(sh + 14)} L {n(cw + 1)} {n(sh + 26)} L {n(ww + 1)} {n(wl + 2)} "
             f"L {-n(ww + 1)} {n(wl + 2)} L {-n(cw + 1)} {n(sh + 26)} L {-n(hw - 3)} {n(sh + 14)} Z")
        self.base.append(P(d, self.main, "ink", 1.3, self.main_op))
        self.sil.append(d)
        self.torso_box = d

    def trim_band(self, pts, col=None, sw=4.0, op=0.92):
        col = col or self.trim
        return f'<path d="{quad(pts, close=False)}" {S(col, sw, op)} fill="none"/>'

    def collar(self):
        ch = self.ch
        c = ch.get("collar", "cross")
        sh = self.sh
        tr = self.trim
        back = self.view == "back"
        if back:
            self.detail.append(f'<path d="M -11 {n(sh + 1)} Q 0 {n(sh - 4)} 11 {n(sh + 1)}" {S(tr, 5.2, 0.95)} fill="none"/>')
            return
        if c != "round" and c != "flat" and c != "lapel":
            self.detail.append(P(quad([(-9, sh - 2), (9, sh - 2), (0, sh + 26)]), self.inner, "ink", 0.7))
        if c == "cross" or c == "cross_open":
            cy = sh + (24 if c == "cross" else 40)
            if c == "cross_open":
                self.detail.append(P(quad([(-9, sh - 2), (9, sh - 2), (0, cy)]), self.skin, "ink", 0.8))
                self.detail.append(f'<path d="M 0 {n(sh + 8)} V {n(cy - 6)}" {S("ink", 0.8, 0.45)} fill="none"/>')
            a = quad([(-10, sh - 1), (-4, sh - 2), (2, sh + 22), (-4, sh + 22)])
            b = quad([(4, sh - 2), (10, sh - 1), (-2, self.wl - 2), (-8, self.wl - 4)])
            self.detail.append(P(a, tr, "ink", 0.8))
            self.detail.append(P(b, tr, "ink", 0.8))
            self.detail.append(L(8, sh + 1, -6, self.wl - 5, "gold", 1.2, 0.85))
            self.detail.append(L(-9, sh + 1, -4, sh + 18, "gold", 1.0, 0.75))
        elif c == "round":
            self.detail.append(P(quad([(-10, sh - 1), (10, sh - 1), (0, sh + 18)]), self.inner, "ink", 0.7))
            self.detail.append(f'<path d="M -11 {n(sh)} Q 0 {n(sh + 21)} 11 {n(sh)}" fill="none" {S(tr, 5.6, 0.96)}/>')
            self.detail.append(f'<path d="M -11 {n(sh)} Q 0 {n(sh + 21)} 11 {n(sh)}" fill="none" {S("gold", 1.0, 0.8)}/>')
            self.detail.append(L(10, sh + 9, 16, sh + 24, tr, 3.2, 0.95))
            self.detail.append(E(9, sh + 11, 1.6, 1.6, "gold", "ink", 0.6))
        elif c == "straight":
            self.detail.append(P(quad([(-7, sh - 1), (7, sh - 1), (8, self.wl - 2), (-8, self.wl - 2)]), self.inner, op=0.6))
            for s in (-1, 1):
                pts = [(s * 4, sh - 2), (s * 10, sh - 1), (s * 11, self.wl - 3), (s * 5, self.wl - 3)]
                self.detail.append(P(quad(pts), tr, "ink", 0.8))
                self.detail.append(L(s * 9, sh + 2, s * 10, self.wl - 5, "gold", 1.0, 0.8))
        elif c == "flat":
            self.detail.append(P(quad([(-12, sh - 1), (12, sh - 1), (12, sh + 15), (-12, sh + 15)]), self.inner, "ink", 0.7))
            self.detail.append(f'<path d="M -12 {n(sh - 1)} V {n(sh + 15)} H 12 V {n(sh - 1)}" fill="none" {S(tr, 5.0, 0.95)}/>')
            self.detail.append(f'<path d="M -12 {n(sh - 1)} V {n(sh + 15)} H 12 V {n(sh - 1)}" fill="none" {S("gold", 1.0, 0.8)}/>')
            self.detail.append(P(quad([(-3, sh - 2), (3, sh - 2), (3, sh + 8), (-3, sh + 8)]), self.skin, "ink", 0.6))
        elif c == "lapel":
            self.detail.append(P(quad([(-11, sh - 2), (11, sh - 2), (0, sh + 26)]), self.inner, "ink", 0.7))
            for s in (-1, 1):
                pts = [(s * 10, sh - 2), (s * 23, sh + 4), (s * 6, sh + 34), (s * 1, sh + 24)]
                self.detail.append(P(quad(pts), tr, "ink", 0.9))
                self.detail.append(L(s * 9, sh - 1, s * 21, sh + 5, "gold", 1.4, 0.9))
                self.detail.append(L(s * 20, sh + 6, s * 5, sh + 32, "gold", 1.0, 0.8))
            self.detail.append(L(10, sh + 14, 17, sh + 30, tr, 3.0, 0.9))
        elif c == "open":
            self.detail.append(P(quad([(-9, sh - 2), (9, sh - 2), (10, self.wl - 4), (-10, self.wl - 4)]), self.inner, op=0.75))
            for s in (-1, 1):
                pts = [(s * 5, sh - 2), (s * 11, sh - 1), (s * 12, self.wl - 4), (s * 6, self.wl - 4)]
                self.detail.append(P(quad(pts), tr, "ink", 0.8))

    def belt(self):
        ch = self.ch
        style = ch.get("belt", "sash")
        if style == "none":
            return
        ww, wl = self.ww, self.wl
        col = ch.get("beltColor", self.accent)
        if style in ("sash", "cloth", "silk"):
            d = (f"M {-n(ww + 2)} {n(wl - 7)} Q 0 {n(wl - 2)} {n(ww + 2)} {n(wl - 7)} L {n(ww + 2)} {n(wl + 3)} "
                 f"Q 0 {n(wl + 8)} {-n(ww + 2)} {n(wl + 3)} Z")
            self.detail.append(P(d, col, "ink", 0.9, 0.94))
            if self.view != "back" and ch.get("knot", True):
                kx = -ww * 0.32
                self.detail.append(P(f"M {n(kx - 4)} {n(wl - 3)} l 8 1 l -2 8 l -8 -1 Z", col, "ink", 0.8))
                for i, (dx, ln) in enumerate(((-3, 46), (2, 58))):
                    self.detail.append(f'<path d="M {n(kx + dx)} {n(wl + 3)} Q {n(kx + dx - 4)} {n(wl + ln * 0.55)} {n(kx + dx + 2)} {n(wl + ln)} L {n(kx + dx + 7)} {n(wl + ln - 2)} Q {n(kx + dx + 3)} {n(wl + ln * 0.5)} {n(kx + dx + 4)} {n(wl + 4)} Z" {F(col, 0.92)} {S("ink", 0.8)}/>')
        else:  # leather / jade / gold band with plaques
            d = (f"M {-n(ww + 2)} {n(wl - 5)} Q 0 {n(wl - 1)} {n(ww + 2)} {n(wl - 5)} L {n(ww + 2)} {n(wl + 3)} "
                 f"Q 0 {n(wl + 7)} {-n(ww + 2)} {n(wl + 3)} Z")
            base_c = ch.get("beltBase", "ink" if style != "gold" else "gold")
            self.detail.append(P(d, base_c, "ink", 0.9, 0.95))
            npl = 4 if style in ("jade", "leather") else 5
            for i in range(npl):
                x = -ww + 4 + i * (2 * ww - 8) / (npl - 1)
                self.detail.append(R(x - 2.4, wl - 3.6, 4.8, 5.6, col, "ink", 0.6, 1.2, 0.98))
            if self.view != "back" and ch.get("diexie"):  # 蹀躞带垂物
                x0 = ww * 0.45
                for j, yy in enumerate((wl + 8, wl + 18)):
                    ln = 14 if j == 0 else 10
                    self.detail.append(L(x0 - j * 5, yy, x0 - j * 5 - 1, yy + ln, "ink", 2.6, 0.9))
                    self.detail.append(E(x0 - j * 5 - 1, yy + ln + 2, 2.3, 2.6, "gold", "ink", 0.6))

    def badge(self):
        ch = self.ch
        b = ch.get("badge")
        if not b or self.view == "back":
            return
        sh = self.sh
        if b in ("buzi_wen", "buzi_wu"):
            y0 = sh + 20
            self.detail.append(R(-13, y0, 26, 26, "paper", "gold", 2.2, 1.5, 0.94))
            self.detail.append(R(-10.2, y0 + 2.8, 20.4, 20.4, "none", "ink", 0.8, 1.0, 0.8))
            cx, cy = 0, y0 + 13
            if b == "buzi_wen":  # 禽
                self.detail.append(f'<path d="M {cx - 7} {cy + 1} Q {cx - 2} {cy - 5} {cx + 1} {cy - 1} Q {cx + 5} {cy - 6} {cx + 8} {cy - 1} Q {cx + 4} {cy + 3} {cx + 1} {cy + 5} L {cx - 1} {cy + 8} L {cx - 3} {cy + 4} Q {cx - 6} {cy + 5} {cx - 9} {cy + 6} Z" {F("teal", 0.9)} {S("gold", 0.9)}/>')
                self.detail.append(f'<circle cx="{cx - 3.4}" cy="{cy - 1.6}" r="1.4" {F("cinnabar")} stroke="none"/>')
            else:  # 兽
                self.detail.append(f'<path d="M {cx - 7} {cy + 4} Q {cx - 6} {cy - 4} {cx} {cy - 5} Q {cx + 6} {cy - 4} {cx + 7} {cy + 4} Q {cx + 3} {cy + 7} {cx} {cy + 2} Q {cx - 3} {cy + 7} {cx - 7} {cy + 4} Z" {F("ochre", 0.95)} {S("gold", 0.9)}/>')
                self.detail.append(f'<circle cx="{cx - 3}" cy="{cy - 1}" r="1.3" {F("ink")} stroke="none"/><circle cx="{cx + 3}" cy="{cy - 1}" r="1.3" {F("ink")} stroke="none"/>')
        elif b == "roundel":
            self.detail.append(E(0, sh + 34, 12, 12, "gold", "ink", 1.0, 0.9))
            self.detail.append(E(0, sh + 34, 8, 8, "cinnabar", "gold", 1.2, 0.85))
            self.detail.append(motif(ch.get("roundelMotif", "cloud"), 0, sh + 34, 4.2, "paper", 0.95))
        elif b == "feiyu":  # 飞鱼服：胸前、双肩团纹
            for (cx, cy, r) in ((0, sh + 34, 11), (-(self.hw - 8), sh + 13, 7), (self.hw - 8, sh + 13, 7)):
                self.detail.append(E(cx, cy, r, r, "none", "gold", 2.2, 1.0, 0.95))
                self.detail.append(E(cx, cy, r - 3.2, r - 3.2, "gold", op=0.28))
                self.detail.append(f'<path d="M {n(cx - r * 0.55)} {n(cy)} Q {n(cx)} {n(cy - r * 0.7)} {n(cx + r * 0.55)} {n(cy)} Q {n(cx)} {n(cy + r * 0.5)} {n(cx - r * 0.55)} {n(cy)} Z M {n(cx)} {n(cy - r * 0.1)} l {n(-r * 0.5)} {n(-r * 0.5)} M {n(cx)} {n(cy + r * 0.1)} l {n(r * 0.5)} {n(r * 0.35)}" {S("gold", 1.3, 0.95)} fill="none"/>')
        elif b == "round_big":  # 团龙/团花大纹
            self.detail.append(E(0, sh + 34, 13, 13, "none", "gold", 2.4, 1.0, 0.95))
            self.detail.append(E(0, sh + 34, 9.4, 9.4, "gold", op=0.25))
            self.detail.append(motif(ch.get("roundelMotif", "baoxiang"), 0, sh + 34, 5.2, "gold", 0.98, 1.3))

    # ----------------------------------------------------------- sleeves
    def sleeve(self, s, wide=None):
        ch = self.ch
        hw, sh = self.hw, self.sh
        st = wide or ch.get("sleeve", "wide")
        if st == "narrow":
            out, cuff, reach, drop = 7, 4.6, 62, 1
        elif st == "half":
            out, cuff, reach, drop = 9, 7, 26, 2
        elif st == "wide":
            out, cuff, reach, drop = 13, 9, 62, 15
        else:  # huge 大袖
            out, cuff, reach, drop = 20, 15, 64, 30
        if self.fem:
            out += 1
            cuff += 1.5 if st in ("wide", "huge") else 0.6
        d = (f"M {n(s * (hw - 12))} {n(sh + 1)} Q {n(s * (hw + out - 2))} {n(sh - 2)} {n(s * (hw + out + 3))} {n(sh + 22)} "
             f"L {n(s * (hw + out + cuff - 3))} {n(sh + reach - 3)} L {n(s * (hw + out - 1))} {n(sh + reach + drop)} "
             f"Q {n(s * (hw + out - 8))} {n(sh + reach + drop + 4)} {n(s * (hw + out - 8))} {n(sh + reach + drop - 3)} "
             f"Q {n(s * (hw - cuff * 0.4))} {n(sh + 46)} {n(s * (hw - 12))} {n(sh + 1)} Z")
        self.base.append(P(d, self.main, "ink", 1.3, self.main_op))
        self.sil.append(d)
        # cuff trim
        cx1, cy1 = s * (hw + out + cuff - 3), sh + reach - 3
        cx2, cy2 = s * (hw + out - 1), sh + reach + drop
        self.detail.append(f'<path d="M {n(cx1)} {n(cy1)} L {n(cx2)} {n(cy2)}" {S(self.trim, 4.2, 0.92)}/>')
        self.detail.append(f'<path d="M {n(cx1 - s * 1.5)} {n(cy1 - 2)} L {n(cx2 - s * 1.5)} {n(cy2 - 2)}" {S("gold", 1.0, 0.8)}/>')
        # fold line
        self.detail.append(f'<path d="M {n(s * (hw + out - 2))} {n(sh + 16)} Q {n(s * (hw + out - 5))} {n(sh + 40)} {n(s * (hw + out + 1))} {n(sh + reach + drop - 8)}" {S("ink", 1.0, 0.28)} fill="none"/>')
        hx = s * (hw + out + cuff * 0.45 - 2)
        hy = sh + reach + drop - 4 if st in ("wide", "huge", "narrow") else sh + reach + 2
        if st == "narrow":
            hx, hy = s * (hw + out + 1), sh + reach + 3
        hand = (hx, hy)
        if s > 0:
            self.hand = hand
        if self.view != "back" or True:
            self.detail.append(E(hx, hy + 1, 4.2, 5.2, self.skin, "ink", 1.0))
            self.detail.append(L(hx - s * 1.5, hy + 2, hx + s * 1.5, hy + 4, "ink", 0.8, 0.5))

    # ----------------------------------------------------------- head & hats
    def face_path(self):
        hc = self.hc
        return (f"M -14 {n(hc - 2)} C -14.6 {n(hc - 15)} -8 {n(hc - 20)} 0 {n(hc - 20)} C 8 {n(hc - 20)} 14.6 {n(hc - 15)} 14 {n(hc - 2)} "
                f"C 14 {n(hc + 8)} 8 {n(hc + 17)} 0 {n(hc + 20.5)} C -8 {n(hc + 17)} -14 {n(hc + 8)} -14 {n(hc - 2)} Z")

    def head(self):
        ch = self.ch
        hc = self.hc
        fem = self.fem
        back = self.view == "back"
        hair = ch.get("hair", "topknot")
        hat = ch.get("headwear")
        hatc = ch.get("hatColor", "ink")
        # neck
        if not back:
            self.detail.append(P(quad([(-6.2, hc + 16), (6.2, hc + 16), (8, self.sh + 6), (-8, self.sh + 6)]), self.skin, "ink", 1.0))
        # behind-head hair / cloth
        if hair == "loose":
            for s in (-1, 1):
                d = (f"M {n(s * 14)} {n(hc - 6)} C {n(s * 20)} {n(hc + 22)} {n(s * 18)} {n(hc + 44)} {n(s * 12)} {n(hc + 60)} "
                     f"L {n(s * 6)} {n(hc + 54)} C {n(s * 10)} {n(hc + 34)} {n(s * 10)} {n(hc + 12)} {n(s * 10)} {n(hc - 6)} Z")
                self.behind.append(P(d, "ink", "ink", 0.8))
        elif hair == "braid":
            pass
        # head mass
        if back:
            self.base.append(E(0, hc, 16.8, 20.3, "ink", "ink", 1.0))
            self.sil.append("M -16.8 %d a 16.8 20.3 0 1 0 33.6 0 a 16.8 20.3 0 1 0 -33.6 0" % hc)
        else:
            self.base.append(E(0, hc, 16.4, 20.2, "ink", "ink", 1.0))
            self.sil.append("M -16.4 %d a 16.4 20.2 0 1 0 32.8 0 a 16.4 20.2 0 1 0 -32.8 0" % hc)
            self.base.append(E(-14.2, hc + 1.5, 2.6, 4.2, self.skin, "ink", 1.0))
            self.base.append(E(14.2, hc + 1.5, 2.6, 4.2, self.skin, "ink", 1.0))
            face = self.face_path()
            self.base.append(P(face, self.skin, "ink", 1.3))
            # hair front (not for shaved/bald)
            if hair not in ("shaved", "bald"):
                cap = (f"M -15.2 {n(hc - 2)} C -16 {n(hc - 15)} -8 {n(hc - 21.5)} 0 {n(hc - 21.5)} C 8 {n(hc - 21.5)} 16 {n(hc - 15)} 15.2 {n(hc - 2)} "
                       f"C 12 {n(hc - 9)} 7 {n(hc - 12.4)} 0 {n(hc - 12.4)} C -7 {n(hc - 12.4)} -12 {n(hc - 9)} -15.2 {n(hc - 2)} Z")
                self.base.append(P(cap, "ink", "ink", 0.8))
                if hair in ("bun", "topknot", "bun_side", "high", "double_ring", "twin", "child"):
                    self.hair_top(hair)
            # face details & beard
            self.face_detail()
        # back view hair extras
        if back and hair in ("bun", "topknot", "bun_side", "high", "double_ring", "twin", "child"):
            self.hair_top(hair)
        if hair == "braid":
            self.detail.append(f'<path d="M {n(13)} {n(hc + 14)} Q {n(20)} {n(hc + 40)} {n(15)} {n(hc + 64)}" {S("ink", 5.2, 0.95)} fill="none"/>')
            for k in range(4):
                yy = hc + 24 + k * 10
                self.detail.append(f'<path d="M 12 {n(yy)} l 6 3 M 18 {n(yy)} l -6 3" {S("gold", 1.0, 0.85)}/>')
        if hat == "diji":
            self.hat_diji()
        elif hat:
            self.hat(hat, hatc)
        if self.ch.get("headscarf"):
            sc = self.ch["headscarf"]
            self.detail.append(f'<path d="M -15.5 {n(hc - 1)} Q 0 {n(hc - 13)} 15.5 {n(hc - 1)}" {S(sc, 3.0, 0.95)} fill="none"/>')

    def hair_top(self, hair):
        hc = self.hc
        c = "ink"
        if hair in ("bun", "topknot"):
            self.base.append(E(0, hc - 26.5, 7.2, 6.2, c, "ink", 0.8))
            self.detail.append(f'<path d="M -6 {n(hc - 24.5)} Q 0 {n(hc - 21.8)} 6 {n(hc - 24.5)}" {S(self.accent, 1.8, 0.95)} fill="none"/>')
        elif hair == "bun_side":
            self.base.append(E(6, hc - 24, 7.6, 6.6, c, "ink", 0.8))
            self.detail.append(f'<path d="M -1 {n(hc - 22)} Q 6 {n(hc - 19)} 13 {n(hc - 22)}" {S(self.accent, 1.8, 0.95)} fill="none"/>')
        elif hair == "high":
            self.base.append(P(f"M -8 {n(hc - 17)} Q -11 {n(hc - 40)} -2 {n(hc - 45)} Q 8 {n(hc - 47)} 10 {n(hc - 32)} Q 11 {n(hc - 20)} 6 {n(hc - 15)} Z", c, "ink", 0.8))
            self.detail.append(L(-13, hc - 36, 15, hc - 38, self.accent, 1.8, 0.95))
            self.detail.append(E(-14, hc - 34, 1.6, 1.6, "cinnabar", "ink", 0.5))
            self.detail.append(L(-14, hc - 32, -14, hc - 26, "cinnabar", 1.2, 0.9))
            self.detail.append(E(16, hc - 38, 1.7, 1.7, "gold", "ink", 0.5))
        elif hair == "double_ring":
            for s in (-1, 1):
                self.base.append(f'<ellipse cx="{n(s * 6)}" cy="{n(hc - 33)}" rx="5.2" ry="8.4" fill="none" {S("ink", 4.6)} transform="rotate({s * 14} {n(s * 6)} {n(hc - 33)})"/>')
            self.detail.append(E(0, hc - 22, 2.6, 2.6, "gold", "ink", 0.6))
        elif hair == "twin":
            for s in (-1, 1):
                self.base.append(E(s * 9, hc - 21, 5.6, 5.0, c, "ink", 0.8))
                self.detail.append(f'<circle cx="{n(s * 9)}" cy="{n(hc - 21)}" r="1.6" {F("gold")} stroke="none"/>')
        elif hair == "child":
            self.base.append(E(0, hc - 25, 5.0, 4.6, c, "ink", 0.8))
            for s in (-1, 1):
                self.base.append(E(s * 10, hc - 17.5, 4.4, 4.0, c, "ink", 0.8))
                self.detail.append(f'<circle cx="{n(s * 10)}" cy="{n(hc - 17.5)}" r="1.4" {F("cinnabar")} stroke="none"/>')
        elif hair == "bald":
            pass

    def face_detail(self):
        ch = self.ch
        hc = self.hc
        fem = self.fem
        brow = ch.get("brow", "thin" if fem else "normal")
        age = ch.get("age", "adult")
        ink_op = 0.72 if age == "elder" else 1.0
        # brows
        if brow == "sword":
            for s in (-1, 1):
                self.detail.append(L(s * 10.8, hc - 4.0, s * 2.4, hc - 6.0, "ink", 2.3, 0.95))
        elif brow == "thin":
            for s in (-1, 1):
                self.detail.append(f'<path d="M {n(s * 10.6)} {n(hc - 4.6)} Q {n(s * 6.6)} {n(hc - 6.8)} {n(s * 2.8)} {n(hc - 4.9)}" fill="none" {S("ink", 1.15, ink_op)}/>')
        else:
            for s in (-1, 1):
                self.detail.append(f'<path d="M {n(s * 10.6)} {n(hc - 4.6)} Q {n(s * 6.6)} {n(hc - 6.5)} {n(s * 2.6)} {n(hc - 4.7)}" fill="none" {S("ink", 1.9, ink_op)}/>')
        # eyes
        for s in (-1, 1):
            self.detail.append(f'<path d="M {n(s * 10)} {n(hc - 0.2)} Q {n(s * 6.4)} {n(hc - 2.6)} {n(s * 2.8)} {n(hc + 0.2)}" fill="none" {S("ink", 1.5)}/>')
            self.detail.append(E(s * 6.3, hc + 0.9, 1.15, 1.4, "ink"))
            self.detail.append(f'<path d="M {n(s * 4)} {n(hc + 2.6)} Q {n(s * 6.3)} {n(hc + 3.6)} {n(s * 8.8)} {n(hc + 2.2)}" fill="none" {S("ink", 0.8, 0.5)}/>')
        # nose
        self.detail.append(f'<path d="M 0.6 {n(hc + 2.2)} Q 2.1 {n(hc + 6.4)} 0.4 {n(hc + 7.6)} Q -0.8 {n(hc + 8.0)} -1.5 {n(hc + 7.1)}" fill="none" {S("ink", 1.0, 0.8)}/>')
        # mouth
        if fem:
            self.detail.append(P(f"M -3.4 {n(hc + 11.6)} Q 0 {n(hc + 9.8)} 3.4 {n(hc + 11.6)} Q 0 {n(hc + 14.2)} -3.4 {n(hc + 11.6)} Z", "cinnabar", "ink", 0.6, 0.9))
        else:
            self.detail.append(f'<path d="M -3.8 {n(hc + 12.2)} Q 0 {n(hc + 13.2)} 3.8 {n(hc + 12.2)}" fill="none" {S("ink", 1.35, 0.95)}/>')
            self.detail.append(f'<path d="M -2.6 {n(hc + 14.2)} Q 0 {n(hc + 15.2)} 2.6 {n(hc + 14.2)}" fill="none" {S("ink", 0.8, 0.5)}/>')
        if fem or ch.get("makeup"):
            self.detail.append(E(-8.6, hc + 6.6, 3.6, 2.4, "cinnabar", op=0.15))
            self.detail.append(E(8.6, hc + 6.6, 3.6, 2.4, "cinnabar", op=0.15))
        if ch.get("huadian"):  # 花钿
            self.detail.append(f'<path d="M 0 {n(hc - 10.4)} q 2.2 2.0 0 4.2 q -2.2 -2.2 0 -4.2 Z M 0 {n(hc - 10.4)} q -2.4 1.4 -2.0 3.6 M 0 {n(hc - 10.4)} q 2.4 1.4 2.0 3.6" {F("cinnabar", 0.95)} {S("cinnabar", 0.6)}/>')
        if ch.get("mianye"):  # 面靥
            for s in (-1, 1):
                self.detail.append(E(s * 7.6, hc + 10.2, 1.0, 1.0, "cinnabar", op=0.8))
        if age == "elder":
            for k in range(2):
                self.detail.append(f'<path d="M -5 {n(hc - 8.2 - k * 2.6)} Q 0 {n(hc - 9.4 - k * 2.6)} 5 {n(hc - 8.2 - k * 2.6)}" fill="none" {S("ink", 0.7, 0.4)}/>')
            for s in (-1, 1):
                self.detail.append(f'<path d="M {n(s * 3.4)} {n(hc + 8.6)} Q {n(s * 6.2)} {n(hc + 11.4)} {n(s * 5.6)} {n(hc + 14.6)}" fill="none" {S("ink", 0.7, 0.4)}/>')
        if ch.get("hair") == "shaved":
            for k in range(3):
                self.detail.append(E(-3.2 + k * 3.2, hc - 9, 1.1, 1.1, "cinnabar", op=0.7))
        b = ch.get("beard")
        if b and not fem:
            dark = "ink"
            if b in ("moustache", "three", "full", "long"):
                self.detail.append(f'<path d="M -6.8 {n(hc + 9.6)} Q -3.2 {n(hc + 8.2)} 0 {n(hc + 9.3)} Q 3.2 {n(hc + 8.2)} 6.8 {n(hc + 9.6)} Q 3.4 {n(hc + 11.6)} 0 {n(hc + 10.4)} Q -3.4 {n(hc + 11.6)} -6.8 {n(hc + 9.6)} Z" {F(dark, 0.9)}/>')
            if b == "goatee":
                self.detail.append(P(f"M -3 {n(hc + 16)} Q 0 {n(hc + 27)} 3 {n(hc + 16)} Q 0 {n(hc + 18.6)} -3 {n(hc + 16)} Z", dark, op=0.9))
            elif b == "three":
                self.detail.append(P(f"M -3 {n(hc + 16)} Q 0 {n(hc + 25)} 3 {n(hc + 16)} Z", dark, op=0.9))
                for s in (-1, 1):
                    self.detail.append(f'<path d="M {n(s * 6)} {n(hc + 10.6)} Q {n(s * 8.6)} {n(hc + 20)} {n(s * 6.6)} {n(hc + 27)}" fill="none" {S("ink", 1.4, 0.85)}/>')
            elif b == "full":
                self.detail.append(P(f"M -11 {n(hc + 7)} Q -10.6 {n(hc + 22)} 0 {n(hc + 29)} Q 10.6 {n(hc + 22)} 11 {n(hc + 7)} Q 5 {n(hc + 13)} 0 {n(hc + 13)} Q -5 {n(hc + 13)} -11 {n(hc + 7)} Z", dark, op=0.86))
            elif b == "long":
                self.detail.append(P(f"M -4.6 {n(hc + 13)} Q -7 {n(hc + 36)} 0 {n(hc + 50)} Q 7 {n(hc + 36)} 4.6 {n(hc + 13)} Q 0 {n(hc + 16)} -4.6 {n(hc + 13)} Z", dark, op=0.88))
                for s in (-1, 1):
                    self.detail.append(f'<path d="M {n(s * 6.2)} {n(hc + 10.4)} Q {n(s * 9.4)} {n(hc + 24)} {n(s * 7)} {n(hc + 34)}" fill="none" {S("ink", 1.2, 0.75)}/>')
        if fem and ch.get("earrings"):
            for s in (-1, 1):
                self.detail.append(f'<circle cx="{n(s * 14.6)}" cy="{n(hc + 8)}" r="1.6" {F("gold")} {S("ink", 0.5)}/>')
        # neck/collar tie (gorget) for 立领
        if ch.get("collar") == "stand" and self.view != "back":
            self.detail.append(P(quad([(-8, self.sh - 4), (8, self.sh - 4), (7, self.sh + 9), (-7, self.sh + 9)]), self.trim, "ink", 0.8))
            self.detail.append(E(0, self.sh + 2, 1.7, 1.7, "gold", "ink", 0.6))

    # ----------------------------------------------------------- hats
    def hat(self, hat, c):
        hc = self.hc
        g = self.accent
        p = []
        if hat == "jier":
            p.append(L(-13, hc - 27, 14, hc - 29, g, 1.8, 0.95))
            p.append(E(-13, hc - 27, 1.6, 1.6, "cinnabar", "ink", 0.5))
        elif hat == "guan":  # 小冠
            p.append(P(f"M -7 {n(hc - 22)} L -6 {n(hc - 36)} Q 0 {n(hc - 39)} 6 {n(hc - 36)} L 7 {n(hc - 22)} Z", c, "ink", 0.9))
            p.append(f'<path d="M -6.4 {n(hc - 23.5)} Q 0 {n(hc - 20.5)} 6.4 {n(hc - 23.5)}" fill="none" {S(g, 1.8, 0.95)}/>')
            p.append(L(-9, hc - 24, 10, hc - 25, g, 1.5, 0.9))
        elif hat == "jin":  # 巾/幅巾
            p.append(P(f"M -17 {n(hc - 8)} C -18 {n(hc - 26)} -6 {n(hc - 34)} 0 {n(hc - 33)} C 6 {n(hc - 34)} 18 {n(hc - 26)} 17 {n(hc - 8)} C 12 {n(hc - 16)} 6 {n(hc - 18)} 0 {n(hc - 18)} C -6 {n(hc - 18)} -12 {n(hc - 16)} -17 {n(hc - 8)} Z", c, "ink", 1.0))
            p.append(f'<path d="M 9 {n(hc - 30)} Q 20 {n(hc - 28)} 24 {n(hc - 14)} Q 17 {n(hc - 22)} 10 {n(hc - 24)} Z" {F(c, 0.92)} {S("ink", 0.8)}/>')
            p.append(f'<path d="M -16 {n(hc - 10)} Q 0 {n(hc - 17)} 16 {n(hc - 10)}" fill="none" {S(g, 2.6, 0.9)}/>')
        elif hat == "lunjin":  # 纶巾
            p.append(P(f"M -15 {n(hc - 8)} L -12 {n(hc - 36)} Q 0 {n(hc - 43)} 12 {n(hc - 36)} L 15 {n(hc - 8)} Q 0 {n(hc - 15)} -15 {n(hc - 8)} Z", c, "ink", 1.0))
            p.append(f'<path d="M -8 {n(hc - 34)} L -7 {n(hc - 14)} M 0 {n(hc - 38)} L 0 {n(hc - 14)} M 8 {n(hc - 34)} L 7 {n(hc - 14)}" fill="none" {S("paper", 0.9, 0.5)}/>')
            p.append(f'<path d="M -13 {n(hc - 12)} Q -20 {n(hc + 4)} -16 {n(hc + 20)} L -11 {n(hc + 18)} Q -14 {n(hc + 4)} -9 {n(hc - 10)} Z" {F(c, 0.95)} {S("ink", 0.8)}/>')
            p.append(f'<path d="M 13 {n(hc - 12)} Q 20 {n(hc + 4)} 16 {n(hc + 20)} L 11 {n(hc + 18)} Q 14 {n(hc + 4)} 9 {n(hc - 10)} Z" {F(c, 0.95)} {S("ink", 0.8)}/>')
            p.append(L(-15, hc - 9, 15, hc - 9, g, 1.8, 0.9))
        elif hat == "longguan":  # 漆纱笼冠
            p.append(R(-12, hc - 44, 24, 32, c, "ink", 1.0, 3, 0.95))
            for xx in (-6, 0, 6):
                p.append(L(xx, hc - 42, xx, hc - 16, g, 1.2, 0.85))
            p.append(L(-12, hc - 16, 12, hc - 16, g, 2.4, 0.95))
            p.append(L(-12, hc - 43, 12, hc - 43, g, 1.6, 0.9))
            p.append(L(-15, hc - 20, 15, hc - 20, g, 1.4, 0.85))
        elif hat == "jinxian":  # 进贤冠
            p.append(P(f"M -13 {n(hc - 9)} L -10 {n(hc - 30)} L 5 {n(hc - 37)} L 13 {n(hc - 13)} L 12 {n(hc - 8)} L -12 {n(hc - 8)} Z", c, "ink", 1.0))
            for k in range(3):
                xx = -5 + k * 5
                p.append(L(xx, hc - 35 + k * 0.6, xx + 4, hc - 11, g, 1.1, 0.9))
            p.append(f'<path d="M -13 {n(hc - 9)} Q 0 {n(hc - 14)} 13 {n(hc - 9)}" fill="none" {S(g, 2.2, 0.95)}/>')
        elif hat == "wuguan":  # 武冠·鹖冠
            p.append(P(f"M -15 {n(hc - 8)} Q -16 {n(hc - 31)} 0 {n(hc - 34)} Q 16 {n(hc - 31)} 15 {n(hc - 8)} Q 0 {n(hc - 15)} -15 {n(hc - 8)} Z", c, "ink", 1.0))
            p.append(f'<path d="M -15 {n(hc - 10)} Q 0 {n(hc - 16)} 15 {n(hc - 10)}" fill="none" {S(g, 2.6, 0.95)}/>')
            for s in (-1, 1):
                p.append(f'<path d="M {n(s * 10)} {n(hc - 30)} Q {n(s * 20)} {n(hc - 48)} {n(s * 8)} {n(hc - 58)}" fill="none" {S("cinnabar", 2.6, 0.95)}/>')
                p.append(f'<path d="M {n(s * 12)} {n(hc - 34)} Q {n(s * 24)} {n(hc - 44)} {n(s * 19)} {n(hc - 54)}" fill="none" {S(g, 1.4, 0.9)}/>')
        elif hat == "changguan":  # 长冠
            p.append(P(f"M -6 {n(hc - 14)} L -8 {n(hc - 52)} L 8 {n(hc - 54)} L 6 {n(hc - 14)} Z", c, "ink", 1.0))
            p.append(L(-6.4, hc - 44, 7.4, hc - 45.6, g, 1.4, 0.9))
            p.append(P(f"M -12 {n(hc - 13)} L 12 {n(hc - 13)} L 10 {n(hc - 6)} L -10 {n(hc - 6)} Z", c, "ink", 0.9))
            p.append(L(-11, hc - 12, 11, hc - 12, g, 1.8, 0.95))
        elif hat == "mianguan":  # 冕冠
            p.append(P(f"M -13 {n(hc - 8)} L -11 {n(hc - 30)} L 11 {n(hc - 30)} L 13 {n(hc - 8)} Q 0 {n(hc - 14)} -13 {n(hc - 8)} Z", c, "ink", 1.0))
            p.append(P(f"M -22 {n(hc - 35)} L 22 {n(hc - 39)} L 22 {n(hc - 33)} L -22 {n(hc - 29)} Z", c, "ink", 1.1))
            p.append(L(-22, hc - 34, 22, hc - 38, g, 1.8, 0.95))
            for i in range(4):
                xx = -19 + i * 4.2
                p.append(L(xx, hc - 30 + i * 0.36, xx, hc - 15, g, 0.9, 0.9))
                for k in range(3):
                    p.append(E(xx, hc - 26 + k * 4.6 + i * 0.3, 1.2, 1.2, "paper" if k % 2 else "cinnabar", "ink", 0.4))
            p.append(f'<path d="M -11 {n(hc - 26)} H 11" {S(g, 2.4, 0.95)}/>')
            p.append(E(0, hc - 28, 3.0, 3.0, "gold", "ink", 0.6))
        elif hat in ("futou_soft", "futou_hard", "zhanjiao", "wushamao"):
            p.append(P(f"M -16 {n(hc - 8)} C -17 {n(hc - 30)} -6 {n(hc - 38)} 0 {n(hc - 38)} C 6 {n(hc - 38)} 17 {n(hc - 30)} 16 {n(hc - 8)} Q 0 {n(hc - 16)} -16 {n(hc - 8)} Z", c, "ink", 1.0))
            p.append(E(0, hc - 38, 4.2, 3.2, c, "ink", 0.9))
            p.append(f'<path d="M -15.6 {n(hc - 10)} Q 0 {n(hc - 17)} 15.6 {n(hc - 10)}" fill="none" {S(g, 1.8, 0.9)}/>')
            if hat == "futou_soft":
                for s in (-1, 1):
                    p.append(f'<path d="M {n(s * 12)} {n(hc - 12)} Q {n(s * 22)} {n(hc - 2)} {n(s * 18)} {n(hc + 16)}" fill="none" {S(c, 3.4, 0.95)}/>')
            elif hat == "futou_hard":
                for s in (-1, 1):
                    p.append(f'<path d="M {n(s * 13)} {n(hc - 14)} Q {n(s * 25)} {n(hc - 20)} {n(s * 31)} {n(hc - 12)} L {n(s * 30)} {n(hc - 9)} Q {n(s * 23)} {n(hc - 14)} {n(s * 13)} {n(hc - 10)} Z" {F(c)} {S("ink", 0.8)}/>')
            elif hat == "zhanjiao":
                for s in (-1, 1):
                    p.append(R(s * 20 if s > 0 else -45, hc - 17, 25, 3.4, c, "ink", 0.7, 1.4))
                    p.append(L(s * 44, hc - 14.5, s * 44, hc - 13.6, g, 1.3, 0.0))
            elif hat == "wushamao":
                for s in (-1, 1):
                    p.append(E(s * 26, hc - 15, 10.5, 5.4, c, "ink", 0.9))
                    p.append(E(s * 17.5, hc - 15, 2.0, 2.0, g, "ink", 0.5))
        elif hat == "fangjin":  # 方巾
            p.append(P(f"M -17 {n(hc - 10)} L -15 {n(hc - 35)} L 15 {n(hc - 35)} L 17 {n(hc - 10)} Q 0 {n(hc - 17)} -17 {n(hc - 10)} Z", c, "ink", 1.0))
            p.append(L(-15, hc - 35, 15, hc - 35, g, 1.8, 0.9))
            p.append(f'<path d="M -15 {n(hc - 33)} L 15 {n(hc - 33)} M -10 {n(hc - 26)} H 10" fill="none" {S("paper", 0.9, 0.35)}/>')
            for s in (-1, 1):
                p.append(P(f"M {n(s * 17)} {n(hc - 14)} L {n(s * 21)} {n(hc + 10)} L {n(s * 13)} {n(hc + 12)} L {n(s * 12)} {n(hc - 10)} Z", c, "ink", 0.9))
        elif hat == "xiaomao":  # 六合一统帽/小帽
            p.append(P(f"M -16 {n(hc - 8)} Q -16 {n(hc - 33)} 0 {n(hc - 36)} Q 16 {n(hc - 33)} 16 {n(hc - 8)} Q 0 {n(hc - 15)} -16 {n(hc - 8)} Z", c, "ink", 1.0))
            for k in range(-2, 3):
                p.append(f'<path d="M 0 {n(hc - 36)} Q {n(k * 6)} {n(hc - 22)} {n(k * 6.4)} {n(hc - 9)}" fill="none" {S(g, 0.9, 0.7)}/>')
            p.append(f'<path d="M -15.6 {n(hc - 10)} Q 0 {n(hc - 16.5)} 15.6 {n(hc - 10)}" fill="none" {S(g, 1.8, 0.9)}/>')
            p.append(E(0, hc - 36, 2.6, 2.2, "cinnabar", "ink", 0.5))
        elif hat == "dali" :  # 大帽（明）
            p.append(P(f"M -20 {n(hc - 10)} Q -18 {n(hc - 34)} 0 {n(hc - 36)} Q 18 {n(hc - 34)} 20 {n(hc - 10)} Q 0 {n(hc - 18)} -20 {n(hc - 10)} Z", c, "ink", 1.0))
            p.append(f'<path d="M -20 {n(hc - 12)} Q 0 {n(hc - 20)} 20 {n(hc - 12)} L 22 {n(hc - 4)} Q 0 {n(hc - 12)} -22 {n(hc - 4)} Z" {F(c, 0.95)} {S("gold", 1.6, 0.9)}/>')
            p.append(E(0, hc - 36, 3.2, 2.8, g, "ink", 0.6))
        elif hat == "douli":  # 斗笠
            p.append(P(f"M -32 {n(hc - 22)} Q 0 {n(hc - 52)} 32 {n(hc - 22)} Q 0 {n(hc - 13)} -32 {n(hc - 22)} Z", "ochre", "ink", 1.2))
            for k in range(-2, 3):
                p.append(f'<path d="M 0 {n(hc - 46)} Q {n(k * 9)} {n(hc - 34)} {n(k * 13)} {n(hc - 21)}" fill="none" {S("ink", 0.9, 0.6)}/>')
            p.append(f'<path d="M -32 {n(hc - 22)} Q 0 {n(hc - 13)} 32 {n(hc - 22)}" fill="none" {S("gold", 1.8, 0.9)}/>')
            p.append(E(0, hc - 47, 2.4, 2.2, "gold", "ink", 0.6))
            p.append(f'<path d="M -12 {n(hc - 17)} Q -6 {n(hc - 2)} 0 {n(hc + 8)} M 12 {n(hc - 17)} Q 6 {n(hc - 2)} 0 {n(hc + 8)}" fill="none" {S("ink", 0.9, 0.55)}/>')
        elif hat == "zhanli":  # 毡笠
            p.append(P(f"M -30 {n(hc - 22)} Q 0 {n(hc - 47)} 30 {n(hc - 22)} Q 0 {n(hc - 13)} -30 {n(hc - 22)} Z", c, "ink", 1.2))
            p.append(f'<path d="M -30 {n(hc - 22)} Q 0 {n(hc - 13)} 30 {n(hc - 22)}" fill="none" {S(g, 2.0, 0.9)}/>')
            p.append(E(0, hc - 46, 2.8, 2.6, g, "ink", 0.6))
            p.append(f'<path d="M -18 {n(hc - 22)} Q 0 {n(hc - 37)} 18 {n(hc - 22)}" fill="none" {S("paper", 0.9, 0.3)}/>')
        elif hat == "gugu":  # 罟罟冠
            p.append(P(f"M -9 {n(hc - 18)} L -13 {n(hc - 64)} L 0 {n(hc - 72)} L 13 {n(hc - 64)} L 9 {n(hc - 18)} Z", g, "ink", 1.2))
            p.append(f'<path d="M -10 {n(hc - 30)} H 10 M -11 {n(hc - 42)} H 11 M -12 {n(hc - 54)} H 12" fill="none" {S("cinnabar", 1.4, 0.85)}/>')
            for s in (-1, 1):
                p.append(E(s * 5, hc - 36, 2.0, 2.0, "teal", "ink", 0.5))
                p.append(E(s * 6, hc - 50, 2.0, 2.0, "paper", "ink", 0.5))
                p.append(P(f"M {n(s * 9)} {n(hc - 20)} L {n(s * 17)} {n(hc + 10)} L {n(s * 8)} {n(hc + 10)} L {n(s * 7)} {n(hc - 20)} Z", "paper", "ink", 0.8, 0.75))
            p.append(P(f"M 0 {n(hc - 72)} L -7 {n(hc - 90)} L -1 {n(hc - 84)} L 0 {n(hc - 96)} L 2 {n(hc - 84)} L 8 {n(hc - 90)} Z", "cinnabar", "ink", 0.8))
            p.append(f'<path d="M -13 {n(hc - 64)} Q 0 {n(hc - 68)} 13 {n(hc - 64)}" fill="none" {S("gold", 2.2, 0.95)}/>')
        elif hat == "diji":  # 狄髻 + 头面
            self.hat_diji()
        elif hat == "weimao":  # 帷帽
            p.append(P(f"M -27 {n(hc - 24)} Q 0 {n(hc - 44)} 27 {n(hc - 24)} Q 0 {n(hc - 17)} -27 {n(hc - 24)} Z", "ochre", "ink", 1.2))
            p.append(f'<path d="M -27 {n(hc - 24)} Q 0 {n(hc - 17)} 27 {n(hc - 24)}" fill="none" {S(g, 1.8, 0.9)}/>')
            p.append(P(f"M -27 {n(hc - 24)} Q -31 {n(hc + 2)} -24 {n(hc + 30)} L 24 {n(hc + 30)} Q 31 {n(hc + 2)} 27 {n(hc - 24)} Q 0 {n(hc - 17)} -27 {n(hc - 24)} Z", "paper", "ink", 0.8, 0.32))
            for s in (-1, 1):
                p.append(f'<path d="M {n(s * 24)} {n(hc - 20)} Q {n(s * 31)} {n(hc + 4)} {n(s * 25)} {n(hc + 28)}" fill="none" {S("paper", 1.6, 0.55)}/>')
            p.append(E(0, hc - 43, 2.8, 2.6, g, "ink", 0.6))
        elif hat == "hufu":  # 翻领胡帽
            p.append(P(f"M -15 {n(hc - 12)} Q -15 {n(hc - 31)} 0 {n(hc - 34)} Q 15 {n(hc - 31)} 15 {n(hc - 12)} Z", c, "ink", 1.0))
            p.append(P(f"M -19 {n(hc - 15)} Q 0 {n(hc - 5)} 19 {n(hc - 15)} L 19 {n(hc - 10)} Q 0 {n(hc)} -19 {n(hc - 10)} Z", g, "ink", 0.9))
            p.append(E(0, hc - 33, 3.0, 3.0, "cinnabar", "ink", 0.6))
            p.append(L(-15, hc - 14, 15, hc - 14, "gold", 1.4, 0.9))
        elif hat == "daoguan":  # 道冠
            p.append(P(f"M -6 {n(hc - 25)} L -4.4 {n(hc - 38)} L 0 {n(hc - 43)} L 4.4 {n(hc - 38)} L 6 {n(hc - 25)} Z", c, "ink", 1.0))
            p.append(L(-10, hc - 29, 10, hc - 31, g, 1.6, 0.95))
            p.append(E(0, hc - 39, 1.8, 1.8, "cinnabar", "ink", 0.5))
            p.append(f'<path d="M -6 {n(hc - 26)} Q 0 {n(hc - 23)} 6 {n(hc - 26)}" fill="none" {S(g, 1.6, 0.95)}/>')
        elif hat == "zhanmao":  # 毡帽（牧人/北地）
            p.append(P(f"M -18 {n(hc - 10)} Q -18 {n(hc - 32)} 0 {n(hc - 35)} Q 18 {n(hc - 32)} 18 {n(hc - 10)} Q 0 {n(hc - 16)} -18 {n(hc - 10)} Z", c, "ink", 1.1))
            p.append(f'<path d="M -22 {n(hc - 12)} Q 0 {n(hc - 3)} 22 {n(hc - 12)}" fill="none" {S("ochre", 4.2, 0.95)}/>')
            p.append(f'<path d="M -22 {n(hc - 12)} Q 0 {n(hc - 3)} 22 {n(hc - 12)}" fill="none" {S("ink", 1.0, 0.7)}/>')
        elif hat == "rujin":  # 儒巾
            p.append(P(f"M -16 {n(hc - 10)} L -13 {n(hc - 36)} Q 0 {n(hc - 43)} 13 {n(hc - 36)} L 16 {n(hc - 10)} Q 0 {n(hc - 17)} -16 {n(hc - 10)} Z", c, "ink", 1.0))
            p.append(f'<path d="M -9 {n(hc - 35)} L 0 {n(hc - 40)} L 9 {n(hc - 35)}" fill="none" {S(g, 1.8, 0.9)}/>')
            for s in (-1, 1):
                p.append(P(f"M {n(s * 15)} {n(hc - 14)} L {n(s * 19)} {n(hc + 8)} L {n(s * 12)} {n(hc + 9)} L {n(s * 11)} {n(hc - 11)} Z", c, "ink", 0.9))
        elif hat == "zhu_hat":  # 竹冠/隐士
            p.append(P(f"M -13 {n(hc - 10)} L -11 {n(hc - 28)} Q 0 {n(hc - 34)} 11 {n(hc - 28)} L 13 {n(hc - 10)} Z", "ochre", "ink", 1.0))
            p.append(L(-11, hc - 18, 11, hc - 18, "ink", 1.0, 0.7))
            p.append(L(-10, hc - 24, 10, hc - 24, "ink", 1.0, 0.7))
        if p:
            self.detail.append('<g data-hat="%s">%s</g>' % (hat, "".join(p)))

    def hat_diji(self):
        hc = self.hc
        p = []
        p.append(E(0, hc - 27, 10.5, 9.5, "ink", "ink", 1.0))
        for k in range(-1, 2):
            p.append(L(k * 5, hc - 35, k * 5.4, hc - 19, "gold", 0.9, 0.85))
        p.append(f'<path d="M -10 {n(hc - 28)} Q 0 {n(hc - 33)} 10 {n(hc - 28)}" fill="none" {S("gold", 1.2, 0.9)}/>')
        p.append(L(-17, hc - 28, 17, hc - 30, "gold", 2.0, 0.95))
        for s in (-1, 1):
            p.append(E(s * 17, hc - 29, 2.2, 2.2, "paper", "gold", 0.8))
            p.append(L(s * 17, hc - 27, s * 17.5, hc - 18, "gold", 1.0, 0.9))
            p.append(E(s * 17.5, hc - 16.6, 1.8, 1.8, "cinnabar", "ink", 0.4))
        p.append(E(0, hc - 21, 3.0, 3.6, "gold", "ink", 0.6))
        p.append(E(0, hc - 21, 1.4, 1.6, "cinnabar"))
        self.detail.append('<g data-hat="diji">%s</g>' % "".join(p))

    # ----------------------------------------------------------- outer garments
    def outer(self):
        ch = self.ch
        o = ch.get("outer")
        if not o:
            return
        hw, cw, ww, sh, wl, hp, hem = self.hw, self.cw, self.ww, self.sh, self.wl, self.hp, self.hem
        oc = ch.get("outerColor", "teal")
        g = self.accent
        back = self.view == "back"
        hemw_s = getattr(self, "skirt", None)
        hemw = (hemw_s[2] if hemw_s else ww + 12)
        if o == "beijia":  # 比甲（无袖对襟长马甲）
            bot = self.kn + 18
            hw_o = hemw + 4
            for s in (-1, 1):
                pts = [(s * 9, sh + 3), (s * (hw + 1), sh + 8), (s * (hw + 7), sh + 46), (s * hw_o, bot), (s * 10, bot)]
                self.detail.append(P(quad(pts), oc, "ink", 1.3, 0.95))
                self.detail.append(L(s * 9.5, sh + 6, s * 10.5, bot, "gold", 2.2, 0.95))
                self.detail.append(L(s * (hw + 1), sh + 10, s * (hw + 5), bot - 4, "gold", 1.2, 0.8))
                for k in range(2):
                    self.detail.append(E(s * 19, sh + 34 + k * 26, 1.6, 1.9, g, "ink", 0.5))
            if ch.get("pattern") and ch["pattern"] != "none":
                for i in range(-2, 3):
                    self.detail.append(motif(ch["pattern"], i * 12, bot - 12, 2.8, "gold", 0.85))
        elif o == "beizi":  # 褙子（直领对襟、两腋开衩）
            bot = self.hem + 6
            hw_o = hemw + 5
            for s in (-1, 1):
                pts = [(s * 8, sh + 3), (s * (hw + 1), sh + 8), (s * (hw + 8), sh + 50), (s * hw_o, bot), (s * 9, bot)]
                self.detail.append(P(quad(pts), oc, "ink", 1.3, 0.93))
                self.detail.append(L(s * 8.6, sh + 4, s * 9.6, bot, "gold", 2.6, 0.95))
                self.detail.append(L(s * (hw - 2), sh + 20, s * (hw + 6), bot, "ink", 1.1, 0.35))
                self.detail.append(L(s * (hw + 2), sh + 12, s * (hw + 8), bot - 2, "gold", 1.1, 0.75))
                for k in range(3):
                    yy = sh + 44 + k * 44
                    self.detail.append(f'<path d="M {n(s * 14)} {n(yy)} q {n(s * 10)} {n(-6)} {n(s * 20)} {n(0)}" fill="none" {S("ink", 0.9, 0.25)}/>')
            # 领抹 (decorated lapel) optional motif
            for i in range(3):
                self.detail.append(motif("cloud", 0, sh + 20 + i * 12, 2.6, "gold", 0.85))
        elif o == "pifeng":  # 披风（对襟大袖外衣）
            bot = self.hem + 4
            hw_o = hemw + 9
            for s in (-1, 1):
                pts = [(s * 7, sh + 2), (s * (hw + 2), sh + 6), (s * (hw + 12), sh + 54), (s * hw_o, bot), (s * 8, bot)]
                self.detail.append(P(quad(pts), oc, "ink", 1.4, 0.95))
                self.detail.append(L(s * 7.6, sh + 3, s * 8.6, bot, "gold", 2.8, 0.95))
                self.detail.append(L(s * 8.4, sh + 4, s * 7.6, bot - 6, "ink", 0.9, 0.3))
                self.detail.append(L(s * (hw + 4), sh + 22, s * (hw_o - 2), bot, "gold", 1.2, 0.8))
            self.detail.append(E(9, sh + 26, 2.0, 2.4, "gold", "ink", 0.6))
        elif o == "zhaojia":  # 罩甲（对襟无袖，长至腰下）
            bot = wl + 22
            hw_o = ww + 12
            for s in (-1, 1):
                pts = [(s * 8, sh + 6), (s * (hw + 2), sh + 10), (s * (hw + 4), sh + 42), (s * hw_o, bot), (s * 9, bot)]
                self.detail.append(P(quad(pts), oc, "ink", 1.3, 0.95))
                self.detail.append(L(s * 8.6, sh + 8, s * 9.6, bot, "gold", 2.2, 0.95))
                for r in range(3):
                    for c in range(2):
                        self.detail.append(R(s * (16 + c * 9) - 3, sh + 24 + r * 11, 7, 7, "none", "gold", 1.0, 1.0, 1.0, 0.85))
                        self.detail.append(E(s * (16 + c * 9) + 0.5, sh + 27.5 + r * 11, 1.1, 1.1, g))
            if back:
                pass
        elif o == "banbi":  # 半臂（短袖上衣）
            d = (f"M {-n(hw - 12)} {n(sh + 1)} Q 0 {n(sh - 6)} {n(hw - 12)} {n(sh + 1)} L {n(hw - 8)} {n(sh + 12)} L {n(ww + 2)} {n(wl + 1)} L {-n(ww + 2)} {n(wl + 1)} L {-n(hw - 8)} {n(sh + 12)} Z")
            self.detail.append(P(d, oc, "ink", 1.3, 0.94))
            for s in (-1, 1):
                pts = [(s * (hw - 11), sh + 1), (s * (hw + 13), sh + 5), (s * (hw + 15), sh + 21), (s * (hw - 1), sh + 23), (s * (hw - 7), sh + 12)]
                self.detail.append(P(quad(pts), oc, "ink", 1.2, 0.94))
                self.detail.append(L(s * (hw + 14.4), sh + 6, s * (hw + 16), sh + 21, "gold", 2.0, 0.92))
                self.detail.append(L(s * 9, sh + 4, s * 9.6, wl, "gold", 1.6, 0.85))
            for k in range(3):
                self.detail.append(E(0, sh + 16 + k * 13, 1.8, 1.8, g, "ink", 0.5))
        elif o in ("daxiushan", "hechang"):  # 大袖衫 / 鹤氅（对襟宽博）
            bot = self.hem + 2
            hw_o = hemw + 13
            oc = ch.get("outerColor", "paper")
            for s in (-1, 1):
                pts = [(s * 6, sh + 2), (s * (hw + 3), sh + 6), (s * (hw + 14), sh + 50), (s * hw_o, bot), (s * 7, bot)]
                self.detail.append(P(quad(pts), oc, "ink", 1.3, 0.80 if o == "daxiushan" else 0.92))
                self.detail.append(L(s * 6.6, sh + 3, s * 7.6, bot, "gold", 2.4, 0.95))
                self.detail.append(L(s * (hw + 6), sh + 18, s * (hw_o - 2), bot, "gold", 1.2, 0.8))
            if o == "hechang":
                for r in range(6):
                    yy = sh + 30 + r * 26
                    for i in range(-2, 3):
                        self.detail.append(f'<path d="M {i * 11 - 4} {yy + 6} q 4 {n(-6 - r * 0.6)} 8 0" fill="none" {S("gold", 0.9, 0.55)}/>')
        elif o == "fur":  # 兽皮披肩
            d = (f"M {-n(hw + 3)} {n(sh + 1)} Q 0 {n(sh - 9)} {n(hw + 3)} {n(sh + 1)} L {n(hw + 9)} {n(sh + 34)} L {n(hw - 2)} {n(sh + 46)} "
                 f"L {n(hw - 11)} {n(sh + 37)} L 0 {n(sh + 60)} L {-n(hw - 11)} {n(sh + 37)} L {-n(hw - 2)} {n(sh + 46)} L {-n(hw + 9)} {n(sh + 34)} Z")
            self.detail.append(P(d, "ochre", "ink", 1.3, 0.93))
            for r in range(3):
                for i in range(-3, 4):
                    xx = i * 7.5 + (r % 2) * 3.5
                    yy = sh + 14 + r * 12 + abs(i) * 2.2
                    self.detail.append(L(xx, yy, xx + 1.6, yy + 6, "ink", 1.0, 0.55))
            self.detail.append(f'<path d="M -10 {n(sh + 20)} Q 0 {n(sh + 40)} 10 {n(sh + 20)}" fill="none" {S("cinnabar", 1.6, 0.8)}/>')
        elif o == "suoyi":  # 蓑衣
            d = (f"M {-n(hw + 4)} {n(sh + 2)} Q 0 {n(sh - 8)} {n(hw + 4)} {n(sh + 2)} L {n(hw + 11)} {n(wl + 32)} L {n(hw - 4)} {n(wl + 26)} "
                 f"L {n(hw - 12)} {n(wl + 40)} L 0 {n(wl + 34)} L {-n(hw - 12)} {n(wl + 40)} L {-n(hw - 4)} {n(wl + 26)} L {-n(hw + 11)} {n(wl + 32)} Z")
            self.detail.append(P(d, "ochre", "ink", 1.3, 0.95))
            for r in range(5):
                yy = sh + 12 + r * 11
                for i in range(-4, 5):
                    xx = i * 6.4 + (r % 2) * 3.0
                    self.detail.append(L(xx, yy + abs(i) * 1.2, xx - 1.2, yy + 9, "ink", 1.0, 0.55))
        elif o == "pibo":  # 披帛
            col = ch.get("drapeColor", "paper")
            for s in (-1, 1):
                d = (f"M {n(s * 9)} {n(sh + 2)} Q {n(s * (hw + 13))} {n(sh + 34)} {n(s * (hw + 17))} {n(wl + 8)} "
                     f"Q {n(s * (hw + 28))} {n(wl + 38)} {n(s * (hw + 36))} {n(wl + 56)} "
                     f"Q {n(s * (hw + 22))} {n(wl + 24)} {n(s * (hw + 8))} {n(wl + 6)} Q {n(s * (hw + 4))} {n(sh + 40)} {n(s * 5)} {n(sh + 5)} Z")
                self.detail.append(P(d, col, "gold", 1.0, 0.82))
                self.detail.append(f'<path d="M {n(s * (hw + 16))} {n(wl + 8)} Q {n(s * (hw + 27))} {n(wl + 38)} {n(s * (hw + 34))} {n(wl + 53)}" fill="none" {S("ink", 0.9, 0.35)}/>')
        elif o == "yunjian":  # 云肩
            col = ch.get("drapeColor", "gold")
            d = (f"M -13 {n(sh + 1)} Q -24 {n(sh + 8)} -13 {n(sh + 15)} Q -22 {n(sh + 27)} -5 {n(sh + 22)} Q 0 {n(sh + 34)} 5 {n(sh + 22)} "
                 f"Q 22 {n(sh + 27)} 13 {n(sh + 15)} Q 24 {n(sh + 8)} 13 {n(sh + 1)} Q 0 {n(sh + 10)} -13 {n(sh + 1)} Z")
            self.detail.append(P(d, col, "ink", 1.2, 0.88))
            self.detail.append(f'<path d="M -13 {n(sh + 1)} Q 0 {n(sh + 10)} 13 {n(sh + 1)}" fill="none" {S("gold", 2.0, 0.95)}/>')
            for (x, y) in ((-19, sh + 22), (-6, sh + 28), (6, sh + 28), (19, sh + 22)):
                self.detail.append(L(x, y + 2, x, y + 9, "cinnabar", 1.4, 0.9))
                self.detail.append(E(x, y + 11, 1.8, 2.2, "cinnabar", "ink", 0.5))
            for i in range(-1, 2):
                self.detail.append(motif("cloud", i * 9, sh + 15, 2.6, "paper", 0.9))
        elif o == "armor_zhaojia":
            pass

    def armor(self):
        ch = self.ch
        a = ch.get("armor")
        if not a:
            return
        hw, cw, ww, sh, wl, hp, hem = self.hw, self.cw, self.ww, self.sh, self.wl, self.hp, self.hem
        sd = getattr(self, "skirt", None)
        hemw = sd[2] if sd else ww + 12
        legs_armor = ch.get("lower") == "armor_legs"
        g = "gold"
        back = self.view == "back"
        p = []
        if a in ("zha", "shanwen", "mingguang", "tongxiu"):
            y0, y1 = sh + 13, wl - 3
            p.append(R(-cw, y0, 2 * cw, y1 - y0, "ink", "ink", 1.1, 3, 0.84))
            rows = 4
            for r in range(rows):
                yy = y0 + 4 + r * ((y1 - y0 - 8) / rows)
                ncol = 3
                for cidx in range(ncol):
                    x = -cw + 3 + cidx * ((2 * cw - 6) / ncol)
                    wcell = (2 * cw - 6) / ncol - 2
                    if a == "shanwen":
                        p.append(f'<path d="M {n(x)} {n(yy + 6)} l {n(wcell / 2)} {n(-6)} l {n(wcell / 2)} 6 M {n(x)} {n(yy + 10)} l {n(wcell / 2)} {n(-6)} l {n(wcell / 2)} 6" fill="none" {S(g, 1.0, 0.85)}/>')
                    else:
                        p.append(R(x, yy, wcell, 6.2, "ochre", "gold", 0.8, 1.2, 0.30, 0.85))
                        p.append(E(x + 1.6, yy + 1.8, 0.8, 0.8, g))
                        p.append(E(x + wcell - 1.6, yy + 4.4, 0.8, 0.8, g))
        if a == "mingguang":
            for s in (-1, 1):
                p.append(E(s * 9.5, sh + 35, 9.5, 9.5, g, "ink", 1.4))
                p.append(E(s * 9.5, sh + 35, 5.2, 5.2, "paper", "ink", 0.9, 0.55))
                p.append(E(s * (hw + 7), sh + 10, 10.5, 7.5, "ink", "ink", 1.1))
                p.append(E(s * (hw + 11), sh + 22, 10.5, 7.0, "ink", "ink", 1.1, 0.9))
                p.append(f'<path d="M {n(s * (hw + 1))} {n(sh + 8)} Q {n(s * (hw + 12))} {n(sh + 4)} {n(s * (hw + 17))} {n(sh + 14)}" fill="none" {S(g, 1.8, 0.9)}/>')
                p.append(f'<path d="M {n(s * (hw + 3))} {n(sh + 20)} Q {n(s * (hw + 15))} {n(sh + 16)} {n(s * (hw + 20))} {n(sh + 25)}" fill="none" {S(g, 1.5, 0.85)}/>')
        elif a == "liangdang":
            p.append(R(-cw + 2, sh + 14, 2 * cw - 4, wl - sh - 18, "ink", "ink", 1.1, 3, 0.84))
            for s in (-1, 1):
                p.append(P(quad([(s * 3, sh + 15), (s * 11, sh + 15), (s * 11, sh + 1), (s * 4, sh + 1)]), "ink", "gold", 1.6, 0.92))
                p.append(E(s * 7.5, sh + 8, 1.3, 1.3, g))
            for r in range(3):
                for cidx in range(2):
                    x = -cw + 5 + cidx * (cw - 5)
                    p.append(R(x, sh + 22 + r * 14, cw - 9, 9, "ochre", "gold", 0.9, 1.4, 0.28, 0.85))
                    p.append(E(x + 2, sh + 25 + r * 14, 0.9, 0.9, g))
                    p.append(E(x + cw - 13, sh + 25 + r * 14, 0.9, 0.9, g))
        elif a == "panger":  # 胖袄（棉甲）
            col = ch.get("pangerColor", self.main)
            p.append(P(self.torso_box, col, "ink", 1.4, 0.96))
            for r in range(4):
                yy = sh + 20 + r * 15
                p.append(f'<path d="M {-n(cw - 3)} {n(yy)} Q 0 {n(yy + 5)} {n(cw - 3)} {n(yy)}" fill="none" {S("ink", 1.1, 0.5)}/>')
                for i in range(-2, 3):
                    p.append(E(i * cw * 0.36, yy + 2.4, 1.0, 1.0, g))
            if sd:
                for r in range(3):
                    yy = wl + 12 + r * 16
                    p.append(f'<path d="M {-n(hemw - 8)} {n(yy)} Q 0 {n(yy + 5)} {n(hemw - 8)} {n(yy)}" fill="none" {S("ink", 1.1, 0.45)}/>')
        # tassets / skirt plates for heavy armor
        if a in ("zha", "mingguang", "liangdang", "shanwen", "tongxiu") and (sd or legs_armor) and not back:
            rowsy0 = wl + 3 if legs_armor and not sd else wl + 6
            nrow = 2
            for r in range(nrow):
                yy = rowsy0 + r * 15
                yy2 = yy + 13
                halfw = hemw * (0.55 + 0.16 * (yy - wl) / max(1, (hem - wl)))
                for cidx in range(-1, 2):
                    cx = cidx * halfw * 0.62
                    w = halfw * 0.56
                    p.append(P(f"M {n(cx - w)} {n(yy)} L {n(cx + w)} {n(yy)} L {n(cx + w - 1.5)} {n(yy2)} L {n(cx)} {n(yy2 + 3)} L {n(cx - w + 1.5)} {n(yy2)} Z",
                               "ink", "gold", 0.9, 0.86))
                    p.append(E(cx - w * 0.5, yy + 4.5, 0.9, 0.9, g))
                    p.append(E(cx + w * 0.5, yy + 4.5, 0.9, 0.9, g))
        if a == "tongxiu":
            for s in (-1, 1):
                for yy in (sh + 18, sh + 38):
                    p.append(f'<path d="M {n(s * (hw + 2))} {n(yy)} Q {n(s * (hw + 11))} {n(yy + 4)} {n(s * (hw + 19))} {n(yy - 2)}" fill="none" {S(g, 1.6, 0.85)}/>')
        # neck guard (盆领)
        if a in ("zha", "mingguang", "shanwen"):
            p.append(P(f"M -14 {n(sh + 3)} Q 0 {n(sh - 4)} 14 {n(sh + 3)} L 15 {n(sh + 10)} Q 0 {n(sh + 4)} -15 {n(sh + 10)} Z", "ink", "gold", 1.4, 0.92))
            for s in (-1, 1):
                p.append(E(s * 11, sh + 7, 1.2, 1.2, g))
        if p:
            self.detail.append('<g data-armor="%s">%s</g>' % (a, "".join(p)))

    def back_items(self):
        ch = self.ch
        b = ch.get("backItem")
        if not b:
            return
        hc, sh, hw, wl = self.hc, self.sh, self.hw, self.wl
        if b == "basket":  # 背篓
            d = f"M {-hw + 2} {sh + 12} L {hw + 6} {sh + 10} L {hw + 10} {wl + 30} L {-hw + 8} {wl + 30} Z"
            self.behind.append(P(d, "ochre", "ink", 1.3))
            for k in range(4):
                yy = sh + 26 + k * 12
                self.behind.append(L(-hw + 4, yy, hw + 7, yy - 2, "ink", 1.0, 0.55))
            for k in range(-1, 2):
                self.behind.append(L(k * 9, sh + 14, k * 11, wl + 28, "ink", 1.0, 0.45))
            self.behind.append(f'<path d="M {n(-hw + 4)} {n(sh + 16)} Q 0 {n(sh + 2)} {n(hw + 4)} {n(sh + 12)}" fill="none" {S("ink", 2.4, 0.9)}/>')
        elif b == "quiver":  # 箭囊
            d = f"M {n(-hw - 2)} {n(sh + 20)} L {n(-hw + 12)} {n(sh + 18)} L {n(-hw + 16)} {n(wl + 6)} L {n(-hw + 2)} {n(wl + 8)} Z"
            self.behind.append(P(d, "ink", "ink", 1.2))
            self.behind.append(L(-hw + 4, sh + 22, -hw + 14, sh + 20, "gold", 1.6, 0.9))
            for k in range(3):
                self.behind.append(L(-hw + 1 + k * 3.6, sh + 20, -hw - 1 + k * 4.6, sh - 4, "ink", 1.6, 0.95))
                self.behind.append(f'<path d="M {n(-hw - 1 + k * 4.6)} {n(sh - 4)} l 3 -5 l 0 5 Z" {F("cinnabar")}/>')
        elif b == "bundle":  # 行囊
            self.behind.append(P(f"M {n(-hw - 1)} {n(sh + 16)} Q {n(-hw - 12)} {n((sh + wl) / 2)} {n(-hw + 2)} {n(wl + 12)} L {n(-hw + 16)} {n(wl + 10)} Q {n(-hw + 6)} {n((sh + wl) / 2)} {n(-hw + 12)} {n(sh + 22)} Z", "teal", "ink", 1.2, 0.95))
            self.behind.append(f'<path d="M {n(-hw - 4)} {n(sh + 34)} Q {n(-hw + 8)} {n(sh + 44)} {n(-hw + 6)} {n(wl + 6)}" fill="none" {S("gold", 1.4, 0.85)}/>')
        elif b == "gourd":  # 药葫芦
            self.behind.append(E(-hw - 7, wl + 6, 6.5, 7.5, "ochre", "ink", 1.2))
            self.behind.append(E(-hw - 8, wl - 6, 4.6, 5.2, "ochre", "ink", 1.2))
            self.behind.append(L(-hw - 8, wl - 11, -hw - 8, wl - 17, "ink", 2.0))
            self.behind.append(E(-hw - 8, wl - 17, 2.2, 2.2, "cinnabar", "ink", 0.6))
        elif b == "scroll":  # 背负书笈
            self.behind.append(P(f"M {n(-hw + 4)} {n(sh + 10)} L {n(hw + 6)} {n(sh + 8)} L {n(hw + 10)} {n(wl + 16)} L {n(-hw + 6)} {n(wl + 18)} Z", "teal", "ink", 1.2, 0.95))
            for k in range(2):
                self.behind.append(R(-hw + 12, sh + 14 + k * 9, hw * 0.9, 6, "paper", "ink", 0.8, 2))
            self.behind.append(f'<path d="M -14 {n(sh + 2)} Q -16 {n(sh + 22)} -2 {n(sh + 30)}" fill="none" {S("gold", 1.8, 0.9)}/>')
        elif b == "umbrella":  # 背伞
            self.behind.append(L(hw - 2, wl + 20, hw + 12, sh - 46, "ink", 2.6))
            self.behind.append(P(f"M {n(hw - 2)} {n(sh - 44)} Q {n(hw - 26)} {n(sh - 38)} {n(hw - 30)} {n(sh - 22)} Q {n(hw - 6)} {n(sh - 24)} {n(hw + 24)} {n(sh - 28)} Q {n(hw + 20)} {n(sh - 40)} {n(hw - 2)} {n(sh - 44)} Z", "ochre", "ink", 1.2))
            for k in range(-1, 2):
                self.behind.append(f'<path d="M {n(hw - 2)} {n(sh - 44)} l {n(k * 8)} 18" fill="none" {S("ink", 0.9, 0.55)}/>')

    # ----------------------------------------------------------- props
    def props(self):
        ch = self.ch
        name = ch.get("prop")
        if not name or self.view == "back":
            return
        hx, hy = self.hand
        gy = self.floor - hy  # local ground y relative to hand
        s = draw_prop(name, ch, gy)
        if s:
            self.fg.append(f'<g transform="translate({n(hx)},{n(hy)})" data-prop="{name}">{s}</g>')

    # ----------------------------------------------------------- shade & compose
    def shade(self):
        cid = f"clip-{self.uid}"
        defs = f'<defs><clipPath id="{cid}">' + "".join(f'<path d="{d}"/>' for d in self.sil) + '</clipPath></defs>'
        sh = (f'<g clip-path="url(#{cid})" pointer-events="none">'
              f'<rect x="-3" y="{n(-self.H - 40)}" width="140" height="{n(self.H + 90)}" {F("ink", 0.10)}/>'
              f'<rect x="-140" y="{n(-self.H - 40)}" width="137" height="{n(self.H + 90)}" {F("paper", 0.20)}/>'
              f'<rect x="-140" y="{n(self.hp + 4)}" width="280" height="{n(-self.hp + 14)}" {F("ink", 0.08)}/>'
              f'</g>')
        return defs + sh

    def render(self):
        self.back_items()
        self.lower_body()
        if self.fem and self.ch.get("waist") == "high":
            self.highwaist_skirt()
        else:
            self.sleeve(-1)
            self.torso()
            self.sleeve(1)
        self.head()
        self.armor()
        self.outer()
        self.collar()
        self.belt()
        self.badge()
        self.props()
        body = "".join(self.base) + "".join(self.behind) + "".join(self.detail)
        return (f'<g data-figure="{self.ch.get("id", "")}" data-view="{self.view}">'
                f'{self.ground()}{self.shade()}{body.replace("", "")}</g>') if False else (
            f'<g data-figure="{self.ch.get("id", "")}" data-view="{self.view}">'
            f'{self.ground()}{"".join(self.behind)}{self.shade()}{"".join(self.base)}{"".join(self.detail)}{"".join(self.fg)}</g>')

    def highwaist_skirt(self):
        """齐胸襦裙：裙腰束于胸前，覆盖上身。"""
        ch = self.ch
        ww, wl, sh, hem = self.ww, self.wl, self.sh, self.hem
        top_y = sh + 30
        top_w = self.cw + 3
        hemw = ww + 22 + ch.get("flare", 0)
        hemw += {"jianse": 6, "mamian": 3}.get(ch.get("lower", "robe"), 0)
        d = self.skirt_path(top_w, top_y, hemw, hem)
        base_fill = ch.get("skirtColor", self.main)
        # sleeves & upper torso first
        self.sleeve(-1)
        self.torso()
        self.sleeve(1)
        self.base.append(P(d, base_fill, "ink", 1.3, self.main_op))
        self.sil.append(d)
        self.skirt = (top_w, top_y, hemw, hem)
        # 裙腰 (chest band)
        self.detail.append(P(f"M {-n(top_w + 1)} {n(top_y - 5)} Q 0 {n(top_y)} {n(top_w + 1)} {n(top_y - 5)} L {n(top_w + 1)} {n(top_y + 5)} Q 0 {n(top_y + 10)} {-n(top_w + 1)} {n(top_y + 5)} Z", self.accent, "ink", 0.9, 0.95))
        self.detail.append(E(0, top_y + 2, 2.2, 2.6, "cinnabar", "ink", 0.6))
        self.skirt_detail(ch.get("lower", "robe"), top_w, top_y, hemw, hem)
        # chest area above skirt: collar drawn at chest
        self.sh_saved = self.sh
        self.sh = top_y - 14
        self.collar()
        self.sh = self.sh_saved
        # sash ribbons over arm
        for s in (-1, 1):
            self.detail.append(f'<path d="M {n(s * (top_w - 2))} {n(top_y + 4)} Q {n(s * (self.hw + 16))} {n(wl + 10)} {n(s * (self.hw + 22))} {n(wl + 52)}" fill="none" {S(self.accent, 2.6, 0.9)}/>')


# ---------------------------------------------------------------- props
def draw_prop(name, ch, gy):
    g = PAL["gold"]
    ink = PAL["ink"]
    c = PAL["cinnabar"]
    paper = PAL["paper"]
    if name == "zhang":
        return (L(0, -26, 6 if not ch.get("cane") else 10, gy, "ink", 3.4, 0.95) +
                f'<path d="M -9 -28 Q 0 -37 9 -28 Q 4 -21 -9 -28 Z" {F("gold")} {S("ink", 1.1)}/>' +
                L(2, -10, 3, -8, "gold", 1.4, 0.8))
    if name == "gui":  # 玉圭
        return (P("M -4.5 -34 L 0 -41 L 4.5 -34 L 4.5 -2 L -4.5 -2 Z", "paper", "ink", 1.1) +
                f'<path d="M 0 -36 V -6" {S("gold", 1.0, 0.8)}/>' + L(-4.5, -6, 4.5, -6, "gold", 1.6, 0.9))
    if name == "hu":  # 笏
        return (f'<g transform="rotate(-6)">' + P("M -5 -40 Q 0 -44 5 -40 L 4 -2 Q 0 1 -4 -2 Z", "paper", "ink", 1.1) +
                f'<path d="M -3 -36 Q 0 -39 3 -36" fill="none" {S("gold", 1.4, 0.9)}/>' + L(-4, -2, 4, -2, "gold", 1.6, 0.9) + '</g>')
    if name == "juan":  # 书卷
        return (f'<g transform="rotate(-14)">' + R(-16, -6, 32, 11, "paper", "ink", 1.1, 2) +
                E(-16, -0.5, 3.2, 5.4, "gold", "ink", 0.8) + E(16, -0.5, 3.2, 5.4, "gold", "ink", 0.8) +
                L(-8, -6, -8, 5, "cinnabar", 1.6, 0.85) + '</g>')
    if name == "chujian":  # 竹简
        s = ['<g transform="rotate(-6)">']
        for i in range(7):
            x = -13 + i * 4
            s.append(R(x, -30 + abs(i - 3) * 0.5, 3.4, 34, "ochre", "ink", 0.7, 0.6))
        s.append(L(-15, -20, 14, -19, "ink", 1.2, 0.8))
        s.append(L(-15, -4, 14, -3, "ink", 1.2, 0.8))
        s.append('</g>')
        return "".join(s)
    if name == "du":  # 木牍
        return (R(-6, -30, 13, 32, "ochre", "ink", 1.1, 1) + L(-2, -24, 3, -24, "ink", 1.0, 0.7) +
                L(-2, -18, 3, -18, "ink", 1.0, 0.7) + L(-2, -12, 3, -12, "ink", 1.0, 0.7) + L(-3, -6, 4, -6, "cinnabar", 1.0, 0.8))
    if name == "bi":  # 毛笔
        return (f'<g transform="rotate(18)">' + L(0, 2, 0, -20, "gold", 3.0) + P("M -2.6 -20 Q 0 -34 2.6 -20 Q 0 -16 -2.6 -20 Z", "ink") + L(0, -1, 0, 3, "cinnabar", 2.4) + '</g>')
    if name == "jian":  # 剑
        return (P("M -3 -2 L -2.4 -46 L 0 -56 L 2.4 -46 L 3 -2 Z", "paper", "ink", 1.1) + L(0, -8, 0, -48, "ink", 0.8, 0.5) +
                R(-7, -4, 14, 3.4, "gold", "ink", 0.8, 1) + R(-2.2, 0, 4.4, 12, "ink", "ink", 0.8, 1) + E(0, 14, 2.6, 2.6, "gold", "ink", 0.6))
    if name == "dao":  # 刀
        return (P("M -1 0 C -8 -14 -8 -30 4 -48 L 6 -44 C -3 -30 -3 -16 3 0 Z", "paper", "ink", 1.1) +
                f'<path d="M -3 -2 Q -9 -16 -2 -32" fill="none" {S(g, 1.2, 0.9)}/>' +
                R(-5, -2, 10, 3.4, "gold", "ink", 0.8, 1) + R(-2, 1, 4, 10, "ink", "ink", 0.8, 1) +
                f'<path d="M 0 12 q -5 6 -3 14" fill="none" {S("cinnabar", 1.8, 0.9)}/>')
    if name == "ge":  # 戈
        return (L(0, gy, 0, -50, "ink", 3.0) + P("M -1 -42 L 18 -50 L 19 -43 L 2 -35 Z", "paper", "ink", 1.0) +
                P("M 0 -36 L 0 -22 L 5 -24 Z", "gold", "ink", 0.7) + f'<path d="M 0 -34 q -7 4 -5 12" fill="none" {S("cinnabar", 1.8, 0.9)}/>')
    if name == "mao":  # 矛/枪
        return (L(0, gy, 0, -56, "ink", 2.8, 0.95) +
                P("M 0 -56 L -3.6 -64 L 0 -82 L 3.6 -64 Z", "paper", "ink", 1.0) +
                f'<path d="M 0 -56 q -8 4 -6 14 M 0 -56 q 8 4 6 14" fill="none" {S("cinnabar", 1.8, 0.9)}/>' +
                E(0, -55, 2.0, 2.6, "gold", "ink", 0.6))
    if name == "qi":  # 旗
        return (L(0, gy, 0, -78, "ink", 2.8) + E(0, -79, 2.6, 2.6, "gold", "ink", 0.7) +
                P("M 1 -74 Q 14 -80 26 -74 Q 16 -68 26 -60 Q 14 -54 28 -48 Q 14 -44 1 -50 Z", "cinnabar", "ink", 1.1) +
                f'<path d="M 1 -58 Q 12 -64 22 -60" fill="none" {S("gold", 2.0, 0.95)}/>' +
                L(0, -50, 0, -46, "gold", 1.4, 0.9))
    if name == "gong":  # 弓
        return (f'<path d="M -8 -36 Q -30 -8 -8 24" fill="none" {S("ink", 3.0)}/>' +
                f'<path d="M -8 -36 Q -27 -8 -8 24" fill="none" {S("gold", 1.0, 0.9)}/>' +
                L(-8, -36, -8, 24, "ink", 1.0, 0.9) + L(-8, -14, 0, -6, "cinnabar", 2.4, 0.9) + L(-8, 2, 0, -6, "cinnabar", 1.2, 0.7))
    if name == "chu":  # 锄
        return (L(2, -10, 10, gy, "ink", 2.8) + P("M 2 -12 L -2 -34 L 6 -30 L 6 -10 Z", "ink", "ink", 0.8) +
                P("M -2 -34 L 14 -24 L 12 -16 L 4 -24 L -4 -28 Z", "ink", "ink", 0.9) + E(2, -11, 2.0, 2.0, "gold", "ink", 0.5))
    if name == "lei":  # 耒耜
        return (L(2, -8, 8, gy, "ink", 3.0) + P("M 2 -10 L 2 -34 L 8 -34 L 8 -10 Z", "ochre", "ink", 1.0) +
                P("M 2 -34 L -6 -26 L -2 -22 L 2 -27 Z M 8 -34 L 16 -26 L 12 -22 L 8 -27 Z", "ink", "ink", 0.8) +
                L(-1, -22, 0, -12, "ink", 2.2))
    if name == "fu":  # 斧
        return (L(0, 4, 2, -30, "ochre", 3.0) + P("M 0 -32 Q 14 -36 16 -24 Q 14 -12 0 -16 L 2 -24 Z", "paper", "ink", 1.0) +
                L(2, -30, 2, -16, "gold", 1.2, 0.8))
    if name == "chui":  # 锤
        return (L(0, 0, 0, -24, "ochre", 3.0) + R(-3, -34, 15, 11, "ink", "ink", 1.0, 2) + L(2, -28, 8, -28, "gold", 1.2, 0.8))
    if name == "gao":  # 篙
        return (L(-14, gy, 10, -46, "ochre", 2.8) + L(-11, gy - 4, 4, -28, "ink", 1.2, 0.5) + L(-4, gy * 0.45, 2, gy * 0.45 - 10, "ink", 1.0, 0.5) + E(10, -46, 2.0, 2.0, "gold", "ink", 0.5))
    if name == "tao":  # 陶罐 / 瓷瓶
        col = ch.get("propColor", "ochre")
        return (P("M -5 -14 Q -12 -6 -10 4 Q -8 10 0 10 Q 8 10 10 4 Q 12 -6 5 -14 Z", col, "ink", 1.1) +
                P("M -5 -14 L -4 -22 L 4 -22 L 5 -14 Z", col, "ink", 1.0) +
                f'<path d="M -10 -2 Q 0 3 10 -2 M -9 4 Q 0 8 9 4" fill="none" {S("gold", 1.2, 0.9)}/>' +
                f'<path d="M -5 -8 q 5 -2 10 0" fill="none" {S("cinnabar", 1.4, 0.85)}/>')
    if name == "lan":  # 篮
        return (f'<path d="M -16 2 Q -14 -12 0 -12 Q 14 -12 16 2 Z" fill="{PAL["ochre"]}" {S("ink", 1.2)}/>' +
                f'<path d="M -16 0 Q -15 12 0 12 Q 15 12 16 0" fill="none" {S("ink", 2.6)}/>' +
                f'<path d="M -14 -11 Q 0 -28 14 -11" fill="none" {S("ink", 2.2)}/>' +
                f'<path d="M -10 -2 H 10 M -9 4 H 9 M -6 -7 V 2 M 0 -8 V 2 M 6 -7 V 2" fill="none" {S("ink", 0.9, 0.55)}/>' +
                E(-7, -10, 3.4, 2.4, "teal", "ink", 0.7) + E(4, -12, 3.8, 2.8, "teal", "ink", 0.7) + E(9, -8, 2.6, 2.0, "gold", "ink", 0.6))
    if name == "dan":  # 担子（货担）
        return (L(-34, 0, 34, -4, "ochre", 3.0) + L(-32, 0, -32, 26, "ink", 1.6) + L(32, -4, 32, 24, "ink", 1.6) +
                P("M -46 24 Q -44 40 -32 40 Q -20 40 -18 24 Z", "ochre", "ink", 1.2) + P("M 18 22 Q 20 38 32 38 Q 44 38 46 22 Z", "ochre", "ink", 1.2) +
                f'<path d="M -42 30 Q -32 34 -22 30 M 22 28 Q 32 32 42 28" fill="none" {S("ink", 1.0, 0.6)}/>' +
                E(-32, 20, 5, 4, "teal", "ink", 0.7) + E(32, 18, 5, 4, "cinnabar", "ink", 0.7) + E(0, -3, 3, 3, "gold", "ink", 0.6))
    if name == "suanpan":  # 算盘
        s = [R(-14, -14, 28, 22, "ochre", "ink", 1.2, 1.5), L(-14, -9, 14, -9, "ink", 1.2, 0.9), L(-14, -1, 14, -1, "ink", 1.2, 0.9)]
        for k in range(5):
            x = -11 + k * 5.6
            s.append(L(x, -12, x, 6, "ink", 0.8, 0.7))
            s.append(E(x, -12 + ((k * 2) % 3) * 1.6, 1.9, 1.9, "cinnabar", "ink", 0.5))
            s.append(E(x, 1 + ((k + 1) % 2) * 2, 1.9, 1.9, "ink"))
        return "".join(s)
    if name == "luopan":  # 罗盘
        return (E(0, -4, 14, 14, "ochre", "ink", 1.3) + E(0, -4, 10.6, 10.6, "none", "ink", 0.9) + E(0, -4, 6.6, 6.6, "paper", "ink", 0.9) +
                L(-9, -4, 9, -4, "cinnabar", 1.6, 0.9) + L(0, -13, 0, 5, "ink", 1.2, 0.8) + E(0, -4, 1.8, 1.8, "gold", "ink", 0.5) +
                L(-13, 10, 13, 10, "ink", 2.2, 0.8))
    if name == "yuhan":  # 药箱
        return (L(-8, -8, -8, 2, "ink", 1.4) + R(-16, 0, 30, 16, "teal", "ink", 1.2, 2) + L(-16, 6, 14, 6, "ink", 1.0, 0.8) +
                E(-1, 6, 2.4, 2.4, "gold", "ink", 0.7) + f'<path d="M -10 -2 q 4 -8 8 0 M -2 -2 q 4 -8 8 0" fill="none" {S("paper", 1.6, 0.9)}/>')
    if name == "jiagui":  # 龟甲（占卜）
        return (P("M -13 0 Q -11 -16 0 -18 Q 11 -16 13 0 Q 11 14 0 16 Q -11 14 -13 0 Z", "ochre", "ink", 1.3) +
                f'<path d="M 0 -18 V 16 M -13 0 H 13 M -7 -10 L 7 10 M 7 -10 L -7 10" fill="none" {S("ink", 1.0, 0.7)}/>' +
                f'<path d="M -3 2 L 1 5 L -1 8 L 3 10" fill="none" {S("cinnabar", 1.4, 0.95)}/>' + E(2, -6, 1.4, 1.4, "cinnabar"))
    if name == "bei":  # 贝串
        s = [f'<path d="M 0 0 q -2 12 2 22" fill="none" {S("ink", 1.0, 0.8)}/>']
        for k in range(4):
            yy = 6 + k * 6.5
            s.append(E(-1 + (k % 2) * 2, yy, 3.0, 4.2, "paper", "ink", 0.8) + L(-1 + (k % 2) * 2, yy - 2, -1 + (k % 2) * 2, yy + 2, "ink", 0.7, 0.7))
        return "".join(s)
    if name == "quan":  # 钱串
        s = [L(0, 0, 0, 28, "cinnabar", 1.2, 0.9)]
        for k in range(3):
            yy = 6 + k * 8.4
            s.append(E(0, yy, 4.6, 4.6, "gold", "ink", 0.8) + R(-1.6, yy - 1.6, 3.2, 3.2, "paper", "ink", 0.6))
        return "".join(s)
    if name == "bo":  # 钵
        return (P("M -12 0 Q -11 12 0 12 Q 11 12 12 0 Z", "paper", "ink", 1.2) + f'<path d="M -12 0 H 12" {S("gold", 2.0, 0.9)}/>' + E(0, -1, 9, 2.2, "ochre", "ink", 0.7))
    if name == "xi":  # 锡杖
        return (L(0, gy, 0, -60, "gold", 2.8) + E(0, -68, 8.5, 8.5, "none", "gold", 2.6) +
                E(-7, -60, 3.6, 3.6, "none", "gold", 1.8) + E(7, -60, 3.6, 3.6, "none", "gold", 1.8) +
                E(-4, -76, 3.2, 3.2, "none", "gold", 1.6) + E(4, -76, 3.2, 3.2, "none", "gold", 1.6) + E(0, -68, 3.2, 3.2, "cinnabar", "ink", 0.6))
    if name == "nang":  # 货囊
        return (f'<path d="M -3 0 Q 0 4 0 8" fill="none" {S("ink", 1.4)}/>' +
                P("M 0 8 Q -13 12 -12 24 Q -8 34 0 34 Q 8 34 12 24 Q 13 12 0 8 Z", "teal", "ink", 1.2) +
                f'<path d="M -8 15 Q 0 20 8 15" fill="none" {S("gold", 2.0, 0.95)}/>' + E(0, 25, 3, 3, "gold", "ink", 0.6))
    if name == "deng":  # 灯笼
        return (L(0, gy, 0, -32, "ochre", 2.4) + f'<path d="M 0 -32 q 10 -4 14 4" fill="none" {S("ink", 1.6)}/>' +
                L(14, -28, 14, -22, "ink", 1.2) + E(14, -10, 10, 12, "cinnabar", "gold", 1.6) +
                L(14, -22, 14, -20, "gold", 3.0) + L(14, 2, 14, 4, "gold", 3.0) +
                f'<path d="M 14 -19 V -1 M 9 -17 Q 14 -10 9 -3 M 19 -17 Q 14 -10 19 -3" fill="none" {S("gold", 0.9, 0.8)}/>' +
                L(14, 4, 14, 14, "cinnabar", 1.6, 0.9))
    if name == "di":  # 笛
        return (f'<g transform="rotate(-8)">' + R(-26, -3.5, 46, 5.4, "ochre", "ink", 1.0, 2) +
                E(-26, -0.8, 1.6, 2.8, "ink") + L(-12, -2, -12, 1, "ink", 1.0) + L(-2, -2, -2, 1, "ink", 1.0) + L(8, -2, 8, 1, "ink", 1.0) +
                L(14, 1, 20, 10, "cinnabar", 1.4, 0.9) + '</g>')
    if name == "pipa":  # 琵琶
        return (f'<g transform="rotate(-24)">' + P("M -8 14 Q -18 6 -14 -4 Q -10 -12 -4 -8 Q -4 -2 0 -2 Q 4 -2 4 -8 Q 10 -12 14 -4 Q 18 6 8 14 Q 0 20 -8 14 Z", "ochre", "ink", 1.2) +
                R(-3, -34, 6, 32, "ochre", "ink", 1.0) + R(-5, -40, 10, 7, "cinnabar", "ink", 0.9, 1) +
                f'<path d="M -2 -26 V 10 M 0 -26 V 12 M 2 -26 V 10" fill="none" {S("paper", 0.8, 0.85)}/>' +
                L(-9, -2, 9, -2, "gold", 1.2, 0.8) + '</g>')
    if name == "xiaogu":  # 说书小鼓
        return (L(0, gy, 0, -14, "ink", 2.6) + L(-18, -30, 0, -14, "ink", 2.6) + E(0, -36, 13, 5.5, "cinnabar", "ink", 1.2) +
                P("M -13 -36 V -24 Q 0 -16 13 -24 V -36 Q 0 -30 -13 -36 Z", "cinnabar", "ink", 1.2) + E(0, -24, 13, 5.2, "paper", "ink", 1.0) +
                E(0, -36, 13, 5.5, "none", "gold", 1.6) + L(6, -18, 17, -32, "ochre", 2.0))
    if name == "pan":  # 托盘
        return (E(0, 2, 19, 5.5, "ochre", "ink", 1.2) + E(0, 0, 15, 4.0, "paper", "ink", 0.7) +
                P("M -5 -10 Q -5 -2 0 -2 Q 5 -2 5 -10 Z", "paper", "ink", 1.0) + E(0, -10, 5, 1.6, "gold", "ink", 0.6) +
                f'<path d="M 0 -16 q 3 -3 0 -6 M 2 -16 q 3 -3 0 -6" fill="none" {S("ink", 0.9, 0.55)}/>')
    if name == "tuan":  # 团扇
        return (L(0, 4, 0, 30, "ochre", 2.6) + E(0, -12, 17, 17, "paper", "ink", 1.2) + E(0, -12, 14, 14, "none", "gold", 1.4, 1.0, 0.9) +
                motif("cloud", 0, -13, 4.6, "cinnabar", 0.8, 1.2) + L(0, 3, 0, 6, "cinnabar", 2.0, 0.9) + L(0, 6, -5, 16, "cinnabar", 1.4, 0.85) + L(0, 6, 5, 16, "cinnabar", 1.4, 0.85))
    if name == "yu":  # 羽扇
        return (L(0, 6, 0, -12, "ochre", 2.4) + f'<path d="M 0 -10 Q -18 -28 -8 -46 Q 0 -34 8 -46 Q 18 -28 0 -10 Z" {F("paper", 0.95)} {S("ink", 1.0)}/>' +
                f'<path d="M -6 -26 L 4 -34 M -3 -18 L 3 -24 M 5 -30 L -2 -40" fill="none" {S("teal", 1.0, 0.85)}/>' + E(0, -12, 2.2, 2.2, "gold", "ink", 0.6))
    if name == "zhe":  # 折扇
        return (f'<g transform="rotate(-18)">' + f'<path d="M 0 8 L -20 -18 Q 0 -26 16 -22 Z" {F("paper")} {S("ink", 1.1)}/>' +
                f'<path d="M 0 8 L -10 -20 M 0 8 L -2 -22 M 0 8 L 6 -23" fill="none" {S("gold", 1.0, 0.9)}/>' +
                motif("cloud", -2, -14, 3.0, "cinnabar", 0.85, 1.0) + E(0, 9, 2.2, 2.2, "gold", "ink", 0.6) + '</g>')
    if name == "fuchen":  # 麈尾
        return (L(0, 6, 0, 26, "ochre", 2.6) + L(0, 6, -2, -8, "gold", 2.6) +
                P("M -2 -8 Q -18 -14 -14 -34 Q -6 -44 -2 -34 Q 2 -44 10 -36 Q 18 -18 2 -8 Z", "paper", "ink", 1.1) +
                f'<path d="M -8 -16 Q -10 -26 -6 -34 M 0 -14 V -34 M 7 -16 Q 10 -26 6 -34" fill="none" {S("ink", 1.0, 0.7)}/>' +
                E(-2, -7, 2.4, 2.0, "cinnabar", "ink", 0.6))
    if name == "suo":  # 梭
        return (f'<g transform="rotate(-30)">' + P("M -20 0 Q -8 -7 6 -4 Q 16 -2 22 0 Q 16 2 6 4 Q -8 7 -20 0 Z", "ochre", "ink", 1.2) +
                f'<path d="M -8 0 Q 4 0 16 0" fill="none" {S("paper", 2.6, 0.95)}/>' + f'<path d="M 22 0 Q 34 -4 30 -14" fill="none" {S("teal", 1.2, 0.9)}/>' + '</g>')
    if name == "yue":  # 钺
        return (L(0, gy, 0, -46, "ink", 3.0) + P("M 0 -46 Q 20 -50 24 -36 Q 20 -22 0 -26 L 3 -36 Z", "gold", "ink", 1.2) + E(0, -36, 2.2, 2.2, "cinnabar", "ink", 0.6))
    if name == "shui":  # 水火棍
        return (P("M -2.4 -40 L 2.4 -40 L 2.4 gy L -2.4 gy Z", "ink", "ink", 0.8) + R(-2.4, -40, 4.8, 22, "cinnabar", "ink", 0.8) + E(0, -40, 2.6, 2.6, "gold", "ink", 0.6))
    if name == "pa":  # 盐耙
        return (L(2, gy, 4, -34, "ochre", 2.8) + L(-10, -34, 18, -34, "ink", 2.6) + L(-10, -34, -10, -24, "ink", 1.6) + L(-3, -34, -3, -24, "ink", 1.6) + L(4, -34, 4, -24, "ink", 1.6) + L(11, -34, 11, -24, "ink", 1.6) + L(18, -34, 18, -24, "ink", 1.6))
    if name == "shu":  # 禾束
        s = [f'<g transform="rotate(12)">']
        for k in range(-2, 3):
            s.append(L(k * 2, 8, k * 5.2, -34, "ochre", 2.4))
            s.append(P(f"M {k * 5.2} -34 q -4 -5 -3 -10 q 3 5 3 10 Z", "gold", "ink", 0.6))
            s.append(P(f"M {k * 5.2} -30 q 4 -4 6 -9 q -5 3 -6 9 Z", "gold", "ink", 0.6))
        s.append(R(-8, 2, 16, 4, "cinnabar", "ink", 0.8, 1))
        s.append('</g>')
        return "".join(s)
    if name == "jiu":  # 酒葫芦
        return (L(0, 4, 0, 12, "cinnabar", 1.6) + E(0, 24, 6.5, 7.5, "ochre", "ink", 1.2) + E(0, 12, 4.6, 5.2, "ochre", "ink", 1.2) + L(0, 6, 0, 2, "ink", 2.0) + E(0, 1, 2.2, 2.2, "cinnabar", "ink", 0.6) + E(0, 24, 3.0, 3.0, "paper", "ink", 0.6))
    if name == "bianzi":  # 马鞭
        return (L(0, 2, 0, 8, "ochre", 3.0) + f'<path d="M 0 2 Q 10 -18 2 -36 Q -2 -42 4 -46" fill="none" {S("ink", 1.8, 0.95)}/>' + E(0, -2, 2.2, 2.2, "gold", "ink", 0.6) + f'<path d="M 0 8 q -4 8 -1 14" fill="none" {S("cinnabar", 1.4, 0.9)}/>')
    if name == "ling":  # 法铃
        return (L(0, 6, 0, -14, "ochre", 2.4) + P("M -8 -14 Q -8 -30 0 -32 Q 8 -30 8 -14 Z", "gold", "ink", 1.2) + E(0, -32, 2.6, 2.6, "cinnabar", "ink", 0.6) + E(0, -11, 2.2, 2.6, "ink") + L(0, -10, 0, -2, "cinnabar", 1.2, 0.9))
    if name == "zhongchui":  # 钟槌
        return (L(0, 2, 0, -22, "ochre", 2.8) + E(0, -28, 6, 7, "ink", "ink", 1.0) + f'<path d="M -4 -30 Q 0 -34 4 -30" fill="none" {S("gold", 1.4, 0.9)}/>')
    if name == "shu_brush":  # 画工漆刷
        return (L(0, 4, 0, -22, "ochre", 2.8) + P("M -3 -22 L 3 -22 L 4 -30 Q 0 -38 -4 -30 Z", "ink", "ink", 0.8) + E(0, -34, 2.2, 2.2, "cinnabar"))
    if name == "gudrum":
        return ""
    return ""


# ---------------------------------------------------------------- portraits
def portrait_svg(ch, uid, px=125, py=112, r=88, scale=1.72, frame=True):
    """Bust portrait: zoomed front figure clipped in a round ink-and-gold medallion."""
    fig = Fig(ch, "front", uid).render()
    ty = py - scale * (Fig(ch, "front", uid + "x").hc)
    cid = f"pclip-{uid}"
    ring = ""
    if frame:
        ring = (f'<circle cx="{px}" cy="{py}" r="{r}" fill="{PAL["ochre"]}" fill-opacity="0.42"/>'
                f'<circle cx="{px}" cy="{py}" r="{r}" fill="none" stroke="{PAL["gold"]}" stroke-width="3"/>'
                f'<circle cx="{px}" cy="{py}" r="{r - 5}" fill="none" stroke="{PAL["ink"]}" stroke-width="0.9" stroke-opacity="0.55"/>'
                f'<path d="M {px - r + 14} {py - r + 22} q 14 -16 34 -20 M {px + r - 14} {py - r + 22} q -14 -16 -34 -20" fill="none" stroke="{PAL["teal"]}" stroke-width="1.6" stroke-opacity="0.5"/>')
    return (f'<g data-portrait="{ch.get("id", "")}">'
            f'<defs><clipPath id="{cid}"><circle cx="{px}" cy="{py}" r="{r - 2}"/></clipPath></defs>'
            f'{ring}<g clip-path="url(#{cid})"><ellipse cx="{px}" cy="{py + r * 0.72}" rx="{r * 0.9}" ry="{r * 0.24}" fill="{PAL["ink"]}" fill-opacity="0.10"/>'
            f'<g transform="translate({px},{py - scale * Fig(ch, "front", uid + "x").hc:.1f}) scale({scale})">{fig}</g></g>'
            f'<circle cx="{px}" cy="{py}" r="{r}" fill="none" stroke="{PAL["gold"]}" stroke-width="3"/></g>')


def sprite_width(ch):
    f = Fig(ch, "front", "m")
    return int(f.hw + 46), int(-f.H - 46)


if __name__ == "__main__":
    demo = {
        "id": "demo", "gender": "m", "build": "normal", "collar": "cross", "sleeve": "wide",
        "length": "long", "lower": "robe", "pattern": "yunlei", "hair": "topknot", "headwear": "juan",
        "beard": "three", "prop": "hu", "main": "teal", "sub": "ink", "accent": "gold", "belt": "sash",
    }
    a = Fig(demo, "front", "d1").render()
    demo2 = dict(demo, id="demo2", gender="f", collar="round", sleeve="huge", waist="high", lower="jianse",
                 hair="high", headwear="weimao", prop="tuan", main="cinnabar", sub="teal", accent="gold", makeup=True, huadian=True)
    b = Fig(demo2, "front", "d2").render()
    html = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-160 -320 640 380" width="1000" height="600">'
            f'<rect x="-160" y="-320" width="640" height="380" fill="{PAL["paper"]}"/>'
            f'<g transform="translate(0,0)">{a}</g><g transform="translate(250,0)">{b}</g></svg>')
    out = ROOT / ".workbuddy" / "char_demo.svg"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print("written", out, len(html))
