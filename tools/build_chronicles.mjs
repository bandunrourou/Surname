#!/usr/bin/env node
// 长跨度独立史志档案编译器：把 tools/chronicles/<id>.mjs 编译为 data/chronicles/<id>.json
// 复用 build_packs.mjs 的 ACTIONS / INITIAL_STATE / CLUES / GATES / buildPack，复用同一套机制
// 用法：
//   node tools/build_chronicles.mjs          # 编译所有源稿（门槛偏移取 deltas.json）
//   node tools/build_chronicles.mjs --tune   # 自动搜索逐幕门槛偏移写入 deltas.json，再编译
//   node tools/build_chronicles.mjs --check  # 只校验不写
//   node tools/build_chronicles.mjs --tune-new     # 仅对未调参的新姓自动搜索门槛并编译
//   node tools/build_chronicles.mjs --refine       # 在既有参数上精调边际幕门槛
//   node tools/build_chronicles.mjs --only=<id,..> # 只编译指定姓（保留其余调参值）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildPack } from "./build_packs.mjs";
import { validatePack } from "../src/pack.js";
import { runBalance } from "./balance.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const srcDir = path.join(root, "tools/chronicles");
const outDir = path.join(root, "data/chronicles");
const deltaFile = path.join(srcDir, "deltas.json");
const checkOnly = process.argv.includes("--check");
const tune = process.argv.includes("--tune");
const refine = process.argv.includes("--refine");
const tuneNew = process.argv.includes("--tune-new");
const onlyArg = process.argv.find((x) => x.startsWith("--only="));
const only = onlyArg ? new Set(onlyArg.slice(7).split(",").filter(Boolean)) : null;
if (!checkOnly) fs.mkdirSync(outDir, { recursive: true });

const IDS = fs.readdirSync(srcDir).filter((f) => f.endsWith(".mjs")).map((f) => f.slice(0, -4)).sort()
  .filter((id) => !only || only.has(id));

function scaleCond(cond, delta) {
  if (cond.all) return { all: cond.all.map((c) => scaleCond(c, delta)) };
  if (cond.any) return { any: cond.any.map((c) => scaleCond(c, delta)) };
  const out = { ...cond };
  if (typeof out.gte === "number") out.gte = Math.min(12, out.gte + delta);
  if (typeof out.lte === "number") out.lte = Math.max(0, out.lte - delta);
  return out;
}
function scaleMinText(text, delta) {
  return text.replace(/([≥≤])\s*(\d+)/g, (m, op, n) => {
    const v = Number(n);
    return `${op} ${op === "≥" ? Math.min(12, v + delta) : Math.max(0, v - delta)}`;
  });
}
// 调参编码：v = (d + 3) + 10 * f（d 为门槛偏移 -3..8，f 为复合门槛强度 0..3）
function makePack(src, tune = []) {
  const acts = src.acts.map((a) => {
    if (a.seasons.length !== 3 && a.seasons.length !== 4) throw new Error(`${src.meta.id} 岁事条数非法：${a.seasons.length}`);
    return { ...a, cd: a.seasons.length };
  });
  const pack = buildPack({ ...src, acts });
  const localSeen = new Set();
  pack.acts.forEach((a, i) => {
    const v = tune[i] !== undefined ? tune[i] : 3;
    const d = (v % 10) - 3;
    const f = Math.floor(v / 10);
    a.routes.forEach((r) => {
      if (d) {
        r.cond = scaleCond(r.cond, d);
        r.min_text = scaleMinText(r.min_text, d);
      }
      if (f) {
        // 长线后段族力普遍饱和，追加「谱牒／丁口／忌惮」复合门槛以维持条件失败率
        const extra = [
          { field: "arch", gte: 12, label: "谱牒 ≥ 12" },
          { field: "pop", gte: 12, label: "丁口 ≥ 12" },
          { field: "susp", lte: 0, label: "忌惮 ≤ 0" },
        ].slice(0, f);
        r.cond = { all: [...(r.cond.all ? r.cond.all : [r.cond]), ...extra.map(({ field, gte, lte }) => ({ field, ...(gte !== undefined ? { gte } : { lte }) }))] };
        r.min_text += extra.map((x) => "、" + x.label).join("");
      }
      if (localSeen.has(r.id)) r.id = `${r.id}_m${i + 1}`;
      localSeen.add(r.id);
    });
  });
  // 同步迁徙线声明：若所引路线因重名被补幕次后缀，指向实际存在的那条
  const finalIds = new Set(pack.acts.flatMap((a) => a.routes.map((r) => r.id)));
  const mig = pack.meta.migration;
  if (mig) {
    const fix = (x) => {
      if (!x || finalIds.has(x)) return x;
      return pack.acts.map((_, i) => `${x}_m${i + 1}`).find((c) => finalIds.has(c)) || x;
    };
    mig.route = fix(mig.route);
    if (!finalIds.has(mig.route)) mig.route = pack.acts[pack.acts.length - 1].routes[0].id;
    mig.stay = (mig.stay || []).map(fix).filter((x) => finalIds.has(x) && x !== mig.route);
    if (!mig.stay.length) mig.stay = [pack.acts[0].routes[0].id].filter((x) => x !== mig.route);
  }
  return pack;
}
function tuneDeltas(id, src) {
  let tune = new Array(src.acts.length).fill(3);
  for (let round = 0; round < 45; round++) {
    const res = runBalance(makePack(src, tune), { samples: 15000, seed: 20261226 });
    let changed = false;
    res.actStats.forEach((s, i) => {
      const d = (tune[i] % 10) - 3, f = Math.floor(tune[i] / 10);
      // 断流约束：单幕到达中失败率不得超过 25%，避免后幕无样本
      if (s.failRate > 0.25 && (f > 0 || d > -3)) {
        tune[i] -= f > 0 ? 10 : 1;
        changed = true;
        return;
      }
      // 目标带 2.2%–4.2%：使 19 幕累计到达率足以支撑后段每幕 ≥2%
      if (s.failRateAll < 0.022) {
        if (d < 8) { tune[i] += 1; changed = true; }
        else if (f < 3) { tune[i] += 10; changed = true; }
      } else if (s.failRateAll > 0.042) {
        if (f > 0) { tune[i] -= 10; changed = true; }
        else if (d > -3) { tune[i] -= 1; changed = true; }
      }
    });
    if (!changed) break;
  }
  return tune;
}

