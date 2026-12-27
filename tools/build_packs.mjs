#!/usr/bin/env node
// 七姓参数包编纂器：把 tools/packs/*.mjs 的编纂稿规范化并写出 data/surnames/<id>.json
// 用法：node tools/build_packs.mjs [--check]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { validatePack } from "../src/pack.js";
import { periodForYear } from "../src/map.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "data/surnames");
const IDS = ["wang", "li", "zhang", "liu", "huang", "lin", "zheng", "zhu", "wu2", "wu31", "wu32", "wu1", "wu4",
  "sa", "yan", "shao", "chai", "cao", "zhao", "ma", "hou", "niu", "mou", "mu", "ximen", "zhuge", "ouyang", "feng", "wei", "wei2", "han", "yang", "liu2", "ai",
  "xu", "sun", "hu", "guo", "he", "luo", "gao", "liang", "xie", "song", "tang", "xu2", "deng", "peng", "zeng", "xiao", "tian", "dong", "pan", "yuan",
  "cai", "yu", "jiang", "ye", "yu2", "du", "su", "cheng", "ding", "lv", "lu", "ren", "yao", "shen", "zhong", "jiang2", "cui", "tan", "fan", "lu2",
  "wang2", "liao", "shi", "jin", "wei3", "jia", "xia", "fu", "fang", "bai", "zou", "xiong", "meng", "qin", "qiu", "jiang3", "yin", "xue", "yan2", "duan",
  "lei", "long", "li2", "shi2", "tao", "he2", "mao", "hao", "gu", "gong", "wan", "qin2", "yan3", "qian", "dai", "mo", "kong", "xiang", "chang"];

export const ACTIONS = [
  { key: "t", name: "屯田", short: "田", field: "field", glyph: "禾", desc: "开垦田畴、修圩筑岸、积贮仓廪" },
  { key: "b", name: "经商", short: "商", field: "trade", glyph: "商", desc: "市肆贩运、交子质库、酒坊课利" },
  { key: "o", name: "从政", short: "官", field: "office", glyph: "仕", desc: "科举仕进、交结州县、修明家法" },
  { key: "w", name: "从军", short: "武", field: "arms", glyph: "武", desc: "团练乡兵、立寨护庄、护送纲运" },
];

export const INITIAL_STATE = { field: 2, trade: 1, office: 2, arms: 1, pop: 5, prest: 3, arch: 3, susp: 2, lean: null };

export const CLUES = [
  { min: 0, max: 2, label: "晏然", text: "官府无异词，乡里但输赋役。" },
  { min: 3, max: 4, label: "微察", text: "州帖屡下，诘问丁口与田产。" },
  { min: 5, max: 6, label: "移文", text: "上司移文，令州县核实族产。" },
  { min: 7, max: 8, label: "遣使", text: "台省遣人过访，族老窃有忧色。" },
  { min: 9, max: 12, label: "诏使", text: "朝使已在道上，阖族屏息。" },
];

