#!/usr/bin/env python3
"""将 Natural Earth 1:50m 公开领域矢量数据裁剪、简化，产出真实经纬度底图数据 real_geo.json。

用途：generate_world_maps.py 读取本文件，以真实海岸线／河湖／地形区（山脉、高原、平原、
沙漠、盆地、苔原、低地）为底，叠绘历史时期要素（城邑、关隘、故道、运河、迁徙路线）。
仅保留自然地理要素，不含任何行政边界或国界数据。

用法：
  python tools/build_base_geo.py --raw <Natural Earth geojson 目录> [--out assets/maps/real_geo.json]
原始数据来源：https://www.naturalearthdata.com/ （1:50m Physical Vectors，Public Domain）
"""
import argparse
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DEFAULT = ROOT / "assets" / "maps" / "real_geo.json"

# 底图显示范围（含域外缓冲，供满幅铺展与圆锥投影四角铺底）
BOX = (-12.0, -16.0, 205.0, 84.0)  # lon0, lat0, lon1, lat1（覆盖兰勃特画布四角）
DOMAIN = (45.0, 0.0, 150.0, 74.0)  # 主图经度 45°E—150°E、纬度 0°—74°N

LAND_TOL = 0.035
LAND_MIN_AREA = 0.02
LAKE_TOL = 0.02
LAKE_MIN_AREA = 0.10
RIVER_TOL = 0.025
PHYSIO_TOL = 0.06
PHYSIO_MIN_AREA = 0.22

# 中国本部（历史地理底图已自绘黄河／长江／淮水／珠江等故道）不重复导入的现代河名
SKIP_RIVERS = {
    "Huang", "Chang Jiang", "Yangtze", "Jinsha", "Tongtian", "Tuotuo", "Dadu",
    "Gan", "Han", "Xi", "Xun", "Yuan", "Hongshui", "Nanpan", "Min", "Quan",
    "Maquan", "Shiquan", "Za", "Jinsha", "Dihang", "Mekong", "Lancang",
    "Songhua", "Liao", "Xiliao", "Xar Moron", "Hailar", "Argun’", "Heilong Jiang",
    "Amur", "Ussuri", "Sungari", "Tarim", "Yarkant", "Konqi", "Hotan",
}
# 上述清单中需保留的跨境大河：黑龙江、乌苏里江、湄公河（澜沧江）、松花江、辽河等另列
KEEP_RIVERS = {
    "Amur", "Heilong Jiang", "Argun’", "Songhua", "Liao", "Xiliao", "Xar Moron",
    "Hailar", "Mekong", "Lancang", "Tarim", "Yarkant", "Konqi",
}

RIVER_ZH = {
    "Ob": "鄂毕河", "Irtysh": "额尔齐斯河", "Ertis": "额尔齐斯河", "Ertix": "额尔齐斯河",
    "Tobol": "托博尔河", "Ishim": "伊希姆河", "Yenisey": "叶尼塞河", "Verkhniy Yenisey": "上叶尼塞河",
    "Malyy Yenisey": "小叶尼塞河", "Kyzyl-Khem": "克孜勒赫姆河", "Angara": "安加拉河",
    "Lower Tunguska": "下通古斯卡河", "Podkamennaya Tunguska": "石泉通古斯卡河", "Selenge (Selenga)": "色楞格河",
    "Ideriyn": "伊德尔河", "Lena": "勒拿河", "Aldan": "阿尔丹河", "Vilyuy": "维柳伊河",
    "Olenëk": "奥列尼奥克河", "Kolyma": "科雷马河", "Indigirka": "因迪吉尔卡河",
    "Khatanga": "哈坦加河", "Kheta": "赫塔河", "Taz": "塔兹河", "Amur": "黑龙江（阿穆尔河）",
    "Heilong Jiang": "黑龙江", "Argun’": "额尔古纳河", "Songhua": "松花江", "Liao": "辽河",
    "Xiliao": "西辽河", "Xar Moron": "西拉木伦河", "Hailar": "海拉尔河",
    "Syr Darya": "锡尔河", "Naryn": "纳伦河", "Amu  Darya": "阿姆河", "Amu Darya": "阿姆河",
    "Panj": "喷赤河", "Pamir": "帕米尔河", "Helmand": "赫尔曼德河", "Ural": "乌拉尔河",
    "Volga": "伏尔加河", "Kama": "卡马河", "Vychegda": "维切格达河", "Pechora": "伯朝拉河",
    "Severnaya Dvina": "北德维纳河", "Sukhona": "苏霍纳河", "Indus": "印度河", "Sutlej": "萨特莱杰河",
    "Chenab": "奇纳布河", "Ganges": "恒河", "Yamuna": "亚穆纳河", "Brahmaputra": "布拉马普特拉河",
    "Dihang": "底杭河", "Yarlung": "雅鲁藏布江", "Salween": "萨尔温江", "Nu": "怒江",
    "Ayeyarwady": "伊洛瓦底江", "Irrawaddy Delta": "伊洛瓦底江三角洲", "Mekong": "湄公河",
    "Lancang": "澜沧江", "Hong": "红河", "Tarim": "塔里木河", "Yarkant": "叶尔羌河",
    "Konqi": "孔雀河", "Krishna": "克里希纳河", "Godävari": "戈达瓦里河", "Narmada": "讷尔默达河",
    "Tigris": "底格里斯河", "Euphrates": "幼发拉底河", "Shatt al Arab": "阿拉伯河",
    "Hongshui": "红水河", "Nanpan": "南盘江", "Songhua": "松花江",
}

