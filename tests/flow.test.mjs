// T-001 / T-006 / T-009 / T-010 / T-011 / T-015 / T-016：五幕流程、卷轴、存档、考据
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Run, SNAPSHOT_VERSION } from "../web/src/run.js";
import { initialState } from "../web/src/engine.js";
import {
  renderHistory,
  renderBibliography,
  renderCodex,
  renderEnding,
  esc,
} from "../web/src/history.js";
import { createStorage, SAVE_KEY, LOG_KEY, SAVE_VERSION, MAX_LOG_ENTRIES } from "../web/src/storage.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pack = JSON.parse(fs.readFileSync(path.join(root, "web/data/surnames/chen.json"), "utf8"));
const clone = (o) => JSON.parse(JSON.stringify(o));

// 经搜索验证的固定通关计划（随机分配 + 随机择路搜索所得，可复现）
const WIN_PLAN = [
  { allocs: [{ t: 1, b: 1, o: 0, w: 3 }, { t: 3, b: 1, o: 1, w: 0 }, { t: 1, b: 1, o: 1, w: 2 }, { t: 3, b: 1, o: 1, w: 0 }], route: "shoucheng_nasu" },
  { allocs: [{ t: 2, b: 0, o: 2, w: 1 }, { t: 1, b: 1, o: 1, w: 2 }, { t: 1, b: 2, o: 0, w: 2 }], route: "anxu_fenzao" },
  { allocs: [{ t: 1, b: 1, o: 1, w: 2 }, { t: 2, b: 0, o: 3, w: 0 }, { t: 0, b: 2, o: 1, w: 2 }], route: "wuhu_zhuangjie" },
  { allocs: [{ t: 3, b: 0, o: 0, w: 2 }, { t: 1, b: 0, o: 1, w: 3 }, { t: 0, b: 0, o: 2, w: 3 }], route: "gushou_zuzhuang" },
  { allocs: [{ t: 0, b: 3, o: 2, w: 0 }, { t: 1, b: 3, o: 0, w: 1 }, { t: 3, b: 1, o: 1, w: 0 }, { t: 0, b: 0, o: 2, w: 3 }], route: "fenzhuang_zili" },
];
// 经枚举验证：四季均无法使任一门槛达标（田 0／商 1／官 3）
const FAIL_SEQ = [
  { t: 0, b: 0, o: 2, w: 3 },
  { t: 0, b: 0, o: 2, w: 3 },
  { t: 0, b: 1, o: 1, w: 3 },
  { t: 0, b: 2, o: 0, w: 3 },
];

