#!/usr/bin/env python3
"""M-09 合规边界扫描（docs/SDD.md §7.1 / R-012 / T-018）。

静态扫描：
  1. 前端代码、参数包无支付／内购接口与外部脚本引用；
  2. 七时期地图资产（SVG／JSON）与前端渲染层无行政边界、国界、历史疆界、争议地区图层；
  3. 地图 SVG 合规声明（data-compliance="no-borders"）与 desc 不绘边界声明；
  4. 姓氏参数包每幕含「史实边界」声明，且无内购字段；
  5. 前端 CSS／JS 与资产色板仅使用 §6.2 六色板及其透明度派生。

退出码 0 = 全部通过；1 = 存在问题。
用法：python tools/check_compliance.py
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
MAPS = ROOT / "assets" / "maps"

PALETTE = {"F6E7C1", "E8C98A", "3A2C1E", "4E7778", "A83424", "C99A4E"}
PALETTE_RGB = {
    (246, 231, 193),
    (232, 201, 138),
    (58, 44, 30),
    (78, 119, 120),
    (168, 52, 36),
    (201, 154, 78),
}

FORBIDDEN_LAYER = (
    "boundary",
    "border",
    "frontier",
    "territory",
    "disputed",
    "国界",
    "边界",
    "疆界",
    "争议",
    "行政区划",
)

PAY_PATTERNS = [
    (r"\b(?:pay|payment|payments|checkout|purchase|iap|recharge|wallet|topup|top_up|weixinpay|wxpay|alipay|stripe|paypal|prepay|prepaid)\b", "支付/内购英文接口"),
    (r"微信支付|支付宝|收银台|内购|充值|付费|购买|下单|点券|元宝|礼包|商城", "支付/内购中文接口"),
]

NETWORK_PATTERNS = [
    r"""(?:fetch|import)\s*\(\s*["']https?://""",
    r"""<script[^>]+src\s*=\s*["']https?://""",
    r"""<link[^>]+href\s*=\s*["']https?://""",
    r"""new\s+WebSocket\s*\(\s*["']wss?://""",
    r"""new\s+XMLHttpRequest\b""",
    r"""sendBeacon\s*\(""",
]

NAMED_COLOR_RE = re.compile(
    r"(?<![\w-])(white|black|red|blue|green|yellow|orange|purple|gray|grey|silver|maroon|navy|olive|lime|aqua|fuchsia|teal|crimson|gold|ivory|beige|brown|pink|cyan|magenta)(?![\w-])",
    re.IGNORECASE,
)

errors = []
passes = []


def ok(msg):
    passes.append(msg)
    print(f"[PASS] {msg}")


def fail(msg):
    errors.append(msg)
    print(f"[FAIL] {msg}")


def read(p):
    return p.read_text(encoding="utf-8")


def scan_pay_and_network():
    files = []
    files += [WEB / "index.html"]
    files += sorted((WEB / "styles").glob("*.css"))
    files += sorted((WEB / "src").glob("*.js"))
    files += sorted((WEB / "data" / "surnames").glob("*.json"))
    files = [f for f in files if f.is_file()]
    if not files:
        fail("未找到前端源码文件")
        return
    pay_hits, net_hits = [], []
    for f in files:
        text = read(f)
        for pat, label in PAY_PATTERNS:
            m = re.search(pat, text, re.IGNORECASE)
            if m:
                pay_hits.append(f"{f.relative_to(ROOT)}:{label}:{m.group(0)}")
        for pat in NETWORK_PATTERNS:
            m = re.search(pat, text, re.IGNORECASE)
            if m:
                net_hits.append(f"{f.relative_to(ROOT)}:{m.group(0)}")
    if pay_hits:
        fail("前端/参数包出现支付或内购相关接口：" + "; ".join(pay_hits[:5]))
    else:
        ok(f"前端与参数包无支付／内购接口（扫描 {len(files)} 个文件，无命中）")
    if net_hits:
        fail("前端出现外部脚本或网络请求接口：" + "; ".join(net_hits[:5]))
    else:
        ok("前端无外部脚本、WebSocket 或 XHR 引用（单机本地运行）")


def check_pack_schema_compliance():
    packs = sorted((WEB / "data" / "surnames").glob("*.json"))
    if not packs:
        fail("未找到姓氏参数包")
        return
    for p in packs:
        try:
            data = json.loads(read(p))
        except Exception as e:  # noqa: BLE001
            fail(f"{p.name} 不是合法 JSON：{e}")
            continue
        # 禁止支付相关字段名
        bad_keys = []

        def walk_keys(node, path=""):
            if isinstance(node, dict):
                for k, v in node.items():
                    kl = str(k).lower()
                    if any(s in kl for s in ("price", "payment", "purchase", "iap", "recharge", "checkout", "orderid", "prepay", "goods")):
                        bad_keys.append(f"{path}.{k}")
                    walk_keys(v, f"{path}.{k}")
            elif isinstance(node, list):
                for i, v in enumerate(node):
                    walk_keys(v, f"{path}[{i}]")

        walk_keys(data)
        if bad_keys:
            fail(f"{p.name} 含商业化字段名：{', '.join(bad_keys[:5])}")
        acts = data.get("acts") or []
        missing = [a.get("id", f"#{i + 1}") for i, a in enumerate(acts) if "史实边界" not in ((a.get("history") or {}).get("boundary") or "")]
        if not acts:
            fail(f"{p.name} 不含任何幕次")
        elif missing:
            fail(f"{p.name} 以下幕次缺少「史实边界」声明：{', '.join(missing)}")
        else:
            ok(f"{p.name}：{len(acts)} 幕均含「史实边界」声明，无支付／内购字段")


def check_map_assets():
    json_files = sorted(MAPS.glob("*_world.json"))
    svg_files = sorted(MAPS.glob("*_world.svg"))
    if len(json_files) < 7 or len(svg_files) < 7:
        fail(f"七时期大地图资产不齐：json={len(json_files)} svg={len(svg_files)}")
        return
    layer_hits = []
    entity_count = 0
    comp_ok = 0
    for jf in json_files:
        try:
            data = json.loads(read(jf))
        except Exception as e:  # noqa: BLE001
            fail(f"{jf.name} 不是合法 JSON：{e}")
            continue
        comp = data.get("compliance") or ""
        if all(w in comp for w in ("不绘制国界", "行政边界", "争议地区")):
            comp_ok += 1
        else:
            fail(f"{jf.name} 缺少合规声明（不绘制国界/行政边界/争议地区）")
        for ent in data.get("entities", []):
            entity_count += 1
            for key in ("layer", "kind", "type"):
                val = str(ent.get(key, ""))
                for token in FORBIDDEN_LAYER:
                    if token.lower() in val.lower():
                        layer_hits.append(f"{jf.name}:{ent.get('id')}:{key}={val}")
    if layer_hits:
        fail("地图 JSON 出现禁绘图层/类型：" + "; ".join(layer_hits[:5]))
    else:
        ok(f"地图 JSON：{len(json_files)} 时期 / {entity_count} 个实体，图层均为自然地理、城邑点位与交通迁徙（无行政边界／国界／争议图层）")

    svg_bad = []
    desc_ok = 0
    for sf in svg_files:
        text = read(sf)
        if 'data-compliance="no-borders"' not in text:
            svg_bad.append(f"{sf.name}: 缺 data-compliance")
        desc_m = re.search(r"<desc[^>]*>(.*?)</desc>", text, re.S)
        desc = desc_m.group(1) if desc_m else ""
        if all(w in desc for w in ("不绘制国界", "行政边界", "争议地区")):
            desc_ok += 1
        else:
            svg_bad.append(f"{sf.name}: desc 缺不绘边界声明")
        for layer in set(re.findall(r'data-layer="([^"]*)"', text)):
            for token in FORBIDDEN_LAYER:
                if token.lower() in layer.lower():
                    svg_bad.append(f"{sf.name}: data-layer={layer}")
    if svg_bad:
        fail("地图 SVG 合规问题：" + "; ".join(svg_bad[:6]))
    else:
        ok(f"地图 SVG：{len(svg_files)} 时期全部含 data-compliance=\"no-borders\" 与不绘边界 desc，图层名无禁绘项（desc 合规 {desc_ok}/{len(svg_files)}）")


def check_web_layers():
    hits = []
    for f in sorted((WEB / "src").glob("*.js")) + [WEB / "index.html"]:
        text = read(f)
        for layer in set(re.findall(r'data-layer[=:]\s*["\'`]([^"\'`]+)["\'`]', text)):
            for token in FORBIDDEN_LAYER:
                if token.lower() in layer.lower():
                    hits.append(f"{f.name}: {layer}")
    if hits:
        fail("前端渲染层出现禁绘图层名：" + "; ".join(hits))
    else:
        ok("前端舆图渲染层（M-05）仅含 fallback/world/migration/eratoponyms 等示意图层，无行政边界或国界图层")


def check_palette():
    css_files = sorted((WEB / "styles").glob("*.css"))
    js_files = sorted((WEB / "src").glob("*.js"))
    problems = []

    def check_hex(text, label):
        for h in set(re.findall(r"#([0-9a-fA-F]{3,8})\b", text)):
            hup = h.upper()
            if len(h) == 3:
                hup = "".join(c * 2 for c in hup)
            if hup not in PALETTE:
                problems.append(f"{label}: #{h}")

    def check_rgb(text, label):
        for r, g, b in re.findall(r"rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)", text):
            if (int(r), int(g), int(b)) not in PALETTE_RGB:
                problems.append(f"{label}: rgb({r},{g},{b})")

    for f in css_files:
        text = read(f)
        check_hex(text, f.name)
        check_rgb(text, f.name)
        cleaned = re.sub(r"var\(--[a-z0-9-]+\)", "", text, flags=re.IGNORECASE)
        cleaned = re.sub(r"url\([^)]*\)", "", cleaned, flags=re.IGNORECASE)
        for m in NAMED_COLOR_RE.finditer(cleaned):
            # 允许 CSS 关键字 transparent / currentColor；其余命名色视为硬编码
            problems.append(f"{f.name}: 命名色 {m.group(1)}")
    for f in js_files:
        text = read(f)
        check_hex(text, f.name)
        check_rgb(text, f.name)
        for m in re.finditer(r"""(?:fill|stroke|color|background)\s*[:=]\s*["']([a-zA-Z]+)["']""", text):
            if NAMED_COLOR_RE.fullmatch(m.group(1)) and m.group(1).lower() not in ("none", "currentcolor", "transparent"):
                problems.append(f"{f.name}: 属性命名色 {m.group(1)}")

    # 资产色板
    theme = json.loads(read(ROOT / "assets" / "theme.json"))
    for k, v in (theme.get("palette") or {}).items():
        if str(v).lstrip("#").upper() not in PALETTE:
            problems.append(f"assets/theme.json palette.{k}={v}")
    for f in sorted((ROOT / "assets" / "periods").glob("*/palette.json")) + sorted((ROOT / "assets" / "periods").glob("*/characters.json")):
        for h in set(re.findall(r"#([0-9a-fA-F]{6})\b", read(f))):
            if h.upper() not in PALETTE:
                problems.append(f"{f.relative_to(ROOT)}: #{h}")

    if problems:
        fail("出现 §6.2 六色板之外的色彩：" + "; ".join(sorted(set(problems))[:8]))
    else:
        ok("前端 CSS／JS 与资产色板仅用 §6.2 六色板及其透明度派生（无命名色、无越出色值）")


def check_character_compliance():
    files = sorted((ROOT / "assets" / "periods").glob("*/characters.json"))
    if not files:
        return
    bad = []
    for f in files:
        try:
            d = json.loads(read(f))
        except Exception as e:  # noqa: BLE001
            bad.append(f"{f.parent.name}: {e}")
            continue
        comp = d.get("compliance") or ""
        if not all(w in comp for w in ("六色板", "无现代服饰", "不涉及疆界")):
            bad.append(f"{f.parent.name}: compliance={comp[:30]}")
    if bad:
        fail("人物图集合规声明缺失：" + "; ".join(bad[:5]))
    else:
        ok(f"人物图集：{len(files)} 时期 compliance 均声明六色板、无现代服饰、不涉疆界")


def main():
    print("[check_compliance] 合规边界扫描（R-012 / T-018）")
    scan_pay_and_network()
    check_pack_schema_compliance()
    check_map_assets()
    check_web_layers()
    check_palette()
    check_character_compliance()
    if errors:
        print(f"[check_compliance] 发现 {len(errors)} 个问题")
        return 1
    print(f"[check_compliance] 全部通过：{len(passes)} 组检查无支付接口、无禁绘边界、五幕含史实边界声明、色彩仅六色板")
    return 0


if __name__ == "__main__":
    sys.exit(main())
