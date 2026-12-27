#!/usr/bin/env python3
"""M-09 史料出处与出处分级校验（docs/SDD.md §7.1 / T-018 史料侧）。

校验内容：
  1. 五幕年份、倒计时、路线 id 与 §10.4 权威参数表一致；
  2. 每幕 history 含白话史实、原文书证（quotes）、出处表（sources）、史实边界；
  3. 每条书证与出处行的 source_type 均在六类分级内，且书证分级在出处表中有对应行；
  4. 出处分级红线：「至公无私」与 1006 庄田讼案不得误标为《宋史·陈兢传》原文；
  5. 每幕 figures 引用的人物 id 均存在于对应时期图集 characters.json；
  6. 每幕「史实边界」须含「史实边界」字样并声明推演／谱载口径。

退出码 0 = 全部通过；1 = 存在问题。
用法：python tools/check_sources.py [--pack data/surnames/chen.json]
"""

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_PACK = ROOT / "data" / "surnames" / "chen.json"
SOURCE_TYPES = ["正史", "编年", "奏状", "一手文献", "宋人方志", "谱载·待考"]

# §10.4 陈姓五幕权威参数表（年份／倒计时／路线）
AUTHORITY = [
    {
        "id": "act0_wanqiu",
        "year": -1046,
        "cd": 4,
        "routes": ["chen_wanqiu_farm", "chen_wanqiu_merchant", "chen_wanqiu_official"],
        "need_types": {"正史"},
        "need_sources": ["《史记》", "《汉书》"],
    },
    {
        "id": "act2_zhigong",
        "year": 993,
        "cd": 3,
        "routes": ["shouyi_gong", "anxu_fenzao", "jiena_moushi"],
        "need_types": {"正史", "谱载·待考"},
        "need_sources": ["义门陈氏宗谱", "《宋史》"],
        "require_quote": {"type": "谱载·待考", "contains": "至公无私"},
        "forbid_zhishi_quote": ["至公无私", "御书"],
    },
    {
        "id": "act3_songan",
        "year": 1006,
        "cd": 3,
        "routes": ["chifa_zhuotian", "wuhu_zhuangjie", "xisong_rangtian"],
        "need_types": {"奏状"},
        "need_sources": ["陈泰《回义门累朝事迹状》"],
        "forbid_source_types": {"正史"},
        "forbid_all_citations": ["宋史", "陈兢传"],
        "forbid_all_texts": ["《宋史》"],
    },
    {
        "id": "act4_yinshi",
        "year": 1025,
        "cd": 3,
        "routes": ["waiguan_zhizhuang", "gushou_zuzhuang", "shuyuan_qushi"],
        "need_types": {"奏状", "正史", "一手文献"},
        "need_source_types": {"奏状", "正史", "一手文献", "谱载·待考"},
        "need_sources": ["陈泰《回义门累朝事迹状》", "《宋史》", "徐锴《陈氏书堂记》", "义门分庄回忆"],
        "require_quote": {"type": "一手文献", "contains": "全唐文", "citation": "卷八八八"},
    },
    {
        "id": "act5_fenzhuang",
        "year": 1062,
        "cd": 4,
        "routes": ["rumin_kaiji", "shouyimen_jiuzhuang", "fenzhuang_zili"],
        "need_types": {"宋人方志", "谱载·待考"},
        "need_sources": ["王象之《舆地纪胜》", "《分庄记》"],
        "require_quote": {"type": "宋人方志", "contains": "舆地纪胜", "citation": "卷三十"},
    },
]

errors = []
checks = []


def ok(msg):
    checks.append(msg)


def fail(msg):
    errors.append(msg)


def nonempty(v):
    return isinstance(v, str) and len(v.strip()) > 0