function makeMem() {
  const m = new Map();
  return {
    map: m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

/** 校验史实钩沉四块内容齐全、条数与参数包一致 */
function assertScrollComplete(html, act, { failed = false } = {}) {
  for (const section of ["outcome", "narrative", "quotes", "sources", "boundary"]) {
    const re = new RegExp(`data-section="${section}"`);
    assert.match(html, re, `缺少 ${section} 区块`);
  }
  assert.match(html, /data-history="1"/);
  assert.equal(html.includes('data-outcome="failed"'), failed);
  assert.equal(html.includes('data-outcome="routed"'), !failed);
  // 原文书证条数与出处表条数一致
  const quoteCount = (html.match(/data-quote="/g) || []).length;
  const sourceCount = (html.match(/<tr data-source="/g) || []).length;
  assert.equal(quoteCount, act.history.quotes.length);
  assert.equal(sourceCount, act.history.sources.length);
  // 每条书证含分级与卷次出处
  for (const q of act.history.quotes) {
    assert.ok(html.includes(esc(q.citation)), "书证缺出处");
    assert.ok(html.includes(`data-source-type="${esc(q.source_type)}"`), "书证缺分级");
    assert.ok(q.source_type.length > 0 && q.citation.length > 0);
  }
  assert.ok(html.includes(esc(act.history.narrative)), "缺白话史实");
  assert.ok(html.includes(esc(act.history.boundary)), "缺史实边界");
  assert.ok(html.includes("史实边界"));
  if (failed) {
    assert.ok(html.includes(esc(act.failure.outcome)));
    assert.ok(html.includes(esc(act.failure.title)));
  }
}

test("T-001 倒计时驱动：幕一 4 季，第 4 季末才触发判定，年份不可改写", () => {
  const run = new Run(pack);
  assert.equal(run.actIdx, 0);
  assert.equal(run.act.year, 990);
  assert.equal(run.act.cd, 4);
  assert.equal(run.left, 4);
  assert.equal(run.phase, "planning");
  const alloc = { t: 3, b: 2, o: 0, w: 0 };
  for (let i = 0; i < 3; i++) {
    const res = run.advance(alloc);
    assert.equal(run.left, 3 - i);
    assert.equal(res.phase, "planning");
    assert.equal(run.phase, "planning");
    assert.equal(run.actIdx, 0);
    assert.equal(run.act.year, 990);
    assert.equal(run.chosen, null);
  }
  const last = run.advance(alloc);
  assert.equal(run.left, 0);
  assert.equal(last.phase, "choosing");
  assert.equal(run.phase, "choosing");
  assert.equal(run.actIdx, 0);
  assert.equal(run.act.year, 990, "倒计时归零不得改变史实锚点年份");
  assert.deepEqual(run.act.event, pack.acts[0].event);
  assert.ok(run.eligible.length > 0);
  assert.ok(run.eligible.every((r) => pack.acts[0].routes.some((x) => x.id === r.id)));
  // 归零后不可再推演
  assert.throws(() => run.advance(alloc), (e) => e.code === "E-005");
});

test("T-001 各幕倒计时季数与参数包一致，未归零前不判定", () => {
  for (const act of pack.acts) {
    const run = new Run(pack);
    run.actIdx = pack.acts.indexOf(act);
    run.left = act.cd;
    run.seasonIndex = 0;
    run.state = initialState(pack);
    run.phase = "planning";
    const alloc = { t: 3, b: 1, o: 1, w: 0 };
    for (let i = 1; i <= act.cd; i++) {
      run.advance(alloc);
      if (i < act.cd) {
        assert.equal(run.left, act.cd - i);
        assert.equal(run.phase, "planning");
        assert.equal(run.eligible.length, 0);
      } else {
        assert.equal(run.left, 0);
        assert.ok(run.phase === "choosing" || run.phase === "scroll");
      }
    }
  }
});

test("T-001/T-010/T-011 五幕通关：每幕结算卷轴齐全、忌惮揭示一致、终局书目完整", () => {
  const run = new Run(pack);
  const scrolls = [];
  let prevAfterRoute = null;
  for (let ai = 0; ai < pack.acts.length; ai++) {
    const plan = WIN_PLAN[ai];
    assert.equal(run.actIdx, ai);
    assert.equal(run.phase, "planning");
    assert.equal(run.left, pack.acts[ai].cd);
    if (prevAfterRoute) {
      // 进入下一幕前经过幕间世易损耗
      const expect = { ...prevAfterRoute };
      for (const f of ["field", "trade", "office", "arms", "pop"]) expect[f] = Math.max(0, expect[f] - 1);
      expect.prest = prevAfterRoute.prest;
      expect.arch = prevAfterRoute.arch;
      expect.susp = prevAfterRoute.susp;
      expect.lean = prevAfterRoute.lean;
      assert.deepEqual(run.state, expect, `幕${ai + 1}起始状态应为上一幕择路后经世易损耗`);
    }
    for (const a of plan.allocs) run.advance(a);
    assert.equal(run.left, 0);
    assert.equal(run.phase, "choosing", `幕${ai + 1}应进入择路`);
    const eligibleIds = run.eligible.map((r) => r.id);
    assert.ok(eligibleIds.includes(plan.route), `幕${ai + 1} 路线 ${plan.route} 应达标，实际可选：${eligibleIds.join(",")}`);
    // 择路前不显示未达标路线：Run 只暴露达标集合
    for (const r of pack.acts[ai].routes) {
      if (!eligibleIds.includes(r.id)) assert.ok(!run.eligible.some((x) => x.id === r.id));
    }
    run.choose(plan.route);
    assert.equal(run.phase, "scroll");
    assert.equal(run.chosen.id, plan.route);
    const html = renderHistory(run.act, run.chosen, run.state, { clues: pack.suspicion_clues });
    assertScrollComplete(html, run.act);
    // T-006 结算卷轴揭示忌惮真实数值且与状态机一致
    const m = html.match(/data-reveal="susp">(\d+)</);
    assert.ok(m, "卷轴缺少忌惮数值揭示");
    assert.equal(Number(m[1]), run.state.susp);
    assert.ok(html.includes(`data-stat="susp"><b>朝廷忌惮</b><i>${run.state.susp}</i>`));
    scrolls.push(html);
    prevAfterRoute = clone(run.state);
    const c = run.concludeScroll();
    assert.equal(run.unlocked, ai + 1);
    if (ai < pack.acts.length - 1) {
      assert.equal(c.ended, false);
      assert.equal(c.actIdx, ai + 1);
      assert.equal(run.phase, "planning");
    } else {
      assert.equal(c.ended, true);
      assert.equal(c.outcome, "success");
      assert.equal(run.outcome, "success");
      assert.equal(run.finished, true);
      assert.equal(run.phase, "ended");
    }
  }
  assert.equal(run.unlocked, 5);
  assert.equal(scrolls.length, 5);
  for (let i = 0; i < 5; i++) assertScrollComplete(scrolls[i], pack.acts[i]);
  // 终局：书目总览列出全部文献（去重）
  assert.ok(run.state.lean);
  const ending = renderEnding(pack, run);
  assert.match(ending, /data-history="ending"/);
  assert.ok(ending.includes(pack.ending.title));
  const unique = new Set();
  for (const act of pack.acts) for (const s of act.history.sources) unique.add(`${s.title}|${s.volume}`);
  const bibOnly = renderBibliography(pack.acts, 5);
  assert.equal((bibOnly.match(/data-bib /g) || []).length, unique.size);
  assert.match(ending, /data-bibliography="1"/);
  for (const act of pack.acts) {
    for (const s of act.history.sources) assert.ok(bibOnly.includes(esc(s.title)), `书目缺 ${s.title}`);
  }
  // 试玩记录
  const entry = run.playLogEntry(1700000000000);
  assert.equal(entry.packId, "chen");
  assert.equal(entry.outcome, "success");
  assert.equal(entry.routes.length, 5);
  assert.equal(entry.allocs.length, 17);
  assert.equal(entry.ts, 1700000000000);
});

test("T-009 全不达标 → 本支除名失败卷轴 → 重开回幕一初值并清空临时记录", () => {
  const run = new Run(pack);
  for (const a of FAIL_SEQ) run.advance(a);
  assert.equal(run.left, 0);
  assert.equal(run.phase, "scroll", "无达标路线应直接进入失败结算卷轴");
  assert.deepEqual(run.eligible, []);
  assert.equal(run.chosen, null);
  // 失败结算仍须经过完整史实钩沉
  const html = renderHistory(pack.acts[0], null, run.state, { clues: pack.suspicion_clues });
  assertScrollComplete(html, pack.acts[0], { failed: true });
  assert.match(html, /data-outcome="failed"/);
  assert.ok(html.includes("本支除名"));
  assert.equal(Number(html.match(/data-reveal="susp">(\d+)</)[1]), run.state.susp);
  // 失败时不可择路
  assert.throws(() => run.choose("shoucheng_nasu"), (e) => e.code === "E-003");
  const c = run.concludeScroll();
  assert.equal(c.ended, true);
  assert.equal(c.failed, true);
  assert.equal(c.outcome, "failed");
  assert.equal(run.outcome, "failed");
  assert.equal(run.finished, true);
  assert.equal(run.unlocked, 1);
  const entry = run.playLogEntry(1700000000001);
  assert.equal(entry.outcome, "failed");
  assert.deepEqual(entry.routes, []);
  assert.equal(entry.allocs.length, 4);
  // 失败后不可再推进
  assert.throws(() => run.advance(FAIL_SEQ[0]), (e) => e.code === "E-005");
  assert.throws(() => run.concludeScroll(), (e) => e.code === "E-003");

  // 重开：回到幕一初值，临时路线选择与分配清空
  const fresh = new Run(pack);
  const freshInit = initialState(pack);
  for (const r of [fresh, run.reset()]) {
    assert.equal(r.actIdx, 0);
    assert.equal(r.left, 4);
    assert.equal(r.seasonIndex, 0);
    assert.equal(r.phase, "planning");
    assert.deepEqual(r.state, freshInit);
    assert.deepEqual(r.eligible, []);
    assert.equal(r.chosen, null);
    assert.deepEqual(r.routeIds, []);
    assert.deepEqual(r.allocs, []);
    assert.deepEqual(r.seasonLog, []);
    assert.equal(r.outcome, null);
    assert.equal(r.finished, false);
    assert.equal(r.unlocked, 0);
  }
});

test("T-010 五幕全部 15 条路线与 5 个失败结算：四块内容齐全、出处分级齐全", () => {
  const state = initialState(pack);
  for (const act of pack.acts) {
    for (const route of act.routes) {
      const html = renderHistory(act, route, { ...state, susp: 6 }, { clues: pack.suspicion_clues });
      assertScrollComplete(html, act);
      assert.ok(html.includes(esc(route.outcome)), `${act.id}/${route.id} 缺本支结局`);
      assert.match(html, new RegExp(`data-route="${esc(route.id)}"`));
    }
    const failHtml = renderHistory(act, null, state, { clues: pack.suspicion_clues });
    assertScrollComplete(failHtml, act, { failed: true });
  }
  // 谱载·待考绝不渲染成「正史」徽标
  const act2 = pack.acts[1];
  const zhigong = act2.routes[0];
  const html = renderHistory(act2, zhigong, state, { clues: pack.suspicion_clues });
  assert.match(html, /<span class="src-badge t-puzai" data-source-type="谱载·待考">谱载·待考<\/span>/);
  assert.match(html, /<blockquote class="quote" data-quote="\d+" data-source-type="谱载·待考">\s*<p class="quote-text">太宗问曰/);
  assert.ok(!/<blockquote[^>]*data-source-type="正史"[^>]*>(?:(?!<\/blockquote>)[\s\S])*至公无私/.test(html), "至公无私不得渲染在正史书证内");
});

test("T-011 终局书目：仅列已解锁幕次文献，去重并标注所属幕", () => {
  const bib2 = renderBibliography(pack.acts, 2);
  assert.match(bib2, /data-unlocked="2"/);
  for (const s of pack.acts[0].history.sources) assert.ok(bib2.includes(esc(s.title)));
  for (const s of pack.acts[1].history.sources) assert.ok(bib2.includes(esc(s.title)));
  // 未解锁幕次的独家文献不出现
  assert.ok(!bib2.includes("舆地纪胜"));
  assert.ok(!bib2.includes("陈氏书堂记"));
  const uniq2 = new Set();
  for (const act of pack.acts.slice(0, 2)) for (const s of act.history.sources) uniq2.add(`${s.title}|${s.volume}`);
  assert.equal((bib2.match(/data-bib /g) || []).length, uniq2.size);
  const bib5 = renderBibliography(pack.acts, 5);
  const uniq5 = new Set();
  for (const act of pack.acts) for (const s of act.history.sources) uniq5.add(`${s.title}|${s.volume}`);
  assert.equal((bib5.match(/data-bib /g) || []).length, uniq5.size);
  for (const s of pack.acts[4].history.sources) assert.ok(bib5.includes(esc(s.title)));
});

test("T-016 考据页签：按已解锁幕次累积，未解锁不剧透，条数与参数包一致", () => {
  const empty = renderCodex(pack.acts, 0);
  assert.match(empty, /is-empty/);
  assert.equal((empty.match(/data-codex-act=/g) || []).length, 0);
  assert.ok(!empty.includes(pack.acts[0].title));

  // 实际跑到第二幕结算完成
  const run = new Run(pack);
  for (let ai = 0; ai < 2; ai++) {
    for (const a of WIN_PLAN[ai].allocs) run.advance(a);
    run.choose(WIN_PLAN[ai].route);
    run.concludeScroll();
  }
  assert.equal(run.unlocked, 2);
  assert.equal(run.actIdx, 2);
  const html = renderCodex(pack.acts, run.unlocked);
  assert.equal((html.match(/data-codex-act="/g) || []).length, 2);
  assert.ok(html.includes('data-codex-act="act1_suiqian"'));
  assert.ok(html.includes('data-codex-act="act2_zhigong"'));
  for (const act of pack.acts.slice(2)) {
    assert.ok(!html.includes(`data-codex-act="${act.id}"`), `未解锁幕不应出现：${act.id}`);
    assert.ok(!html.includes(esc(act.history.narrative)), `未解锁幕白话史实不应剧透：${act.id}`);
  }
  // 每幕条目数与参数包 quotes/sources 数量一致
  const blocks = html.split('<article class="codex-act"').slice(1);
  assert.equal(blocks.length, 2);
  blocks.forEach((block, i) => {
    const act = pack.acts[i];
    assert.equal((block.match(/data-quote="/g) || []).length, act.history.quotes.length, `幕${i + 1} 书证数`);
    assert.equal((block.match(/<tr data-source="/g) || []).length, act.history.sources.length, `幕${i + 1} 出处数`);
    assert.ok(block.includes(esc(act.history.narrative)));
    assert.ok(block.includes(esc(act.history.boundary)));
  });
  const all = renderCodex(pack.acts, 5);
  assert.equal((all.match(/data-codex-act="/g) || []).length, 5);
});

test("T-015 存档恢复：刷新后幕次、剩余季数与状态数值一致（含择路阶段）", () => {
  const mem = makeMem();
  const storage = createStorage(mem);
  assert.equal(storage.degraded, false);

  // 1) 推演两季时存档
  const run = new Run(pack);
  run.advance({ t: 3, b: 1, o: 1, w: 0 });
  run.advance({ t: 1, b: 2, o: 1, w: 1 });
  const res1 = storage.saveProgress(run.snapshot());
  assert.equal(res1.ok, true);
  assert.equal(mem.getItem(SAVE_KEY) !== null, true);
  const loaded1 = storage.loadProgress();
  assert.equal(loaded1.error, null);
  const restored1 = new Run(pack).restore(loaded1.data);
  assert.equal(restored1.actIdx, run.actIdx);
  assert.equal(restored1.left, run.left);
  assert.equal(restored1.seasonIndex, run.seasonIndex);
  assert.deepEqual(restored1.state, run.state);
  assert.equal(restored1.phase, "planning");
  assert.deepEqual(restored1.snapshot(), run.snapshot());

  // 2) 倒计时归零后的择路阶段存档，恢复后仍只暴露达标路线且可择路
  run.advance({ t: 3, b: 2, o: 0, w: 0 });
  run.advance({ t: 3, b: 2, o: 0, w: 0 });
  assert.equal(run.phase, "choosing");
  storage.saveProgress(run.snapshot());
  const restored2 = new Run(pack).restore(storage.loadProgress().data);
  assert.equal(restored2.phase, "choosing");
  assert.deepEqual(restored2.eligible.map((r) => r.id), run.eligible.map((r) => r.id));
  assert.equal(restored2.left, 0);
  assert.deepEqual(restored2.state, run.state);
  // 恢复后继续择路，与未中断流程一致
  const routeId = run.eligible[0].id;
  run.choose(routeId);
  restored2.choose(routeId);
  assert.deepEqual(restored2.state, run.state);
  assert.equal(restored2.phase, "scroll");
  assert.equal(restored2.chosen.id, run.chosen.id);

  // 3) 结算卷轴阶段存档（失败）
  const fail = new Run(pack);
  for (const a of FAIL_SEQ) fail.advance(a);
  storage.saveProgress(fail.snapshot());
  const restoredFail = new Run(pack).restore(storage.loadProgress().data);
  assert.equal(restoredFail.phase, "scroll");
  assert.equal(restoredFail.chosen, null);
  assert.deepEqual(restoredFail.eligible, []);
  restoredFail.concludeScroll();
  assert.equal(restoredFail.outcome, "failed");
});

test("T-015 试玩记录：两局写入 2 条独立记录（含结局与路线）；上限滚动", () => {
  const mem = makeMem();
  const storage = createStorage(mem);
  // 第一局：失败
  const r1 = new Run(pack);
  for (const a of FAIL_SEQ) r1.advance(a);
  r1.concludeScroll();
  const e1 = storage.appendPlayLog(r1.playLogEntry(1700000001000));
  assert.equal(e1.ok, true);
  // 第二局：通关（用固定计划跑完）
  const r2 = new Run(pack);
  for (let ai = 0; ai < pack.acts.length; ai++) {
    for (const a of WIN_PLAN[ai].allocs) r2.advance(a);
    r2.choose(WIN_PLAN[ai].route);
    r2.concludeScroll();
  }
  const e2 = storage.appendPlayLog(r2.playLogEntry(1700000002000));
  assert.equal(e2.ok, true);
  const log = storage.loadPlayLog();
  assert.equal(log.length, 2);
  assert.equal(log[0].outcome, "failed");
  assert.equal(log[1].outcome, "success");
  assert.deepEqual(log[0].routes, []);
  assert.equal(log[1].routes.length, 5);
  assert.equal(log[1].routes[4], "fenzhuang_zili");
  assert.equal(log[0].ts, 1700000001000);
  assert.ok(log.every((e) => e.packId === "chen" && Array.isArray(e.allocs) && e.allocs.length >= 4));
  // 日志以 JSON 存放在 xunxing.playlog.v1
  assert.equal(JSON.parse(mem.getItem(LOG_KEY)).length, 2);
  // 上限
  for (let i = 0; i < MAX_LOG_ENTRIES + 5; i++) storage.appendPlayLog(r1.playLogEntry(1700000003000 + i));
  assert.equal(storage.loadPlayLog().length, MAX_LOG_ENTRIES);
});

test("T-015 存储不可用／写入失败降级为内存态，不阻断游戏并报 E-006", () => {
  const failing = {
    getItem: () => null,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: () => {},
  };
  const storage = createStorage(failing);
  assert.equal(storage.degraded, true);
  assert.ok(storage.warning && storage.warning.includes("内存态"));
  const run = new Run(pack);
  run.advance({ t: 3, b: 1, o: 1, w: 0 });
  const saved = storage.saveProgress(run.snapshot());
  assert.equal(saved.ok, false);
  assert.equal(saved.code, "E-006");
  // 仍可在内存态读回本局
  const loaded = storage.loadProgress();
  assert.equal(loaded.error, null);
  assert.deepEqual(new Run(pack).restore(loaded.data).state, run.state);
  // 日志写入失败但仍返回条目
  const logRes = storage.appendPlayLog(run.playLogEntry(1700000004000));
  assert.equal(logRes.ok, false);
  assert.equal(logRes.code, "E-006");
  assert.equal(logRes.entries.length, 1);
  assert.equal(storage.loadPlayLog().length, 1);
  // null 后端同样降级
  const s2 = createStorage(null);
  assert.equal(s2.degraded, true);
  const r2 = s2.saveProgress(run.snapshot());
  assert.equal(r2.code, "E-006");
});

test("T-015 存档版本不兼容与损坏：报 E-004 并安全重置", () => {
  const mem = makeMem();
  const storage = createStorage(mem);
  mem.setItem(SAVE_KEY, JSON.stringify({ version: 99, packId: "chen", actIdx: 2 }));
  const res = storage.loadProgress();
  assert.equal(res.data, null);
  assert.equal(res.error.code, "E-004");
  assert.equal(mem.getItem(SAVE_KEY), null, "旧版存档应被安全清除");
  // 损坏 JSON
  mem.setItem(SAVE_KEY, "{not json");
  const bad = storage.loadProgress();
  assert.equal(bad.error.code, "E-004");
  assert.equal(mem.getItem(SAVE_KEY), null);
  // restore 校验版本／参数包
  assert.throws(() => new Run(pack).restore({ version: 99, packId: "chen" }), (e) => e.code === "E-004");
  const snap = new Run(pack).snapshot();
  assert.equal(snap.version, SAVE_VERSION);
  assert.equal(snap.packId, "chen");
  assert.throws(() => new Run(pack).restore({ ...snap, packId: "lin" }), (e) => e.code === "E-004");
  assert.throws(() => new Run(pack).restore({ ...snap, actIdx: 9 }), (e) => e.code === "E-004");
  assert.throws(() => new Run(pack).restore({ ...snap, state: { ...snap.state, field: "x" } }), (e) => e.code === "E-004");
  // 合法存档版本号一致
  const mem2 = makeMem();
  const st2 = createStorage(mem2);
  assert.equal(st2.saveProgress(snap).ok, true);
  const ok = st2.loadProgress();
  assert.equal(ok.error, null);
  assert.equal(ok.data.version, SNAPSHOT_VERSION);
});