# 河东／河西等小范围重复项会与历史故道叠压，按名称跳过的现代干流（历史底图已有）
SKIP_DUPLICATE_IN_CHINA = {"Huang", "Chang Jiang", "Yangtze", "Jinsha", "Tongtian", "Tuotuo", "Gan", "Han", "Xi", "Xun", "Yuan", "Hongshui", "Nanpan", "Min", "Quan", "Dadu", "Maquan", "Shiquan", "Za"}

PHYSIO_KIND_ZH = {
    "Range/mtn": "山脉", "Plateau": "高原", "Plain": "平原", "Desert": "沙漠",
    "Basin": "盆地", "Tundra": "苔原", "Lowland": "低地", "Valley": "河谷",
}


def clip_ring(ring, box):
    """Sutherland–Hodgman 矩形裁剪（经度、纬度平面）。"""
    xmin, ymin, xmax, ymax = box
    pts = [(float(p[0]), float(p[1])) for p in ring]
    if pts and pts[0] == pts[-1]:
        pts = pts[:-1]
    for edge in range(4):
        if not pts:
            return []
        out = []
        px, py = pts[-1]
        pin = inside(px, py, edge, box)
        for qx, qy in pts:
            qin = inside(qx, qy, edge, box)
            if qin:
                if not pin:
                    out.append(intersect(px, py, qx, qy, edge, box))
                out.append((qx, qy))
            elif pin:
                out.append(intersect(px, py, qx, qy, edge, box))
            px, py, pin = qx, qy, qin
        pts = out
    return pts


def inside(x, y, edge, box):
    xmin, ymin, xmax, ymax = box
    if edge == 0:
        return x >= xmin
    if edge == 1:
        return x <= xmax
    if edge == 2:
        return y >= ymin
    return y <= ymax


def intersect(x1, y1, x2, y2, edge, box):
    xmin, ymin, xmax, ymax = box
    dx, dy = x2 - x1, y2 - y1
    if edge in (0, 1):
        x = xmin if edge == 0 else xmax
        if abs(dx) < 1e-12:
            return (x, y1)
        t = (x - x1) / dx
        return (x, y1 + dy * t)
    y = ymin if edge == 2 else ymax
    if abs(dy) < 1e-12:
        return (x1, y)
    t = (y - y1) / dy
    return (x1 + dx * t, y)


def ring_area(ring):
    s = 0.0
    n = len(ring)
    for i in range(n):
        x1, y1 = ring[i]
        x2, y2 = ring[(i + 1) % n]
        s += x1 * y2 - x2 * y1
    return abs(s) / 2.0


def point_seg_dist(p, a, b):
    px, py = p
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return math.hypot(px - ax, py - ay)
    t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    return math.hypot(px - (ax + dx * t), py - (ay + dy * t))


def dp_open(pts, tol):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        best, idx = -1.0, -1
        a, b = pts[i], pts[j]
        for k in range(i + 1, j):
            d = point_seg_dist(pts[k], a, b)
            if d > best:
                best, idx = d, k
        if best > tol:
            keep[idx] = True
            stack.append((i, idx))
            stack.append((idx, j))
    return [p for p, k in zip(pts, keep) if k]