function refineDeltas(id, src, initial) {
  let tune = [...initial];
  for (let round = 0; round < 5; round++) {
    const res = runBalance(makePack(src, tune), { samples: 100000, seed: 20261226 });
    let changed = false;
    res.actStats.forEach((s, i) => {
      const d = (tune[i] % 10) - 3, f = Math.floor(tune[i] / 10);
      if (s.failRate > 0.25 && (f > 0 || d > -3)) { tune[i] -= f > 0 ? 10 : 1; changed = true; }
      else if (s.failRateAll < 0.022) {
        if (d < 8) { tune[i] += 1; changed = true; }
        else if (f < 3) { tune[i] += 10; changed = true; }
      } else if (s.failRateAll > 0.045) {
        if (f > 0) { tune[i] -= 10; changed = true; }
        else if (d > -3) { tune[i] -= 1; changed = true; }
      }
    });
    if (!changed) break;
  }
  return tune;
}

const stored = fs.existsSync(deltaFile) ? JSON.parse(fs.readFileSync(deltaFile, "utf8")) : {};
const allRoutes = new Set();
let totalActs = 0;
const newDeltas = (tune || refine || tuneNew || only) ? { ...stored } : null;

for (const id of IDS) {
  const src = (await import(pathToFileURL(path.join(srcDir, `${id}.mjs`)).href)).default;
  if (src.meta.id !== id) throw new Error(`${id} 源稿 meta.id 不符`);
  const hasStored = Array.isArray(stored[id]) && stored[id].length === src.acts.length;
  const init = hasStored ? stored[id] : new Array(src.acts.length).fill(3);
  const deltas = tune ? tuneDeltas(id, src) : refine ? refineDeltas(id, src, init)
    : tuneNew && !hasStored ? tuneDeltas(id, src) : init;
  if (newDeltas) newDeltas[id] = deltas;
  const pack = makePack(src, deltas);
  pack.lineage = src.lineage;
  pack.meta.chronicle = true;
  pack.meta.spanYears = pack.acts[pack.acts.length - 1].year - pack.acts[0].year;
  const v = validatePack(pack);
  if (!v.ok) throw new Error(`${id} validatePack 失败：${JSON.stringify(v.errors.slice(0, 5))}`);
  if (pack.acts.length < 6) throw new Error(`${id} 关卡不足 6 幕：${pack.acts.length}`);
  if (pack.meta.spanYears < 1500) throw new Error(`${id} 史事跨度不足 1500 年：${pack.meta.spanYears}`);
  for (const a of pack.acts) {
    for (const r of a.routes) {
      if (allRoutes.has(r.id)) throw new Error(`路线 id 重复：${r.id}`);
      allRoutes.add(r.id);
    }
  }
  totalActs += pack.acts.length;
  if (!checkOnly) {
    const out = path.join(outDir, `${id}.json`);
    fs.writeFileSync(out, JSON.stringify(pack, null, 2) + "\n", "utf8");
    console.log(`[OK] ${id} ${pack.acts.length} 幕 · 跨度 ${pack.meta.spanYears} 年 · 路线 ${pack.acts.length * 3} 条 → ${path.relative(root, out)}`);
  } else {
    console.log(`[CHECK] ${id} ${pack.acts.length} 幕 · 跨度 ${pack.meta.spanYears} 年 · 路线 ${pack.acts.length * 3} 条`);
  }
}
if (newDeltas) fs.writeFileSync(deltaFile, JSON.stringify(newDeltas, null, 2) + "\n", "utf8");
console.log(`长跨度档案共 ${IDS.length} 姓、${totalActs} 幕、${allRoutes.size} 条路线，全部通过 schema 与唯一性校验`);
