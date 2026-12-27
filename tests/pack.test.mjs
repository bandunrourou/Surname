// T-012 / T-013：参数包校验、出处分级、零机制改动复用
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validatePack, loadPack, validateCond, SOURCE_TYPES } from "../src/pack.js";
import { Run } from "../src/run.js";
import { initialState, step, decay } from "../src/engine.js";
import { evaluateGates, resolveRoute } from "../src/gates.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pack = JSON.parse(fs.readFileSync(path.join(root, "data/surnames/chen.json"), "utf8"));
const clone = (o) => JSON.parse(JSON.stringify(o));

function deepFreeze(o) {
  if (o && typeof o === "object") {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

test("T-013 陈姓五幕权威参数：年份／倒计时／路线与 §10.4 一致", () => {
  const v = validatePack(pack);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(pack.meta.surname, "陈");
  assert.equal(pack.meta.default_surname, "chen");
  assert.deepEqual(pack.initial_state, {
    field: 2, trade: 1, office: 2, arms: 1, pop: 5, prest: 3, arch: 3, susp: 2, lean: null,
  });
  assert.equal(pack.budget, 5);
  assert.equal(pack.max_per_action, 3);
  assert.equal(pack.acts.length, 5);
  assert.deepEqual(pack.acts.map((a) => a.year), [-1046, 993, 1006, 1025, 1062]);
  assert.deepEqual(pack.acts.map((a) => a.cd), [4, 3, 3, 3, 4]);
  const expected = [
    [["受封定疆", "farm"], ["宛丘通商", "merchant"], ["入朝宾士", "official"]],
    [["以公守义", "archive"], ["暗许分灶", "farm"], ["结纳谋仕", "official"]],
    [["持法追田", "official"], ["武护庄界", "martial"], ["息讼让田", "merchant"]],
    [["外官置庄", "official"], ["固守祖庄", "farm"], ["书院取士", "archive"]],
    [["入闽开基", "merchant"], ["守义门旧庄", "farm"], ["分庄自立", "archive"]],
  ];
  pack.acts.forEach((act, i) => {
    assert.equal(act.period, i === 0 ? "shangzhou" : "songyuan");
    assert.equal(act.routes.length, 3);
    assert.deepEqual(act.routes.map((r) => [r.name, r.lean]), expected[i]);
    for (const r of act.routes) {
      assert.ok(r.min_text.length > 0 && r.outcome.length > 0);
    }
    assert.equal(act.season_events.length, act.cd);
    assert.ok(act.history.boundary.includes("史实边界"));
    assert.ok(act.history.quotes.length >= 2);
    assert.ok(act.history.sources.length >= 2);
  });
  // 15 条路线 id 唯一
  const ids = pack.acts.flatMap((a) => a.routes.map((r) => r.id));
  assert.equal(new Set(ids).size, 15);
});

test("T-013 出处分级：至公无私与 1006 讼案不得误标为《宋史·陈兢传》原文", () => {
  const act2 = pack.acts[1];
  const act3 = pack.acts[2];
  // 幕二：带「至公无私」的书证不得标为正史；全幕必须含谱载·待考
  const zhigongQuotes = act2.history.quotes.filter((q) => q.text.includes("至公无私"));
  assert.ok(zhigongQuotes.length >= 1);
  for (const q of zhigongQuotes) {
    assert.notEqual(q.source_type, "正史");
    assert.equal(q.source_type, "谱载·待考");
    assert.ok(!q.citation.includes("宋史·陈兢传") || !q.text.includes("至公无私"));
  }
  assert.ok(act2.history.sources.some((s) => s.source_type === "谱载·待考"));
  assert.ok(act2.history.sources.some((s) => s.source_type === "正史"));
  assert.ok(act2.history.boundary.includes("谱载·待考"));
  // 幕三：讼案书证均为奏状，不得引作《宋史》正史
  assert.ok(act3.history.quotes.every((q) => q.source_type === "奏状"));
  assert.ok(act3.history.quotes.every((q) => !q.citation.includes("宋史")));
  assert.ok(act3.history.quotes.some((q) => q.citation.includes("回义门累朝事迹状")));
  assert.ok(act3.history.boundary.includes("不见于《宋史·陈兢传》"));
  // 幕一：受封于陈，正史二证（《史记·陈杞世家》《汉书·地理志》）
  assert.deepEqual(new Set(pack.acts[0].history.quotes.map((q) => q.source_type)), new Set(["正史"]));
  assert.ok(pack.acts[0].history.quotes.some((q) => q.citation.includes("陈杞世家")));
  assert.ok(pack.acts[0].history.quotes.some((q) => q.citation.includes("地理志")));
  // 幕四：正史／奏状／一手文献／谱载·待考
  const act4types = new Set(pack.acts[3].history.sources.map((s) => s.source_type));
  for (const t of ["正史", "奏状", "一手文献", "谱载·待考"]) assert.ok(act4types.has(t), t);
  // 幕五：宋人方志＋谱载·待考
  assert.ok(pack.acts[4].history.quotes.some((q) => q.source_type === "宋人方志" && q.citation.includes("舆地纪胜")));
  assert.ok(pack.acts[4].history.quotes.some((q) => q.source_type === "谱载·待考"));
  // 所有 source_type 均合法
  for (const act of pack.acts) {
    for (const q of act.history.quotes) assert.ok(SOURCE_TYPES.includes(q.source_type));
    for (const s of act.history.sources) assert.ok(SOURCE_TYPES.includes(s.source_type));
    for (const q of act.history.quotes) assert.ok(q.text.trim() && q.citation.trim());
    for (const s of act.history.sources) assert.ok(s.title.trim() && s.volume.trim() && s.summary.trim());
  }
});

test("validatePack 拒绝非法 schema 与出处分级，均报 E-002", () => {
  const cases = [
    ["缺 history.sources", (p) => delete p.acts[0].history.sources],
    ["history.sources 为空", (p) => (p.acts[1].history.sources = [])],
    ["非法 source_type（书证）", (p) => (p.acts[0].history.quotes[0].source_type = "野史")],
    ["非法 source_type（出处）", (p) => (p.acts[0].history.sources[0].source_type = "传说")],
    ["书证缺 citation", (p) => (p.acts[0].history.quotes[1].citation = "")],
    ["边界缺史实边界", (p) => (p.acts[0].history.boundary = "此为虚构推演")],
    ["cond 字段不在白名单", (p) => (p.acts[0].routes[0].cond = { field: "gold", gte: 1 })],
    ["cond 操作符非法", (p) => (p.acts[0].routes[0].cond = { field: "field", gt: 4 })],
    ["cond 混入源码", (p) => (p.acts[0].routes[0].cond = { all: [{ field: "field", gte: 4 }], extra: "1" })],
    ["lean 非法", (p) => (p.acts[0].routes[0].lean = "magic")],
    ["失败结局缺失", (p) => delete p.acts[2].failure],
    ["倒计时非法", (p) => (p.acts[0].cd = 5)],
    ["线索含数字", (p) => (p.suspicion_clues[0].text = "需 3 日内答复")],
    ["线索区间不连续", (p) => (p.suspicion_clues[0].max = 1)],
    ["缺少来源包名", (p) => (p.meta.default_surname = "")],
    ["路线效果字段非法", (p) => (p.acts[0].routes[0].effect = { gold: 2 })],
    ["幕次重复", (p) => (p.acts[1].id = p.acts[0].id)],
    ["number 缺失", (p) => (p.initial_state.field = "2")],
  ];
  for (const [name, mutate] of cases) {
    const p = clone(pack);
    mutate(p);
    const v = validatePack(p);
    assert.equal(v.ok, false, name);
    assert.ok(v.errors.length >= 1, name);
    assert.ok(v.errors.every((e) => e.code === "E-002"), name);
    assert.ok(v.errors.every((e) => typeof e.path === "string" && e.path.length > 0), name);
  }
  // 条件校验器可单独调用
  const errs = validateCond({ any: [{ field: "trade", gte: 4 }, { field: "x", lte: 1 }] }, "routes[0].cond");
  assert.equal(errs.length, 1);
  assert.equal(errs[0].code, "E-002");
});

test("validatePack 为纯函数：不修改入参（冻结对象也可校验）", () => {
  const frozen = deepFreeze(clone(pack));
  const v = validatePack(frozen);
  assert.equal(v.ok, true);
  assert.equal(Object.isFrozen(frozen), true);
});

test("loadPack：同源加载成功、非相对路径／HTTP 失败／非法 JSON 报 E-001、schema 非法报 E-002", async () => {
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      assert.equal(url, "surnames/chen.json");
      return { ok: true, status: 200, json: async () => clone(pack) };
    };
    const loaded = await loadPack("surnames/chen.json");
    assert.equal(loaded.meta.id, "chen");

    await assert.rejects(() => loadPack("https://example.com/chen.json"), (e) => e.code === "E-001");
    await assert.rejects(() => loadPack("../surnames/chen.json"), (e) => e.code === "E-001");
    await assert.rejects(() => loadPack("//example.com/chen.json"), (e) => e.code === "E-001");

    globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    await assert.rejects(() => loadPack("surnames/missing.json"), (e) => e.code === "E-001");

    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError("bad json"); } });
    await assert.rejects(() => loadPack("surnames/chen.json"), (e) => e.code === "E-001");

    const bad = clone(pack);
    delete bad.acts[0].history.sources;
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => bad });
    await assert.rejects(() => loadPack("surnames/chen.json"), (e) => e.code === "E-002");
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("T-012 零机制改动复用：替换姓氏元信息与幕次名称后全流程照常运行", () => {
  // 模拟第二个姓氏参数包（仅替换参数文件，不改任何机制代码）
  const lin = clone(pack);
  lin.meta.id = "lin";
  lin.meta.surname = "林";
  lin.meta.default_surname = "lin";
  lin.meta.title = "林姓试跑包";
  lin.acts[0].title = "幕一 · 林氏岁歉";
  lin.acts[0].routes[0].id = "lin_shoucheng";
  lin.acts[4].routes[0].id = "lin_rumin";
  const v = validatePack(lin);
  assert.equal(v.ok, true, JSON.stringify(v.errors));

  // 使用与机制无关的随机策略跑通完整流程（引擎／门槛／流程代码零改动）
  const allocs = [
    { t: 1, b: 1, o: 0, w: 3 }, { t: 3, b: 1, o: 1, w: 0 }, { t: 1, b: 1, o: 1, w: 2 }, { t: 3, b: 1, o: 1, w: 0 },
    { t: 2, b: 0, o: 2, w: 1 }, { t: 1, b: 1, o: 1, w: 2 }, { t: 1, b: 2, o: 0, w: 2 },
    { t: 1, b: 1, o: 1, w: 2 }, { t: 2, b: 0, o: 3, w: 0 }, { t: 0, b: 2, o: 1, w: 2 },
    { t: 3, b: 0, o: 0, w: 2 }, { t: 1, b: 0, o: 1, w: 3 }, { t: 0, b: 0, o: 2, w: 3 },
    { t: 0, b: 3, o: 2, w: 0 }, { t: 1, b: 3, o: 0, w: 1 }, { t: 3, b: 1, o: 1, w: 0 }, { t: 0, b: 0, o: 2, w: 3 },
  ];
  const run = new Run(lin);
  let k = 0;
  let guard = 0;
  while (!run.finished && guard++ < 100) {
    if (run.phase === "planning") {
      run.advance(allocs[k++]);
    } else if (run.phase === "choosing") {
      // 用陈姓通关计划中对应的路线名索引（lin 仅改了少数 id，其余沿用）
      const picks = ["chen_wanqiu_farm", "anxu_fenzao", "wuhu_zhuangjie", "gushou_zuzhuang", "fenzhuang_zili"];
      const want = picks[run.actIdx];
      const r = run.eligible.find((x) => x.id === want || x.id === "lin_shoucheng" || x.id === "lin_rumin");
      run.choose(r ? r.id : run.eligible[0].id);
    } else if (run.phase === "scroll") {
      run.concludeScroll();
    }
  }
  assert.equal(run.finished, true);
  assert.equal(run.outcome, "success");
  assert.equal(run.unlocked, 5);
  assert.equal(run.pack.meta.id, "lin");
  // 直接调用纯函数亦可，不依赖 packId
  const s = initialState(lin);
  const n = step(s, { t: 3, b: 1, o: 1, w: 0 }, 0, lin.acts[0]).next;
  const rolled = decay(n);
  assert.equal(rolled.field, n.field - 1);
  assert.equal(typeof evaluateGates, "function");
  assert.equal(typeof resolveRoute, "function");
});

