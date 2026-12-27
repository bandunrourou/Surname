// T-006 / T-007：门槛判定、择路、失败判定与条件 DSL
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { evalCond, evaluateGates, resolveRoute, explainRoute, findRoute } from "../src/gates.js";
import { initialState } from "../src/engine.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pack = JSON.parse(fs.readFileSync(path.join(root, "data/surnames/chen.json"), "utf8"));
const act1 = pack.acts[0];
const act5 = pack.acts[4];

function mkState(over = {}) {
  return { ...initialState(pack), ...over };
}

test("条件 DSL 白名单：all/any/gte/lte/eq，未知字段抛 E-002", () => {
  const s = mkState({ field: 6, trade: 4, office: 7, susp: 9 });
  assert.equal(evalCond({ all: [{ field: "field", gte: 6 }, { field: "trade", gte: 4 }] }, s), true);
  assert.equal(evalCond({ all: [{ field: "field", gte: 7 }, { field: "trade", gte: 4 }] }, s), false);
  assert.equal(evalCond({ any: [{ field: "trade", gte: 9 }, { field: "office", gte: 7 }] }, s), true);
  assert.equal(evalCond({ any: [{ field: "trade", gte: 9 }, { field: "office", gte: 8 }] }, s), false);
  assert.equal(evalCond({ field: "susp", lte: 9 }, s), true);
  assert.equal(evalCond({ field: "susp", lte: 8 }, s), false);
  assert.equal(evalCond({ field: "office", eq: 7 }, s), true);
  assert.equal(evalCond({ field: "office", eq: 6 }, s), false);
  assert.throws(() => evalCond({ field: "gold", gte: 1 }, s), (e) => e.code === "E-002");
  assert.throws(() => evalCond({ field: "field" }, s), (e) => e.code === "E-002");
  assert.throws(() => evalCond({ all: [{ field: "field", gte: 1 }], extra: 1 }, s), (e) => e.code === "E-002");
  assert.throws(() => evalCond({ nope: [] }, s), (e) => e.code === "E-002");
  assert.throws(() => evalCond(null, s), (e) => e.code === "E-002");
});

test("T-007 幕一门槛边界：田≥4 / 商≥4 / 官≥4，仅展示达标路线", () => {
  // 恰好临界
  assert.deepEqual(evaluateGates(mkState({ field: 4, trade: 1, office: 2 }), act1).map((r) => r.id), ["chen_wanqiu_farm"]);
  assert.deepEqual(evaluateGates(mkState({ field: 2, trade: 4, office: 2 }), act1).map((r) => r.id), ["chen_wanqiu_merchant"]);
  assert.deepEqual(evaluateGates(mkState({ field: 2, trade: 1, office: 4 }), act1).map((r) => r.id), ["chen_wanqiu_official"]);
  // 差一点全部不达标
  assert.deepEqual(evaluateGates(mkState({ field: 3, trade: 3, office: 3 }), act1), []);
  // 多路同时达标则按声明顺序全部返回
  assert.deepEqual(
    evaluateGates(mkState({ field: 4, trade: 4, office: 4 }), act1).map((r) => r.id),
    ["chen_wanqiu_farm", "chen_wanqiu_merchant", "chen_wanqiu_official"]
  );
});