def load_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def check_act(act, spec, idx, char_ids):
    aid = act.get("id")
    prefix = f"幕{idx + 1}[{aid}]"
    if aid != spec["id"]:
        fail(f"{prefix} 幕次 id 应为 {spec['id']}，实际 {aid}")
    if act.get("year") != spec["year"]:
        fail(f"{prefix} 年份应为 {spec['year']}，实际 {act.get('year')}")
    if act.get("cd") != spec["cd"]:
        fail(f"{prefix} 倒计时应为 {spec['cd']} 季，实际 {act.get('cd')}")
    ev = act.get("season_events")
    if not isinstance(ev, list) or len(ev) != spec["cd"] or not all(nonempty(x) for x in ev):
        fail(f"{prefix} season_events 须为 {spec['cd']} 条非空季事")
    route_ids = [r.get("id") for r in act.get("routes", [])]
    if route_ids != spec["routes"]:
        fail(f"{prefix} 路线应依次为 {spec['routes']}，实际 {route_ids}")
    for r in act.get("routes", []):
        if not nonempty(r.get("name")) or not nonempty(r.get("min_text")):
            fail(f"{prefix} 路线 {r.get('id')} 缺 name 或 min_text")
        if not nonempty(r.get("outcome")):
            fail(f"{prefix} 路线 {r.get('id')} 缺 outcome 推演文案")

    hist = act.get("history")
    if not isinstance(hist, dict):
        fail(f"{prefix} 缺少 history")
        return
    if not nonempty(hist.get("narrative")) or len(hist["narrative"].strip()) < 40:
        fail(f"{prefix} history.narrative 过短或缺失")
    quotes = hist.get("quotes")
    sources = hist.get("sources")
    boundary = hist.get("boundary") or ""
    if not isinstance(quotes, list) or len(quotes) < 2:
        fail(f"{prefix} 原文书证 quotes 至少 2 条")
        quotes = quotes if isinstance(quotes, list) else []
    if not isinstance(sources, list) or len(sources) < 2:
        fail(f"{prefix} 出处表 sources 至少 2 条")
        sources = sources if isinstance(sources, list) else []

    q_types, s_types, s_text = set(), set(), []
    for qi, q in enumerate(quotes):
        st = q.get("source_type")
        if st not in SOURCE_TYPES:
            fail(f"{prefix} 书证{qi + 1} 出处分级非法：{st}")
        if not nonempty(q.get("text")) or not nonempty(q.get("citation")):
            fail(f"{prefix} 书证{qi + 1} 缺原文或出处")
        q_types.add(st)
    for si, s in enumerate(sources):
        st = s.get("source_type")
        if st not in SOURCE_TYPES:
            fail(f"{prefix} 出处行{si + 1} 出处分级非法：{st}")
        for k in ("title", "volume", "summary", "source_type"):
            if not nonempty(s.get(k)):
                fail(f"{prefix} 出处行{si + 1} 缺字段 {k}")
        s_types.add(st)
        s_text.append(" ".join(str(s.get(k, "")) for k in ("title", "volume", "summary")))
    src_blob = " ".join(s_text)

    need_src = spec.get("need_source_types", spec["need_types"])
    missing_src = need_src - s_types
    if missing_src:
        fail(f"{prefix} 出处表缺少分级：{sorted(missing_src)}")
    missing_q = spec["need_types"] - q_types
    if missing_q:
        fail(f"{prefix} 原文书证缺少分级：{sorted(missing_q)}")
    uncovered = q_types - s_types
    if uncovered:
        fail(f"{prefix} 书证分级在出处表中无对应行：{sorted(uncovered)}")

    for needle in spec["need_sources"]:
        if needle not in src_blob:
            fail(f"{prefix} 出处表缺少权威文献：{needle}")

    req = spec.get("require_quote")
    if req:
        hit = False
        for q in quotes:
            if q.get("source_type") != req["type"]:
                continue
            blob = f"{q.get('text', '')} {q.get('citation', '')}"
            if req["contains"] not in blob:
                continue
            if req.get("citation") and req["citation"] not in blob:
                continue
            hit = True
        if not hit:
            fail(f"{prefix} 缺少[{req['type']}]书证含「{req['contains']}」" + (f"及出处 {req['citation']}" if req.get("citation") else ""))

    for word in spec.get("forbid_zhishi_quote", []):
        for q in quotes:
            if q.get("source_type") == "正史" and word in f"{q.get('text', '')} {q.get('citation', '')}":
                fail(f"{prefix} 正史书证不得含「{word}」——该类内容须标谱载·待考")
    for st in spec.get("forbid_source_types", set()):
        if st in s_types:
            fail(f"{prefix} 出处表不得出现分级：{st}")
        if st in q_types:
            fail(f"{prefix} 原文书证不得出现分级：{st}")
    for word in spec.get("forbid_all_citations", []):
        for q in quotes:
            if word in q.get("citation", ""):
                fail(f"{prefix} 书证出处不得称「{word}」：{q.get('citation')}")
    for word in spec.get("forbid_all_texts", []):
        for q in quotes:
            if word in q.get("text", ""):
                fail(f"{prefix} 书证原文不得含「{word}」")

    if "史实边界" not in boundary:
        fail(f"{prefix} history.boundary 须含「史实边界」声明")
    if "推演" not in boundary:
        fail(f"{prefix} 史实边界须声明推演属性")
    if "谱" not in boundary and "文献" not in boundary:
        fail(f"{prefix} 史实边界须声明谱载／文献口径")

    figs = act.get("figures")
    period = act.get("period")
    if not isinstance(figs, list) or not figs:
        fail(f"{prefix} 缺少 figures 人物引用")
    else:
        for fid in figs:
            if fid not in char_ids.get(period, set()):
                fail(f"{prefix} 人物 {fid} 不见于时期图集 {period}/characters.json")
    if not act.get("history", {}).get("sources"):
        fail(f"{prefix} 缺少出处表（history.sources）")

    ok(f"{prefix} 年份 {act.get('year')} · 倒计时 {act.get('cd')} 季 · 路线 {len(spec['routes'])} 条 · 书证 {len(quotes)} 条 · 出处 {len(sources)} 条")