// 每幕三条路线的门槛与效果（与陈姓权威包同构，保证平衡基线一致）
export const GATES = [
  [
    { min: "田产 ≥ 4", cond: { all: [{ field: "field", gte: 4 }] }, lean: "farm", effect: { prest: 1, susp: -1 } },
    { min: "商资 ≥ 4", cond: { all: [{ field: "trade", gte: 4 }] }, lean: "merchant", effect: { trade: 1, prest: -1 } },
    { min: "官声 ≥ 4", cond: { all: [{ field: "office", gte: 4 }] }, lean: "official", effect: { office: 1, susp: 1 } },
  ],
  [
    { min: "谱牒 ≥ 3 且 声望 ≥ 4", cond: { all: [{ field: "arch", gte: 3 }, { field: "prest", gte: 4 }] }, lean: "archive", effect: { prest: 1, susp: 1, arch: 1 } },
    { min: "田产 ≥ 5", cond: { all: [{ field: "field", gte: 5 }] }, lean: "farm", effect: { pop: 1, prest: -1, susp: -1 } },
    { min: "官声 ≥ 5", cond: { all: [{ field: "office", gte: 5 }] }, lean: "official", effect: { office: 1, susp: -1 } },
  ],
  [
    { min: "官声 ≥ 6", cond: { all: [{ field: "office", gte: 6 }] }, lean: "official", effect: { office: 1, prest: 1, susp: 1 } },
    { min: "武备 ≥ 6", cond: { all: [{ field: "arms", gte: 6 }] }, lean: "martial", effect: { arms: 1, susp: 1 } },
    { min: "商资 ≥ 6", cond: { all: [{ field: "trade", gte: 6 }] }, lean: "merchant", effect: { trade: -1, susp: -1, prest: 1 } },
  ],
  [
    { min: "官声 ≥ 7 且 商资 ≥ 7", cond: { all: [{ field: "office", gte: 7 }, { field: "trade", gte: 7 }] }, lean: "official", effect: { trade: 1, office: 1, susp: 1 } },
    { min: "田产 ≥ 6", cond: { all: [{ field: "field", gte: 6 }] }, lean: "farm", effect: { field: 1, prest: 1, susp: 1 } },
    { min: "谱牒 ≥ 5 且 官声 ≥ 6", cond: { all: [{ field: "arch", gte: 5 }, { field: "office", gte: 6 }] }, lean: "archive", effect: { arch: 1, prest: 1 } },
  ],
  [
    { min: "商资 ≥ 8、武备 ≥ 6、谱牒 ≥ 5、丁口 ≥ 3", cond: { all: [{ field: "trade", gte: 8 }, { field: "arms", gte: 6 }, { field: "arch", gte: 5 }, { field: "pop", gte: 3 }] }, lean: "merchant", effect: {} },
    { min: "田产 ≥ 7、官声 ≥ 7、忌惮 ≤ 8、丁口 ≥ 3", cond: { all: [{ field: "field", gte: 7 }, { field: "office", gte: 7 }, { field: "susp", lte: 8 }, { field: "pop", gte: 3 }] }, lean: "farm", effect: {} },
    { min: "田产 ≥ 6 且 商资 ≥ 6", cond: { all: [{ field: "field", gte: 6 }, { field: "trade", gte: 6 }] }, lean: "archive", effect: {} },
  ],
  // 幕六（第七姓起可多于五幕，如朱姓七幕：开国）
  [
    { min: "官声 ≥ 10、声望 ≥ 10、谱牒 ≥ 7", cond: { all: [{ field: "office", gte: 10 }, { field: "prest", gte: 10 }, { field: "arch", gte: 7 }] }, lean: "official", effect: { office: 1, prest: 1 } },
    { min: "武备 ≥ 10、丁口 ≥ 5、商资 ≥ 8", cond: { all: [{ field: "arms", gte: 10 }, { field: "pop", gte: 5 }, { field: "trade", gte: 8 }] }, lean: "martial", effect: { arms: 1, pop: 1, susp: 1 } },
    { min: "田产 ≥ 10、商资 ≥ 10、官声 ≥ 8", cond: { all: [{ field: "field", gte: 10 }, { field: "trade", gte: 10 }, { field: "office", gte: 8 }] }, lean: "farm", effect: { field: 1, trade: 1, susp: -1 } },
  ],
  // 幕七（收束：迁都定鼎）
  [
    { min: "官声 ≥ 10、谱牒 ≥ 8、忌惮 ≤ 9", cond: { all: [{ field: "office", gte: 10 }, { field: "arch", gte: 8 }, { field: "susp", lte: 9 }] }, lean: "official", effect: { office: 1, prest: 1 } },
    { min: "商资 ≥ 10、武备 ≥ 7、丁口 ≥ 5", cond: { all: [{ field: "trade", gte: 10 }, { field: "arms", gte: 7 }, { field: "pop", gte: 5 }] }, lean: "merchant", effect: { trade: 1, susp: 1 } },
    { min: "田产 ≥ 9 且 声望 ≥ 10", cond: { all: [{ field: "field", gte: 9 }, { field: "prest", gte: 10 }] }, lean: "farm", effect: { field: 1, arch: 1 } },
  ],
];