test("T-007 幕五门槛边界：入闽开基 / 守义门旧庄（忌惮≤8）/ 分庄自立", () => {
  // 入闽开基：商≥8、武≥6、谱≥5、丁≥3
  const rumin = mkState({ field: 4, trade: 8, office: 2, arms: 6, pop: 3, arch: 5, susp: 2, prest: 3 });
  const idsR = evaluateGates(rumin, act5).map((r) => r.id);
  assert.ok(idsR.includes("rumin_kaiji"));
  // 任一条件差 1 即不可选
  assert.equal(evaluateGates({ ...rumin, trade: 7 }, act5).some((r) => r.id === "rumin_kaiji"), false);
  assert.equal(evaluateGates({ ...rumin, arms: 5 }, act5).some((r) => r.id === "rumin_kaiji"), false);
  assert.equal(evaluateGates({ ...rumin, arch: 4 }, act5).some((r) => r.id === "rumin_kaiji"), false);
  assert.equal(evaluateGates({ ...rumin, pop: 2 }, act5).some((r) => r.id === "rumin_kaiji"), false);

  // 守义门旧庄：田≥7、官≥7、忌≤8、丁≥3
  const shou = mkState({ field: 7, office: 7, susp: 8, pop: 3, trade: 2, arms: 1, arch: 3 });
  assert.ok(evaluateGates(shou, act5).some((r) => r.id === "shouyimen_jiuzhuang"), "susp=8 应达标（≤8）");
  assert.equal(
    evaluateGates({ ...shou, susp: 9 }, act5).some((r) => r.id === "shouyimen_jiuzhuang"),
    false,
    "susp=9 超出门槛"
  );
  assert.equal(evaluateGates({ ...shou, field: 6 }, act5).some((r) => r.id === "shouyimen_jiuzhuang"), false);
  assert.equal(evaluateGates({ ...shou, office: 6 }, act5).some((r) => r.id === "shouyimen_jiuzhuang"), false);
  assert.equal(evaluateGates({ ...shou, pop: 2 }, act5).some((r) => r.id === "shouyimen_jiuzhuang"), false);

  // 分庄自立：田≥6 且 商≥6
  const zili = mkState({ field: 6, trade: 6, office: 3, arms: 1, pop: 3, arch: 3, susp: 2 });
  assert.deepEqual(evaluateGates(zili, act5).map((r) => r.id), ["fenzhuang_zili"]);
  assert.deepEqual(evaluateGates({ ...zili, field: 5 }, act5), []);

  // 全不达标 → 空数组（本支除名）
  assert.deepEqual(evaluateGates(mkState({ field: 2, trade: 1, office: 2, arms: 1, pop: 2, arch: 1, susp: 9 }), act5), []);
});

test("resolveRoute 应用效果与族运倾向；非法路线抛 E-003 且不污染状态", () => {
  const s = mkState({ field: 4, trade: 1, office: 2, susp: 2, prest: 3 });
  const snap = JSON.parse(JSON.stringify(s));
  // 未达标路线
  assert.throws(() => resolveRoute(s, "chen_wanqiu_merchant", act1), (e) => e.code === "E-003");
  // 不存在路线
  assert.throws(() => resolveRoute(s, "no_such_route", act1), (e) => e.code === "E-003");
  // 达标路线：守成纳粟 → 望+1、忌−1、lean=farm
  const next = resolveRoute(s, "chen_wanqiu_farm", act1);
  assert.equal(next.prest, 4);
  assert.equal(next.susp, 1);
  assert.equal(next.lean, "farm");
  assert.equal(next.field, 4);
  assert.deepEqual(s, snap, "resolveRoute 不得修改入参");
  // 效果截断在 0..12
  const r = resolveRoute(mkState({ office: 4, susp: 12 }), "chen_wanqiu_official", act1);
  assert.equal(r.office, 5);
  assert.equal(r.susp, 12, "susp +1 后仍截断为 12");
  assert.equal(r.lean, "official");
  assert.equal(findRoute(act1, "chen_wanqiu_official").name, "入朝宾士");
  assert.equal(findRoute(act1, "missing"), null);
});

test("explainRoute 逐项给出达标情况（供族议面板）", () => {
  const s = mkState({ field: 7, trade: 5, office: 8, susp: 9, pop: 2 });
  const r5 = findRoute(act5, "shouyimen_jiuzhuang");
  const items = explainRoute(s, r5);
  const map = Object.fromEntries(items.map((it) => [it.field, it]));
  assert.equal(map.field.ok, true);
  assert.equal(map.office.ok, true);
  assert.equal(map.susp.ok, false);
  assert.equal(map.pop.ok, false);
  assert.match(map.field.need, /7/);
});

test("T-006 结算揭示的忌惮与状态机记录一致", () => {
  const s = mkState({ field: 5, trade: 2, office: 6, arms: 2, pop: 6, prest: 4, arch: 4, susp: 9 });
  const eligible = evaluateGates(s, act1);
  assert.equal(eligible.length, 2);
  const next = resolveRoute(s, "chen_wanqiu_farm", act1);
  assert.equal(next.susp, 8, "受封定疆使忌惮 9→8");
  assert.equal(next.prest, 5);
});