def period_for_year(year):
    """与 src/map.js periodForYear 同构的时期推导（保证幕次 period 与年份一致）。"""
    if year < -2070:
        return "shanggu"
    if year < -221:
        return "shangzhou"
    if year < 220:
        return "qinhan"
    if year < 589:
        return "weijin"
    if year < 907:
        return "suitang"
    if year < 1368:
        return "songyuan"
    return "ming"


def check_act_generic(act, idx, char_ids, seen_route_ids):
    """非陈姓参数包（王/李/张/刘/黄/林/郑）的通用史料校验。"""
    aid = act.get("id")
    prefix = f"幕{idx + 1}[{aid}]"
    if not nonempty(aid):
        fail(f"{prefix} 缺少幕次 id")
    if not isinstance(act.get("year"), int):
        fail(f"{prefix} year 须为整数")
    cd = act.get("cd")
    if cd not in (3, 4):
        fail(f"{prefix} 倒计时须为 3 或 4 季，实际 {cd}")
    ev = act.get("season_events")
    if not isinstance(ev, list) or len(ev) != cd or not all(nonempty(x) for x in ev):
        fail(f"{prefix} season_events 须为 {cd} 条非空季事")
    routes = act.get("routes", [])
    if not isinstance(routes, list) or len(routes) != 3:
        fail(f"{prefix} 路线须恰为 3 条")
        routes = routes if isinstance(routes, list) else []
    for r in routes:
        rid = r.get("id")
        if not nonempty(rid):
            fail(f"{prefix} 路线缺 id")
        elif rid in seen_route_ids:
            fail(f"{prefix} 路线 id 重复：{rid}")
        else:
            seen_route_ids.add(rid)
        for k in ("name", "min_text", "outcome"):
            if not nonempty(r.get(k)):
                fail(f"{prefix} 路线 {rid} 缺 {k}")
        if r.get("lean") not in ("farm", "merchant", "official", "martial", "archive"):
            fail(f"{prefix} 路线 {rid} lean 非法：{r.get('lean')}")
        if not isinstance(r.get("cond"), dict) or not r.get("cond"):
            fail(f"{prefix} 路线 {rid} 缺少 cond")
        eff = r.get("effect")
        if not isinstance(eff, dict):
            fail(f"{prefix} 路线 {rid} effect 须为对象")
        else:
            for k, v in eff.items():
                if k not in ("field", "trade", "office", "arms", "pop", "prest", "arch", "susp"):
                    fail(f"{prefix} 路线 {rid} effect 字段非法：{k}")
                elif not isinstance(v, int) or abs(v) > 3:
                    fail(f"{prefix} 路线 {rid} effect.{k} 须为 −3..3 整数")

    year = act.get("year")
    period = act.get("period")
    if isinstance(year, int) and period != period_for_year(year):
        fail(f"{prefix} period={period} 与 year={year} 推得的 {period_for_year(year)} 不一致")

    hist = act.get("history")
    if not isinstance(hist, dict):
        fail(f"{prefix} 缺少 history")
        return
    if not nonempty(hist.get("narrative")) or len(hist["narrative"].strip()) < 40:
        fail(f"{prefix} history.narrative 过短或缺失")
    quotes = hist.get("quotes")
    sources = hist.get("sources")
    boundary = hist.get("boundary") or ""
    if not isinstance(quotes, list) or len(quotes) < 2:
        fail(f"{prefix} 原文书证 quotes 至少 2 条")
        quotes = quotes if isinstance(quotes, list) else []
    if not isinstance(sources, list) or len(sources) < 2:
        fail(f"{prefix} 出处表 sources 至少 2 条")
        sources = sources if isinstance(sources, list) else []

    q_types, s_types = set(), set()
    for qi, q in enumerate(quotes):
        st = q.get("source_type")
        if st not in SOURCE_TYPES:
            fail(f"{prefix} 书证{qi + 1} 出处分级非法：{st}")
        if not nonempty(q.get("text")) or not nonempty(q.get("citation")):
            fail(f"{prefix} 书证{qi + 1} 缺原文或出处")
        if not nonempty(q.get("citation")) or ("卷" not in q.get("citation", "") and "《" not in q.get("citation", "")):
            fail(f"{prefix} 书证{qi + 1} 出处须注明书名或卷次")
        q_types.add(st)
    for si, s in enumerate(sources):
        st = s.get("source_type")
        if st not in SOURCE_TYPES:
            fail(f"{prefix} 出处行{si + 1} 出处分级非法：{st}")
        for k in ("title", "volume", "summary", "source_type"):
            if not nonempty(s.get(k)):
                fail(f"{prefix} 出处行{si + 1} 缺字段 {k}")
        s_types.add(st)
    uncovered = q_types - s_types
    if uncovered:
        fail(f"{prefix} 书证分级在出处表中无对应行：{sorted(uncovered)}")

    if "史实边界" not in boundary:
        fail(f"{prefix} history.boundary 须含「史实边界」声明")
    if "推演" not in boundary:
        fail(f"{prefix} 史实边界须声明推演属性")
    if "谱" not in boundary and "文献" not in boundary:
        fail(f"{prefix} 史实边界须声明谱载／文献口径")

    figs = act.get("figures")
    if not isinstance(figs, list) or not figs:
        fail(f"{prefix} 缺少 figures 人物引用")
    else:
        for fid in figs:
            if fid not in char_ids.get(period, set()):
                fail(f"{prefix} 人物 {fid} 不见于时期图集 {period}/characters.json")

    ok(f"{prefix} 年份 {year} · 倒计时 {cd} 季 · 路线 {len(routes)} 条 · 书证 {len(quotes)} 条 · 出处 {len(sources)} 条")


