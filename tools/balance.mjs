#!/usr/bin/env node
// M-08 平衡性蒙特卡洛回归：随机分配 + 随机择达标路线，统计 15 条路线可达率与各幕失败率
// 用法：node tools/balance.mjs [--samples 200000] [--seed 20261226] [--pack web/data/surnames/chen.json] [--json]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validatePack } from "../web/src/pack.js";
import { initialState, step, decay, enumerateAllocs } from "../web/src/engine.js";
import { evaluateGates, resolveRoute } from "../web/src/gates.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

function parseArgs(argv) {
  const out = {
    samples: 200000,
    seed: 20261226,
    pack: path.join(root, "web/data/surnames/chen.json"),
    json: false,
    minFail: 0.02,
    maxFail: 0.3,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    const next = argv[i + 1];
    if (a === "--samples") (out.samples = Number(next)), i++;
    else if (a === "--seed") (out.seed = Number(next)), i++;
    else if (a === "--pack") (out.pack = path.resolve(next)), i++;
    else if (a === "--min-fail") (out.minFail = Number(next)), i++;
    else if (a === "--max-fail") (out.maxFail = Number(next)), i++;
    else if (a === "--json") out.json = true;
    else if (a === "--help" || a === "-h") {
      console.log("用法：node tools/balance.mjs [--samples 200000] [--seed 20261226] [--pack <json>] [--json]");
      process.exit(0);
    }
  }
  if (!Number.isInteger(out.samples) || out.samples <= 0) throw new Error("--samples 须为正整数");
  if (!Number.isInteger(out.seed)) throw new Error("--seed 须为整数");
  return out;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function runBalance(pack, { samples = 200000, seed = 20261226 } = {}) {
  const v = validatePack(pack);
  if (!v.ok) throw new Error(`参数包非法：${v.errors[0].path} ${v.errors[0].message}`);
  const acts = pack.acts;
  const allocs = enumerateAllocs(pack.budget, pack.max_per_action);
  const rand = mulberry32(seed);
  const nAlloc = allocs.length;

  const reached = new Array(acts.length).fill(0);
  const failedAt = new Array(acts.length).fill(0);
  const routeHits = {};
  for (const act of acts) for (const r of act.routes) routeHits[r.id] = 0;
  const leanHits = {};
  let success = 0;
  const endingRoutes = {};

  for (let s = 0; s < samples; s++) {
    let state = initialState(pack);
    let failed = false;
    for (let ai = 0; ai < acts.length; ai++) {
      const act = acts[ai];
      reached[ai]++;
      for (let yi = 0; yi < act.cd; yi++) {
        const alloc = allocs[Math.floor(rand() * nAlloc)];
        state = step(state, alloc, yi, act).next;
      }
      const eligible = evaluateGates(state, act);
      if (eligible.length === 0) {
        failedAt[ai]++;
        failed = true;
        break;
      }
      const route = eligible[Math.floor(rand() * eligible.length)];
      routeHits[route.id]++;
      leanHits[route.lean] = (leanHits[route.lean] || 0) + 1;
      if (ai === acts.length - 1) {
        endingRoutes[route.id] = (endingRoutes[route.id] || 0) + 1;
      }
      state = resolveRoute(state, route.id, act);
      if (ai < acts.length - 1) state = decay(state);
    }
    if (!failed) success++;
  }

  const actStats = acts.map((act, i) => {
    const allFail = failedAt[i] / samples;
    const condFail = reached[i] > 0 ? failedAt[i] / reached[i] : 0;
    return {
      index: i + 1,
      id: act.id,
      title: act.title,
      year: act.year,
      cd: act.cd,
      reached: reached[i],
      failed: failedAt[i],
      failRateAll: allFail,
      failRate: condFail,
    };
  });
  const totalRoutes = Object.keys(routeHits).length;
  const reachedRoutes = Object.values(routeHits).filter((n) => n > 0).length;
  const minRoute = Math.min(...Object.values(routeHits));
  return {
    samples,
    seed,
    packId: pack.meta.id,
    budget: pack.budget,
    maxPerAction: pack.max_per_action,
    allocCount: nAlloc,
    success,
    successRate: success / samples,
    totalFailRate: 1 - success / samples,
    actStats,
    routeHits,
    totalRoutes,
    reachedRoutes,
    minRoute,
    leanHits,
    endingRoutes,
  };
}

function main() {
  const args = parseArgs(process.argv);
  const pack = JSON.parse(fs.readFileSync(args.pack, "utf8"));
  const t0 = Date.now();
  const res = runBalance(pack, { samples: args.samples, seed: args.seed });
  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);

  if (args.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`《寻姓：九州迁徙录》平衡性回归 · 参数包 ${res.packId} · ${res.samples} 样本 · seed ${res.seed} · 耗时 ${elapsed}s`);
    console.log(`合法分配 ${res.allocCount} 种（budget=${res.budget}, max=${res.maxPerAction}） · 通关率 ${(res.successRate * 100).toFixed(2)}% · 总失败率 ${(res.totalFailRate * 100).toFixed(2)}%`);
    console.log("");
    console.log("幕次                年份   倒计时  到达样本   失败样本   到达中失败率  占全样本（门禁口径）");
    for (const s of res.actStats) {
      console.log(
        `${String(s.index).padEnd(2, " ")} ${s.title.padEnd(14, " ")} ${String(s.year).padEnd(5)} ${String(s.cd).padEnd(7)} ${String(s.reached).padStart(8)} ${String(s.failed).padStart(10)} ${(s.failRate * 100).toFixed(2).padStart(11)}% ${(s.failRateAll * 100).toFixed(2).padStart(10)}%`
      );
    }
    console.log("");
    console.log("路线命中次数：");
    for (const [id, n] of Object.entries(res.routeHits)) {
      console.log(`  ${id.padEnd(24, " ")} ${String(n).padStart(8)} 次`);
    }
  }

  const problems = [];
  if (res.reachedRoutes !== res.totalRoutes) {
    const missing = Object.entries(res.routeHits).filter(([, n]) => n === 0).map(([id]) => id);
    problems.push(`有路线未被命中：${missing.join(", ")}`);
  }
  for (const s of res.actStats) {
    // 门禁口径与 §10.4 平衡性基线（8.5/11.4/2.2/14.4/25.2）一致：各幕失败样本占总样本比例
    if (s.failRateAll < args.minFail || s.failRateAll > args.maxFail) {
      problems.push(`幕${s.index} 失败率 ${(s.failRateAll * 100).toFixed(2)}% 超出 [${args.minFail * 100}%, ${args.maxFail * 100}%] 门禁`);
    }
  }
  if (problems.length) {
    console.error("\nFAIL：\n- " + problems.join("\n- "));
    process.exit(1);
  }
  console.log(`\nPASS：${res.reachedRoutes}/${res.totalRoutes} 条路线全部可达；各幕条件失败率均在 [${args.minFail * 100}%, ${args.maxFail * 100}%] 门禁内（耗时 ${elapsed}s）。`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