def simplify_ring(ring, tol):
    if len(ring) < 4:
        return ring
    # 以距首点最远的点为断点，分两段保持闭合
    far, fi = -1.0, 0
    x0, y0 = ring[0]
    for i, (x, y) in enumerate(ring[1:], 1):
        d = (x - x0) ** 2 + (y - y0) ** 2
        if d > far:
            far, fi = d, i
    a = dp_open(ring[: fi + 1], tol)
    b = dp_open(ring[fi:] + [ring[0]], tol)
    out = a[:-1] + b[:-1]
    return out if len(out) >= 3 else ring


def simplify_line(pts, tol):
    return dp_open(pts, tol)


def line_len(pts):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))


def rnd_ring(ring):
    return [[round(x, 3), round(y, 3)] for x, y in ring]


def clip_line(pts, box):
    """对折线逐段矩形裁剪，返回若干连续段。"""
    xmin, ymin, xmax, ymax = box
    out, cur = [], []

    def clip_seg(x1, y1, x2, y2):
        # Liang–Barsky
        dx, dy = x2 - x1, y2 - y1
        t0, t1 = 0.0, 1.0
        for p, q in ((-dx, x1 - xmin), (dx, xmax - x1), (-dy, y1 - ymin), (dy, ymax - y1)):
            if abs(p) < 1e-12:
                if q < 0:
                    return None
            else:
                r = q / p
                if p < 0:
                    if r > t1:
                        return None
                    if r > t0:
                        t0 = r
                else:
                    if r < t0:
                        return None
                    if r < t1:
                        t1 = r
        return (x1 + dx * t0, y1 + dy * t0), (x1 + dx * t1, y1 + dy * t1)

    for a, b in zip(pts, pts[1:]):
        seg = clip_seg(a[0], a[1], b[0], b[1])
        if seg is None:
            if len(cur) >= 2:
                out.append(cur)
            cur = []
            continue
        p, q = seg
        if not cur:
            cur = [p, q]
        else:
            if abs(cur[-1][0] - p[0]) > 1e-9 or abs(cur[-1][1] - p[1]) > 1e-9:
                if len(cur) >= 2:
                    out.append(cur)
                cur = [p, q]
            else:
                cur.append(q)
    if len(cur) >= 2:
        out.append(cur)
    return out


def in_box_bbox(bb, box):
    return not (bb[2] < box[0] or bb[0] > box[2] or bb[3] < box[1] or bb[1] > box[3])


def geom_bbox(g):
    xs, ys = [], []

    def walk(c):
        if not c:
            return
        if isinstance(c[0], (int, float)):
            xs.append(c[0]); ys.append(c[1])
        else:
            for it in c:
                walk(it)
    walk(g["coordinates"])
    if not xs:
        return None
    return (min(xs), min(ys), max(xs), max(ys))


def polygons_of(g):
    if g["type"] == "Polygon":
        return [g["coordinates"]]
    if g["type"] == "MultiPolygon":
        return g["coordinates"]
    return []


def lines_of(g):
    if g["type"] == "LineString":
        return [g["coordinates"]]
    if g["type"] == "MultiLineString":
        return g["coordinates"]
    return []


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))["features"]