export function buildPack(src) {
  const m = src.meta;
  const meta = {
    id: m.id,
    version: "1.0.0",
    surname: m.surname,
    reading: m.reading,
    era: m.era,
    place: m.place,
    default_surname: m.id,
    title: m.title,
    subtitle: `寻姓：九州迁徙录 · ${m.surname}姓篇`,
    anchorRange: [src.acts[0].year, src.acts[src.acts.length - 1].year],
    note: "历史锚点（年份、事件、倒计时）固定；玩家只决定本支存亡与去向。",
    migration: m.migration,
  };
  const acts = src.acts.map((a, idx) => {
    if (a.routes.length !== 3) throw new Error(`${m.id} 幕${idx + 1} 路线须 3 条`);
    if (a.seasons.length !== a.cd) throw new Error(`${m.id} 幕${idx + 1} 岁事须 ${a.cd} 条`);
    const routes = a.routes.map(([id, name, outcome], ri) => {
      // 门禁档位：默认按幕次取 GATES[idx]；编纂稿可用 gate 显式指定档位（多幕包按难度重排用）
      const gi = Number.isInteger(a.gate) ? a.gate : idx;
      const row = GATES[gi] || GATES[GATES.length - 1];
      const g = row[ri];
      return { id, name, min_text: g.min, cond: g.cond, lean: g.lean, effect: g.effect, outcome };
    });
    const period = periodForYear(a.year);
    if (a.period && a.period !== period) throw new Error(`${m.id} 幕${idx + 1} period ${a.period} 与年份 ${a.year} 推导的 ${period} 不符`);
    return {
      id: a.id,
      title: a.title,
      era: a.era,
      year: a.year,
      yearLabel: a.yl,
      event: a.event,
      cd: a.cd,
      period,
      place: a.place,
      template_id: a.tpl,
      figures: a.figs,
      season_events: a.seasons,
      routes,
      failure: { title: "本支除名", outcome: a.fail },
      history: {
        narrative: a.narrative,
        quotes: a.quotes.map(([t, text, citation]) => ({ text, source_type: t, citation })),
        sources: a.sources.map(([t, title, volume, summary]) => ({ title, volume, source_type: t, summary })),
        boundary: a.boundary,
      },
    };
  });
  return {
    meta,
    initial_state: { ...INITIAL_STATE },
    budget: 5,
    max_per_action: 3,
    clamp: [0, 12],
    actions: ACTIONS,
    suspicion_clues: (src.clues || CLUES).map((c) => ({ ...c })),
    ending: src.ending,
    acts,
  };
}

async function main() {
  const checkOnly = process.argv.includes("--check");
  let bad = 0;
  const allRouteIds = new Map();
  for (const id of IDS) {
    const mod = await import(pathToFileURL(path.join(__dirname, "packs", `${id}.mjs`)).href);
    const pack = buildPack(mod.default);
    const v = validatePack(pack);
    if (!v.ok) {
      bad++;
      console.error(`[FAIL] ${id}: ${v.errors.map((e) => `${e.path} ${e.message}`).join("; ")}`);
      continue;
    }
    for (const act of pack.acts) {
      for (const r of act.routes) {
        if (allRouteIds.has(r.id)) {
          bad++;
          console.error(`[FAIL] 路线 id 重复：${r.id}（${allRouteIds.get(r.id)} 与 ${id}）`);
        }
        allRouteIds.set(r.id, id);
      }
    }
    const file = path.join(outDir, `${id}.json`);
    if (!checkOnly) fs.writeFileSync(file, JSON.stringify(pack, null, 2) + "\n", "utf8");
    console.log(`[OK] ${id} ${pack.acts.length} 幕 · 路线 ${pack.acts.reduce((n, a) => n + a.routes.length, 0)} 条 → ${path.relative(root, file)}`);
  }
  if (bad) process.exit(1);
  console.log(`[build_packs] 诸姓参数包共 ${allRouteIds.size} 条路线 id，全部合法且不重复`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
