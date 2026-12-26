#!/usr/bin/env python3
"""Validate seven-period character assets (§10.8).

Checks: XML well-formedness, six-color palette only, 20+ characters per period,
front/back sprites, unique ids, JSON/SVG consistency, atlas bounds, diversity
gates (female / child / elder / role tags / props), preview page and manifest.
Exit code 0 = all checks passed.
"""

import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
PERIODS = ["shanggu", "shangzhou", "qinhan", "weijin", "suitang", "songyuan", "ming"]
THEME = json.loads((ASSETS / "theme.json").read_text(encoding="utf-8"))
PALETTE = {v.lower() for v in THEME["palette"].values()}
REQUIRED_TAGS = {"clan", "official", "martial", "farmer", "merchant", "craft",
                 "scholar", "women", "child", "elder", "faith", "medicine", "entertain"}
FORBIDDEN = ["西装", "领带", "拉链", "卫衣", "T恤", "牛仔", "手机", "电脑", "支付", "内购", "gamepad"]
SVG_NS = "{http://www.w3.org/2000/svg}"

errors = []
warnings = []
summary = []


def err(msg):
    errors.append(msg)


def warn(msg):
    warnings.append(msg)


def check_svg(pid, meta):
    path = ASSETS / "periods" / pid / "characters.svg"
    if not path.exists():
        err(f"{pid}: missing characters.svg")
        return
    raw = path.read_text(encoding="utf-8")
    try:
        root = ET.fromstring(raw)
    except ET.ParseError as e:
        err(f"{pid}: XML parse error {e}")
        return
    if root.tag != f"{SVG_NS}svg":
        err(f"{pid}: root is not svg")
    # palette
    colors = {c.lower() for c in re.findall(r"#[0-9A-Fa-f]{6}", raw)}
    bad = sorted(colors - PALETTE)
    if bad:
        err(f"{pid}: non-palette colors {bad}")
    # forbidden modern / payment wording in drawn sheet
    for token in FORBIDDEN:
        if token in raw:
            err(f"{pid}: forbidden token {token}")
    # data-compliance
    if 'data-standard="docs/SDD.md §10.8"' not in raw:
        err(f"{pid}: missing data-standard")
    # character groups
    groups = [g for g in root.iter(f"{SVG_NS}g") if g.get("data-char-id")]
    if len(groups) < 20:
        err(f"{pid}: only {len(groups)} characters (<20)")
    ids = [g.get("data-char-id") for g in groups]
    if len(ids) != len(set(ids)):
        err(f"{pid}: duplicate data-char-id")
    json_ids = [c["id"] for c in meta.get("characters", [])]
    if ids != json_ids:
        err(f"{pid}: SVG ids do not match JSON order/ids ({len(ids)} vs {len(json_ids)})")
    views = [g.get("data-view") for g in root.iter(f"{SVG_NS}g") if g.get("data-figure")]
    if len(views) != len(groups) * 2:
        err(f"{pid}: expected {len(groups) * 2} figure views, found {len(views)}")
    if views.count("front") != len(groups) or views.count("back") != len(groups):
        err(f"{pid}: front/back view counts mismatch")
    # per-character JSON checks
    W, H = meta["canvas"]
    props = set()
    tags = set()
    females = children = elders = 0
    for c in meta["characters"]:
        for key in ("id", "name", "caption", "gender", "build", "tags", "garment", "source", "cell", "atlas", "anchor"):
            if key not in c or c[key] in (None, "", []):
                err(f"{pid}/{c.get('id')}: missing {key}")
        if c["gender"] not in ("m", "f"):
            err(f"{pid}/{c['id']}: bad gender")
        cell = c["cell"]
        for view in ("front", "back"):
            if view not in c["atlas"] or len(c["atlas"][view]) != 4:
                err(f"{pid}/{c['id']}: bad atlas[{view}]")
                continue
            ax, ay, aw, ah = c["atlas"][view]
            if ax < 0 or ay < 0 or ax + aw > W + 1 or ay + ah > H + 1:
                err(f"{pid}/{c['id']}: atlas {view} out of canvas {ax},{ay},{aw},{ah}")
            if not (cell["x"] <= c["anchor"][view][0] <= cell["x"] + cell["w"]):
                err(f"{pid}/{c['id']}: anchor {view} outside cell")
        if c["cell"]["x"] + c["cell"]["w"] > W or c["cell"]["y"] + c["cell"]["h"] > H:
            err(f"{pid}/{c['id']}: cell out of canvas")
        props.update(c.get("props", []))
        tags.update(c.get("tags", []))
        if c["gender"] == "f":
            females += 1
        if c["build"] == "child":
            children += 1
        if c["build"] == "elder":
            elders += 1
    if females < 4:
        err(f"{pid}: female characters {females} < 4")
    if children < 1:
        err(f"{pid}: no child character")
    if elders < 3:
        err(f"{pid}: elders {elders} < 3")
    if len(tags) < 7:
        err(f"{pid}: only {len(tags)} role tags")
    if len(props) < 8:
        err(f"{pid}: only {len(props)} distinct props")
    if meta["count"] != len(meta["characters"]):
        err(f"{pid}: meta count mismatch")
    if meta["female"] != females or meta["children"] != children or meta["elders"] != elders:
        err(f"{pid}: meta gender/build counters mismatch")
    summary.append((pid, len(meta["characters"]), meta["sprites"], females, children, elders, len(tags), len(props)))
    return tags, props