def build(raw_dir):
    raw = Path(raw_dir)
    out = {
        "version": 1,
        "title": "欧亚东部真实地理底图数据（Natural Earth 1:50m 简化）",
        "source": {
            "dataset": "Natural Earth 1:50m Physical Vectors (land, lakes, rivers, geography regions)",
            "url": "https://www.naturalearthdata.com/",
            "license": "Public Domain (Natural Earth)",
            "note": "海岸线、河湖与山脉高原平原沙漠盆地图斑均裁剪并简化自 Natural Earth 公开领域数据，按真实经纬度存储；不含任何行政边界、国界或争议界线。",
        },
        "extent": {"lon": [BOX[0], BOX[2]], "lat": [BOX[1], BOX[3]], "domainLon": [DOMAIN[0], DOMAIN[2]], "domainLat": [DOMAIN[1], DOMAIN[3]]},
        "land": [],
        "lakes": [],
        "rivers": [],
        "physio": [],
    }

    # 1) 陆地多边形（含湖泊空洞，如里海）
    land_pts = 0
    for ft in load(raw / "ne_50m_land.geojson"):
        g = ft["geometry"]
        bb = geom_bbox(g)
        if not bb or not in_box_bbox(bb, BOX):
            continue
        for poly in polygons_of(g):
            rings = []
            for ri, ring in enumerate(poly):
                clipped = clip_ring(ring, BOX)
                if len(clipped) < 3:
                    continue
                simp = simplify_ring(clipped, LAND_TOL)
                if ring_area(simp) < (LAND_MIN_AREA if ri == 0 else 0.005):
                    continue
                rings.append(rnd_ring(simp))
            if rings:
                out["land"].append({"rings": rings})
                land_pts += sum(len(r) for r in rings)

    # 2) 湖泊
    lake_zh = {
        "Lake Baikal": "贝加尔湖", "Lake Balkhash": "巴尔喀什湖", "Lake Zaysan": "斋桑泊",
        "South Aral Sea": "咸海（南）", "North Aral Sea": "咸海（北）", "Issyk-Kul": "伊塞克湖",
        "Lake Urmia": "乌尔米耶湖", "Hulun Nuur": "呼伦湖", "Uvs Nuur": "乌布苏湖",
        "Uvs Nuur": "乌布苏湖", "Qinghai Hu": "青海湖", "Poyang Hu": "鄱阳湖", "Tai Hu": "太湖",
        "Hongze Hu": "洪泽湖", "Lake Khanka": "兴凯湖", "Tonlé Sap": "洞里萨湖",
        "Khövsgöl Nuur": "库苏古尔湖", "L. Chany": "恰内湖", "Alaköl": "阿拉湖",
        "Sarygamysh Köli": "萨雷卡梅什湖", "Tengiz Köli": "滕吉兹湖", "Lake Sevan": "塞凡湖",
        "Nam Co": "纳木错", "Siling Co": "色林错", "Yamzho Yumco": "羊卓雍错", "Har Us Nuur": "哈尔乌苏湖",
        "Khyargas Nuur": "吉尔吉斯湖", "Ozero Taymyr": "泰梅尔湖", "Ozero Chany": "恰内湖",
    }
    lake_zh_exact = {
        "Lake Baikal": "贝加尔湖", "Lake Balkhash": "巴尔喀什湖", "Lake Zaysan": "斋桑泊",
        "South Aral Sea": "咸海", "North Aral Sea": "咸海", "Issyk-Kul": "伊塞克湖",
        "Lake Urmia": "乌尔米耶湖", "Hulun Nuur": "呼伦湖", "Uvs Nuur": "乌布苏湖",
        "Qinghai Hu": "青海湖", "Poyang Hu": "鄱阳湖", "Tai Hu": "太湖", "Hongze Hu": "洪泽湖",
        "Lake Khanka": "兴凯湖", "Tonlé Sap": "洞里萨湖", "Khövsgöl Nuur": "库苏古尔湖",
        "L. Chany": "恰内湖", "Alaköl": "阿拉湖", "Lake Sevan": "塞凡湖", "Nam Co": "纳木错",
        "Siling Co": "色林错", "Yamzho Yumco": "羊卓雍错", "Har Us Nuur": "哈尔乌苏湖",
        "Khyargas Nuur": "吉尔吉斯湖", "Lake Taymyr": "泰梅尔湖", "Ozero Taymyr": "泰梅尔湖",
        "Ozero Chany": "恰内湖", "Ozero Khantayskoye": "汉泰湖", "Ozero Lama": "拉马湖",
        "Ozero Keta": "克塔湖", "Ozero Pyasino": "皮亚西诺湖", "Danau Toba": "多巴湖",
        "Lake Titicaca": "的的喀喀湖", "Van Gölü": "凡湖", "Lake Van": "凡湖",
        "Sarygamysh Köli": "萨雷卡梅什湖", "Tengiz Köli": "滕吉兹湖", "Alakol": "阿拉湖",
    }
    skip_lake_cn = {"Poyang Hu", "Tai Hu", "Hongze Hu"}  # 历史底图已有对应湖体
    lake_count = 0
    for ft in load(raw / "ne_50m_lakes.geojson"):
        p = ft["properties"]
        name = p.get("name") or ""
        if not name or name in skip_lake_cn:
            continue
        g = ft["geometry"]
        bb = geom_bbox(g)
        if not bb or not in_box_bbox(bb, BOX):
            continue
        for poly in polygons_of(g):
            rings = []
            for ri, ring in enumerate(poly):
                clipped = clip_ring(ring, BOX)
                if len(clipped) < 3:
                    continue
                simp = simplify_ring(clipped, LAKE_TOL)
                if ring_area(simp) < (LAKE_MIN_AREA if ri == 0 else 0.01):
                    continue
                rings.append(rnd_ring(simp))
            if not rings:
                continue
            xs = [pt[0] for r in rings for pt in r]
            ys = [pt[1] for r in rings for pt in r]
            out["lakes"].append({
                "name": name, "name_zh": lake_zh_exact.get(name, ""), "kind": p.get("featurecla", "Lake"),
                "rank": p.get("scalerank", 6), "center": [round(sum(xs) / len(xs), 2), round(sum(ys) / len(ys), 2)],
                "rings": rings,
            })
            lake_count += 1

    # 3) 河流
    rivers = {}
    for ft in load(raw / "ne_50m_rivers_lake_centerlines.geojson"):
        p = ft["properties"]
        name = p.get("name") or ""
        if not name or p.get("featurecla") == "Lake Centerline":
            continue
        if name in SKIP_DUPLICATE_IN_CHINA and name not in KEEP_RIVERS:
            continue
        g = ft["geometry"]
        bb = geom_bbox(g)
        if not bb or not in_box_bbox(bb, BOX):
            continue
        rank = p.get("scalerank", 6)
        if rank > 4 and name not in RIVER_ZH:
            continue
        for line in lines_of(g):
            for piece in clip_line(line, BOX):
                simp = simplify_line(piece, RIVER_TOL)
                if line_len(simp) < (0.25 if rank <= 2 else 0.45):
                    continue
                rivers.setdefault(name, {"name": name, "name_zh": RIVER_ZH.get(name, ""), "rank": rank, "paths": []})["paths"].append(rnd_ring(simp))
    out["rivers"] = sorted(rivers.values(), key=lambda r: (r["rank"], r["name"]))

    # 4) 地形区（山脉、高原、平原、沙漠、盆地、苔原、低地、河谷）
    want = set(PHYSIO_KIND_ZH)
    physio = []
    physio_pts = 0
    for ft in load(raw / "ne_50m_geography_regions_polys.geojson"):
        p = ft["properties"]
        kind = p.get("FEATURECLA")
        if kind not in want:
            continue
        g = ft["geometry"]
        bb = geom_bbox(g)
        if not bb or not in_box_bbox(bb, BOX):
            continue
        name = p.get("NAME") or ""
        zh = (p.get("NAME_ZH") or "")
        for a, b in (("薩", "萨"), ("爾", "尔"), ("脈", "脉"), ("納", "纳"), ("亞", "亚"), ("東", "东"), ("歐", "欧"), ("裡", "里"), ("盧", "卢"), ("擔", "担"), ("庫", "库"), ("魯", "鲁"), ("開", "开"), ("興", "兴"), ("們", "们"), ("於", "于"), ("與", "与"), ("羅", "罗"), ("斯", "斯")):
            zh = zh.replace(a, b)
        zh = zh.replace("札格羅斯", "扎格罗斯").replace("興都庫什", "兴都库什").replace("博爾謝澤梅爾斯卡亞", "博尔谢泽梅尔斯卡亚").replace("貝帕克達拉", "贝帕克达拉").replace("阿巴坎斯基拉", "阿巴坎斯基").replace("揚斯克", "扬斯克")
        rings_all = []
        for poly in polygons_of(g):
            rings = []
            for ri, ring in enumerate(poly):
                clipped = clip_ring(ring, BOX)
                if len(clipped) < 3:
                    continue
                simp = simplify_ring(clipped, PHYSIO_TOL)
                if ring_area(simp) < (PHYSIO_MIN_AREA if ri == 0 else 0.05):
                    continue
                rings.append(rnd_ring(simp))
            if rings:
                rings_all.append(rings)
        if not rings_all:
            continue
        for rings in rings_all:
            xs = [pt[0] for r in rings for pt in r]
            ys = [pt[1] for r in rings for pt in r]
            physio.append({
                "kind": kind, "kind_zh": PHYSIO_KIND_ZH[kind], "name": name, "name_zh": zh,
                "rank": p.get("SCALERANK", 6), "center": [round(sum(xs) / len(xs), 2), round(sum(ys) / len(ys), 2)],
                "rings": rings,
            })
            physio_pts += sum(len(r) for r in rings)
    out["physio"] = physio

    print(f"land polys {len(out['land'])} pts {land_pts}")
    print(f"lakes {len(out['lakes'])}")
    print(f"rivers {len(out['rivers'])} pts {sum(len(p) for r in out['rivers'] for p in r['paths'])}")
    print(f"physio {len(out['physio'])} pts {physio_pts}")
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", required=True)
    ap.add_argument("--out", default=str(OUT_DEFAULT))
    args = ap.parse_args()
    data = build(args.raw)
    Path(args.out).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("wrote", args.out, Path(args.out).stat().st_size, "bytes")


if __name__ == "__main__":
    main()
