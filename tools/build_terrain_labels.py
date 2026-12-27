#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""由 assets/maps/geo_data.json 汇总七时期可用作「分级标注」的山川河湖注记。

输出 web/src/terrain_labels.js：
  TERRAIN_COMMON  —— 不随时代变化的山脉／湖泊／运河注记
  TERRAIN_RIVERS  —— 按时期分组的河川注记（黄河改道、运河漕渠等随幕更替）

标注只取名称与锚点经纬度，字形与避让由前端 map.js 统一处理（与城邑标注同一套引擎）。
分级规则：大山大川（山脉 level 3／河宽 ≥ 3.0）为 tier 5，其余山川湖泊为 tier 6。
"""
from __future__ import annotations

import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
GEO = ROOT / "assets" / "maps" / "geo_data.json"
OUT = ROOT / "web" / "src" / "terrain_labels.js"

PERIODS = ["shanggu", "shangzhou", "qinhan", "weijin", "suitang", "songyuan", "ming"]


def base_name(name: str) -> str:
    """取主名：去掉括注与「·」后的别称，「黄河（上游—中游）」→「黄河」。"""
    for sep in ("（", "·", "("):
        name = name.split(sep)[0]
    return name.strip()


def mid_point(path):
    if not path:
        return None
    pts = [p for p in path if isinstance(p, list) and len(p) >= 2]
    if not pts:
        return None
    return pts[len(pts) // 2]


def centroid(path):
    pts = [p for p in path if isinstance(p, list) and len(p) >= 2]
    if not pts:
        return None
    lon = sum(p[0] for p in pts) / len(pts)
    lat = sum(p[1] for p in pts) / len(pts)
    return [round(lon, 2), round(lat, 2)]


def active_in(item, pid: str) -> bool:
    per = item.get("periods") or item.get("period")
    if per in (None, "all"):
        return True
    if isinstance(per, str):
        return per == pid
    return pid in per


def main() -> None:
    data = json.loads(GEO.read_text(encoding="utf-8"))

    common = []
    seen_common = set()

    for m in data.get("mountains", []):
        pt = centroid(m.get("ridge") or [])
        if not pt:
            continue
        name = base_name(m.get("name", ""))
        if not name or name in seen_common:
            continue
        seen_common.add(name)
        common.append({"n": name, "k": "mountain", "lon": pt[0], "lat": pt[1], "t": 5 if int(m.get("level") or 2) >= 3 else 6})

    for lk in data.get("lakes", []):
        pt = lk.get("center") or centroid(lk.get("shape") or [])
        if not pt:
            continue
        name = base_name(lk.get("name", ""))
        if not name or name in seen_common:
            continue
        # 湖泊随时代存废（云梦泽、彭蠡泽等），以任一时期出现即登记，是否显示由时期表决定
        seen_common.add(name)
        item = {"n": name, "k": "lake", "lon": round(pt[0], 2), "lat": round(pt[1], 2), "t": 6, "p": []}
        for pid in PERIODS:
            if active_in(lk, pid):
                item["p"].append(pid)
        if not item["p"]:
            del item["p"]
        common.append(item)

    canals = []
    for r in data.get("routes", []):
        if r.get("kind") != "canal":
            continue
        pt = mid_point(r.get("path") or [])
        if not pt:
            continue
        canals.append(
            {"n": base_name(r.get("name", "")), "k": "canal", "lon": round(pt[0], 2), "lat": round(pt[1], 2), "t": 5, "p": r.get("period")}
        )

    rivers = {}
    for pid in PERIODS:
        rows = []
        seen = set()
        for rv in data.get("rivers", []):
            if not active_in(rv, pid):
                continue
            pt = mid_point(rv.get("path") or [])
            if not pt:
                continue
            name = base_name(rv.get("name", ""))
            if not name or name in seen:
                continue
            seen.add(name)
            rows.append({"n": name, "k": "river", "lon": round(pt[0], 2), "lat": round(pt[1], 2), "t": 5 if float(rv.get("width") or 0) >= 3.0 else 6})
        for c in canals:
            if c.get("p") in (None, pid) and c["n"] not in seen:
                seen.add(c["n"])
                rows.append({k: c[k] for k in ("n", "k", "lon", "lat", "t")})
        rivers[pid] = rows

    js = ["// 自动生成，请勿手改 —— 由 tools/build_terrain_labels.py 从 assets/maps/geo_data.json 汇总。",
          "// 山川河湖分级注记：t=5 大山大川（tier 5），t=6 其余山川湖泊（tier 6）；p 为限定的时期，缺省表示各期皆在。",
          "export const TERRAIN_COMMON = ["]
    for it in common:
        js.append("  " + json.dumps(it, ensure_ascii=False, separators=(",", ":")) + ",")
    js.append("];")
    js.append("export const TERRAIN_RIVERS = {")
    for pid in PERIODS:
        js.append(f"  {pid}: [")
        for it in rivers[pid]:
            js.append("    " + json.dumps(it, ensure_ascii=False, separators=(",", ":")) + ",")
        js.append("  ],")
    js.append("};")

    OUT.write_text("\n".join(js) + "\n", encoding="utf-8")
    print(f"[build_terrain_labels] {OUT.relative_to(ROOT)}：山川湖泊 {len(common)} 条，河川 {sum(len(v) for v in rivers.values())} 条（{len(PERIODS)} 期）")


if __name__ == "__main__":
    main()