def main():
    manifest = json.loads((ASSETS / "manifest.json").read_text(encoding="utf-8"))
    ch = manifest.get("characters")
    if not ch:
        err("manifest: missing characters section")
        ch = {}
    all_tags, all_props = set(), set()
    total_chars = total_sprites = 0
    for pid in PERIODS:
        jp = ASSETS / "periods" / pid / "characters.json"
        if not jp.exists():
            err(f"{pid}: missing characters.json")
            continue
        meta = json.loads(jp.read_text(encoding="utf-8"))
        if meta.get("period") != pid:
            err(f"{pid}: JSON period mismatch")
        if meta.get("standard") != "docs/SDD.md §10.8":
            err(f"{pid}: JSON standard mismatch")
        if len(meta.get("canvas", [])) != 2:
            err(f"{pid}: JSON canvas missing")
        res = check_svg(pid, meta)
        if res:
            all_tags |= res[0]
            all_props |= res[1]
        total_chars += meta["count"]
        total_sprites += meta["sprites"]
        entry = ch.get("periods", {}).get(pid, {})
        if not entry:
            err(f"{pid}: manifest.characters.periods missing")
        else:
            if entry.get("characters") != meta["count"] or entry.get("sprites") != meta["sprites"]:
                err(f"{pid}: manifest counts mismatch")
            if entry.get("json") != f"periods/{pid}/characters.json" or entry.get("svg") != f"periods/{pid}/characters.svg":
                err(f"{pid}: manifest paths mismatch")
        pa = next((p for p in manifest["periods"] if p["id"] == pid), None)
        if not pa or pa.get("assets", {}).get("characters") != f"periods/{pid}/characters.svg":
            err(f"{pid}: manifest.periods assets.characters missing")
    # global coverage
    missing_tags = sorted(REQUIRED_TAGS - all_tags)
    if missing_tags:
        err(f"global: role tags not covered {missing_tags}")
    if len(all_props) < 20:
        err(f"global: only {len(all_props)} distinct props (<20)")
    # manifest totals
    if ch.get("totals", {}).get("characters") != total_chars:
        err(f"manifest totals.characters mismatch ({ch.get('totals', {}).get('characters')} != {total_chars})")
    if ch.get("totals", {}).get("sprites") != total_sprites or total_sprites != total_chars * 2:
        err("manifest sprites total mismatch")
    if ch.get("totals", {}).get("periods") != len(PERIODS):
        err("manifest totals.periods mismatch")
    # preview page
    pv = ASSETS / "periods" / "characters_preview.html"
    if not pv.exists():
        err("missing periods/characters_preview.html")
    else:
        html = pv.read_text(encoding="utf-8")
        if "__DATA__" in html or "__TAGS__" in html:
            err("preview.html still has template placeholders")
        for pid in PERIODS:
            if pid not in html or f"{pid}/characters.svg" not in html:
                err(f"preview.html missing {pid} reference")
        if "六色板" not in html:
            warn("preview.html has no palette note")
    # preview link in top-level assets/preview.html
    top = (ASSETS / "preview.html").read_text(encoding="utf-8") if (ASSETS / "preview.html").exists() else ""
    if "periods/characters_preview.html" not in top:
        warn("assets/preview.html has no link to periods/characters_preview.html")

    print("period   chars sprites  F  child elder tags props  canvas")
    for pid, n, sp, f, c, e, tg, pr in summary:
        meta = json.loads((ASSETS / "periods" / pid / "characters.json").read_text(encoding="utf-8"))
        print(f"{pid:<8} {n:>5} {sp:>7} {f:>2} {c:>6} {e:>5} {tg:>4} {pr:>5}  {meta['canvas'][0]}x{meta['canvas'][1]}")
    print(f"total: {total_chars} characters / {total_sprites} sprites / {len(all_tags)} tags / {len(all_props)} distinct props")
    print(f"palette colors used: {', '.join(sorted(PALETTE))}")
    for w in warnings:
        print("WARN:", w)
    if errors:
        for e in errors:
            print("ERROR:", e)
        print(f"FAILED: {len(errors)} error(s), {len(warnings)} warning(s)")
        return 1
    print(f"OK: 0 errors, {len(warnings)} warning(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