test("R-019 八姓参数包：schema 合法、105 条路线 id 全局唯一、年代与图集自洽", async () => {
  const { periodForYear } = await import("../src/map.js");
  const { SOURCE_TYPES: ST } = await import("../src/pack.js");
  const ids = ["chen", "wang", "li", "zhang", "liu", "huang", "lin", "zheng"];
  const allRoutes = new Set();
  const seenYears = {};
  for (const id of ids) {
    const p = JSON.parse(fs.readFileSync(path.join(root, "data/surnames", `${id}.json`), "utf8"));
    const v = validatePack(p);
    assert.equal(v.ok, true, `${id}: ${JSON.stringify(v.errors)}`);
    assert.equal(p.meta.id, id);
    assert.equal(p.meta.default_surname, id);
    assert.ok(p.meta.title && p.meta.era && p.meta.place, `${id} 缺 meta 标题/年代/本贯`);
    assert.equal(p.acts.length, 5, `${id} 须五幕`);
    assert.deepEqual(p.meta.anchorRange, [p.acts[0].year, p.acts[4].year], `${id} anchorRange 须等于首末幕年份`);
    let prev = -Infinity;
    for (const [i, a] of p.acts.entries()) {
      assert.ok(Number.isInteger(a.year) && a.year > prev, `${id} 幕${i + 1} 年份须递增`);
      prev = a.year;
      assert.equal(a.period, periodForYear(a.year), `${id} 幕${i + 1} 时期与年份不符`);
      assert.equal(a.cd, a.season_events.length, `${id} 幕${i + 1} 倒计时与岁事数不符`);
      assert.ok(a.cd === 3 || a.cd === 4);
      assert.equal(a.routes.length, 3, `${id} 幕${i + 1} 须三路线`);
      for (const r of a.routes) {
        assert.ok(!allRoutes.has(r.id), `路线 id 重复：${r.id}`);
        allRoutes.add(r.id);
        assert.ok(r.name && r.min_text && r.outcome && r.cond && r.effect, `${r.id} 内容不全`);
      }
      // 出处分级：分级在枚举内；书证分级须在出处表出现；原文与出处齐备
      assert.ok(a.history.narrative.length >= 40, `${id} 幕${i + 1} 史实钩沉过短`);
      assert.match(a.history.boundary, /史实边界/, `${id} 幕${i + 1} 缺史实边界`);
      assert.ok(a.history.quotes.length >= 1 && a.history.sources.length >= 1);
      const srcTypes = new Set(a.history.sources.map((s) => s.source_type));
      for (const q of a.history.quotes) {
        assert.ok(ST.includes(q.source_type), `${id} 幕${i + 1} 书证分级非法：${q.source_type}`);
        assert.ok(q.text && q.citation, `${id} 幕${i + 1} 书证缺原文或出处`);
        assert.ok(srcTypes.has(q.source_type), `${id} 幕${i + 1} 书证分级 ${q.source_type} 未列于出处表`);
      }
      for (const s of a.history.sources) {
        assert.ok(ST.includes(s.source_type), `${id} 幕${i + 1} 出处分级非法：${s.source_type}`);
        if (s.source_type !== "谱载·待考") assert.ok(/《|卷/.test(s.title + (s.volume || "")), `${id} 幕${i + 1} 非谱载出处须有书名或卷次`);
      }
      // 人物须在图集中
      const atlasFile = path.join(root, "assets/periods", a.period, "characters.json");
      const atlas = JSON.parse(fs.readFileSync(atlasFile, "utf8"));
      const chars = atlas.characters || {};
      const charIds = new Set(Array.isArray(chars) ? chars.map((c) => c.id) : Object.keys(chars));
      for (const f of a.figures) {
        const cid = typeof f === "string" ? f : f.id;
        assert.ok(charIds.has(cid), `${id} 幕${i + 1} 人物 ${cid} 不见于 ${a.period} 图集`);
      }
      assert.ok(a.failure && a.failure.title && a.failure.outcome, `${id} 幕${i + 1} 缺失败卷轴`);
    }
    // 迁徙线声明（七姓）：路线在包内存在
    if (p.meta.migration) {
      const all = new Set(p.acts.flatMap((a) => a.routes.map((r) => r.id)));
      assert.ok(all.has(p.meta.migration.route), `${id} migration.route 不存在`);
      for (const s of p.meta.migration.stay) assert.ok(all.has(s), `${id} migration.stay 不存在：${s}`);
    }
    assert.ok(p.ending && p.ending.title && p.ending.text, `${id} 缺终局文案`);
  }
  assert.equal(allRoutes.size, 8 * 15, "八姓共 120 条路线 id 须全局唯一");
});