def check_pack_generic(pack, char_ids):
    meta = pack.get("meta", {})
    for k in ("id", "surname", "era", "place", "default_surname"):
        if not nonempty(meta.get(k)):
            fail(f"meta.{k} 须为非空字符串")
    acts = pack.get("acts", [])
    if len(acts) < 5:
        fail(f"幕数不得少于 5，实际 {len(acts)}")
    if meta.get("default_surname") != meta.get("id"):
        fail("meta.default_surname 须与 meta.id 一致")
    seen_ids, seen_route_ids = set(), set()
    years = []
    for i, act in enumerate(acts):
        aid = act.get("id")
        if aid in seen_ids:
            fail(f"幕次 id 重复：{aid}")
        seen_ids.add(aid)
        check_act_generic(act, i, char_ids, seen_route_ids)
        if isinstance(act.get("year"), int):
            years.append(act["year"])
    if len(years) >= 2 and years != sorted(years):
        fail(f"各幕年份须按时间递增，实际 {years}")
    ar = meta.get("anchorRange")
    if isinstance(ar, list) and len(ar) == 2 and len(years) >= 2 and ar != [years[0], years[-1]]:
        fail(f"meta.anchorRange 应为 [首幕年份, 末幕年份] = {[years[0], years[-1]]}，实际 {ar}")
    # 同一年份/文献在不同幕中以不同分级重复出现，须人工复核（提示级）
    type_by_text = {}
    for act in acts:
        for q in act.get("history", {}).get("quotes", []):
            key = (q.get("text") or "").strip()
            st = q.get("source_type")
            if key and key in type_by_text and type_by_text[key] != st:
                fail(f"同一书证原文分级冲突：{type_by_text[key]} 与 {st} —— {key[:24]}…")
            if key:
                type_by_text[key] = st