test("R-023 林姓参数包重构：时间跨度超过 1000 年，选取五个重要历史节点且断代自洽", () => {
  const lin = JSON.parse(fs.readFileSync(path.join(root, "data/surnames/lin.json"), "utf8"));
  assert.equal(lin.meta.id, "lin");
  assert.equal(lin.meta.surname, "林");
  assert.equal(lin.acts.length, 5);
  assert.deepEqual(lin.acts.map((a) => a.year), [-1046, 325, 1123, 1492, 1564]);
  const span = lin.meta.anchorRange[1] - lin.meta.anchorRange[0];
  assert.ok(span > 1500, `林姓时间跨度应超过 1500 年，实际 ${span} 年`);
  assert.deepEqual(lin.meta.anchorRange, [-1046, 1564]);
  assert.deepEqual(lin.acts.map((a) => a.period), ["shangzhou", "weijin", "songyuan", "ming", "ming"]);
  // 首尾两幕与新增明幕的关键史事要素
  assert.match(lin.acts[0].title, /长林受姓/);
  assert.match(lin.acts[1].title, /晋安开闽/);
  assert.match(lin.acts[2].title, /顺济/);
  assert.match(lin.acts[3].history.narrative, /林俊/);
  assert.match(lin.acts[3].history.quotes.map((q) => q.text).join(""), /工役浩繁/);
  assert.match(lin.acts[4].history.narrative, /林润/);
  assert.match(lin.acts[4].history.quotes.map((q) => q.text).join(""), /乞早正刑章，以绝祸本/);
  for (const a of [lin.acts[3], lin.acts[4]]) {
    for (const q of a.history.quotes) assert.equal(q.source_type, "正史");
  }
});