def load_character_ids():
    out = {}
    base = ROOT / "assets" / "periods"
    if not base.is_dir():
        return out
    for d in base.iterdir():
        if not d.is_dir():
            continue
        f = d / "characters.json"
        if not f.is_file():
            continue
        try:
            data = load_json(f)
            out[d.name] = {c.get("id") for c in data.get("characters", [])}
        except Exception as e:  # noqa: BLE001
            fail(f"无法读取人物图集 {f}：{e}")
    return out


def main():
    ap = argparse.ArgumentParser(description="校验姓氏参数包史料出处与出处分级")
    ap.add_argument("--pack", default=str(DEFAULT_PACK), help="姓氏参数包 JSON 路径")
    args = ap.parse_args()
    pack_path = Path(args.pack)
    print(f"[check_sources] 参数包：{pack_path}")
    if not pack_path.is_file():
        print(f"[FAIL] 找不到参数包：{pack_path}")
        return 1
    try:
        pack = load_json(pack_path)
    except Exception as e:  # noqa: BLE001
        print(f"[FAIL] 参数包不是合法 JSON：{e}")
        return 1

    meta = pack.get("meta", {})
    acts = pack.get("acts", [])
    char_ids = load_character_ids()
    if meta.get("id") == "chen" and not meta.get("chronicle"):
        if len(acts) != len(AUTHORITY):
            fail(f"幕数应为 {len(AUTHORITY)}，实际 {len(acts)}")
        for i, spec in enumerate(AUTHORITY):
            if i < len(acts):
                check_act(acts[i], spec, i, char_ids)
            else:
                fail(f"缺少幕次 {spec['id']}")
        summary = f"{len(acts)} 幕书证与出处表齐全，出处分级一致，{len(checks)} 项全部通过"
    else:
        print(f"[check_sources] 非陈姓参数包（id={meta.get('id')}），按七姓通用规则检查")
        check_pack_generic(pack, char_ids)
        summary = f"{len(acts)} 幕书证与出处表齐全，出处分级一致，{len(checks)} 项全部通过"

    # 谱载·待考不得与正史同级：检查整个参数包中同一部文献被标两种分级的冲突（仅提示同一 citation 前缀）
    for msg in checks:
        print(f"[PASS] {msg}")
    if errors:
        for e in errors:
            print(f"[FAIL] {e}")
        print(f"[check_sources] 发现 {len(errors)} 个问题")
        return 1
    print(f"[check_sources] {summary}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
