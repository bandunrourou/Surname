// T-002 / T-003 / T-004 / T-005：状态机、族力分配、隐性忌惮
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  clamp,
  initialState,
  step,
  decay,
  validateAlloc,
  enumerateAllocs,
  clueFor,
  clueText,
  leanLabel,
} from "../web/src/engine.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pack = JSON.parse(fs.readFileSync(path.join(root, "web/data/surnames/chen.json"), "utf8"));
const act1 = pack.acts[0];

test("T-004 每季合法分配恰为 40 种（全组合枚举）", () => {
  const allocs = enumerateAllocs(5, 3);
  assert.equal(allocs.length, 40);
  const keys = new Set(allocs.map((a) => `${a.t},${a.b},${a.o},${a.w}`));
  assert.equal(keys.size, 40);
  let manual = 0;
  for (let t = 0; t <= 3; t++)
    for (let b = 0; b <= 3; b++)
      for (let o = 0; o <= 3; o++)
        for (let w = 0; w <= 3; w++) if (t + b + o + w === 5) manual++;
  assert.equal(manual, 40);
  for (const a of allocs) {
    assert.equal(a.t + a.b + a.o + a.w, 5);
    for (const v of Object.values(a)) assert.ok(v >= 0 && v <= 3);
    assert.equal(validateAlloc(a), true);
    // 每种合法分配对任意季序号都能推演且结果落在 0..12
    for (let yi = 0; yi < act1.cd; yi++) {
      const { next } = step(initialState(pack), a, yi, act1);
      for (const f of ["field", "trade", "office", "arms", "pop", "prest", "arch", "susp"]) {
        assert.ok(Number.isInteger(next[f]) && next[f] >= 0 && next[f] <= 12, `${f}=${next[f]}`);
      }
    }
  }
});

test("T-002 正常分配 {t:3,b:0,o:2,w:0}（yi=0）按 §5.1 公式结算", () => {
  const s = initialState(pack);
  const before = JSON.parse(JSON.stringify(s));
  const { next, notes } = step(s, { t: 3, b: 0, o: 2, w: 0 }, 0, act1);
  // §5.1 手算：
  // field=clamp(2+3-1+1)=5; trade=clamp(1+0-1)=0; office=clamp(2+2-1)=3; arms=clamp(1+0-1)=0
  // dPop=(5>=5?1)=1 -> pop=6; dArch=0 -> arch=3
  // dSusp=0+0-1+0=-1 -> susp=1; prest=3
  assert.equal(next.field, 5);
  assert.equal(next.trade, 0);
  assert.equal(next.office, 3);
  assert.equal(next.arms, 0);
  assert.equal(next.pop, 6);
  assert.equal(next.prest, 3);
  assert.equal(next.arch, 3);
  assert.equal(next.susp, 1);
  assert.equal(next.lean, null);
  assert.deepEqual(s, before, "step 不得修改入参 state");
  assert.ok(Array.isArray(notes) && notes.length > 0);
  assert.ok(notes.every((n) => typeof n === "string" && n.length > 0));
  assert.ok(notes.some((n) => n.includes("田产 +3") && n.includes("首季垦荒 +1")));
  assert.ok(notes.some((n) => n.includes("朝廷忌惮 −1")));
  // 全部字段在 [0,12] 且为整数
  for (const f of ["field", "trade", "office", "arms", "pop", "prest", "arch", "susp"]) {
    assert.ok(Number.isInteger(next[f]) && next[f] >= 0 && next[f] <= 12);
  }
});

test("T-002 协同、季序、截断边界与幕末武备惩罚逐项核对", () => {
  const act = { cd: 4, season_events: ["春", "夏", "秋", "冬"] };
  const base = {
    field: 4,
    trade: 2,
    office: 3,
    arms: 3,
    pop: 5,
    prest: 3,
    arch: 3,
    susp: 2,
    lean: "farm",
  };
  // 第 2 季（yi=1）分配 {1,2,1,1}：
  // field=4+1-1=4; trade=2+2-1+(field>=4&&b>=1?1)=4; office=3+1-1+(原商资=2>=3? 否，无协同)=3;
  // arms=3+1-1+(field>=4&&w>=1?1)=4; dPop=0; dArch=(office>=3&&trade>=2?1)=1;
  // dSusp = 0+0-0 + (yi===1 ? (o>=2? -1 : 1) : 0) = +1 -> 3; prest 3
  const r1 = step(base, { t: 1, b: 2, o: 1, w: 1 }, 1, act).next;
  assert.deepEqual(
    { field: r1.field, trade: r1.trade, office: r1.office, arms: r1.arms, pop: r1.pop, arch: r1.arch, susp: r1.susp, prest: r1.prest, lean: r1.lean },
    { field: 4, trade: 4, office: 3, arms: 4, pop: 5, arch: 4, susp: 3, prest: 3, lean: "farm" }
  );

  // 第 3 季（yi=2）分配 {0,2,0,3}：b>=2 且 yi=2 -> 商资额外 +1；
  // field=4-1=3; trade=4+2-1+1(协同)+1(三季市集)=7; office=4-1=3; arms=4+3-1+1=7;
  // dPop: field=3 不添丁不减丁, 且非首季 -> 0; dArch: office=3 && yi===2 -> +1;
  // dSusp: field>=7?0 + arms>=7?1 - 0 + 0 = +1; prest: office>=6?0, susp<8 -> 0
  const s2 = { field: 4, trade: 4, office: 4, arms: 4, pop: 5, prest: 3, arch: 4, susp: 3, lean: "farm" };
  const r2 = step(s2, { t: 0, b: 2, o: 0, w: 3 }, 2, act).next;
  assert.equal(r2.field, 3);
  assert.equal(r2.trade, 7);
  assert.equal(r2.office, 3);
  assert.equal(r2.arms, 7);
  assert.equal(r2.pop, 5);
  assert.equal(r2.arch, 5);
  assert.equal(r2.susp, 4);
  assert.equal(r2.prest, 3);

  // 幕末季（yi=cd-1）不出力从军（w=0）→ 谱牒 −1；官声≥6 且忌惮<8 → 声望 +1
  const s3 = { field: 8, trade: 4, office: 6, arms: 0, pop: 5, prest: 5, arch: 5, susp: 2, lean: null };
  const r3 = step(s3, { t: 2, b: 2, o: 1, w: 0 }, 3, act).next;
  // field=8+2-1=9 (yi!=0 无垦荒); trade=4+2-1+1=6; office=6+1-1+1=7; arms=0+0-1→0;
  // dPop = (n.field>=5 ? 1)=+1 → pop 6; dArch=+1(yi===2? no; office>=3&&trade>=2 -> +1) -1(幕末w=0) = 0 → arch 5
  // dSusp: field>=7 +1; arms>=7 0; o>=2 0; yi=3 0 → susp 3; prest=5 + (office=7>=6 ?1) - 0 = 6
  assert.equal(r3.field, 9);
  assert.equal(r3.pop, 6);
  assert.equal(r3.trade, 6);
  assert.equal(r3.office, 7);
  assert.equal(r3.arms, 0);
  assert.equal(r3.arch, 5);
  assert.equal(r3.susp, 3);
  assert.equal(r3.prest, 6);

  // 全高值被截到 12，全低值被截到 0
  const hi = { field: 12, trade: 12, office: 12, arms: 12, pop: 12, prest: 12, arch: 12, susp: 12, lean: null };
  const rh = step(hi, { t: 2, b: 1, o: 1, w: 1 }, 0, act).next;
  for (const f of ["field", "trade", "office", "arms", "pop", "prest", "arch", "susp"]) assert.equal(rh[f], 12, f);
  const lo = { field: 0, trade: 0, office: 0, arms: 0, pop: 0, prest: 0, arch: 0, susp: 0, lean: null };
  // lo 全 0，{t:0,b:0,o:2,w:3}，yi=3（cd=4 幕末）：
  // field=0+0-1→0; trade=0+0-1→0; office=0+2-1=1; arms=0+3-1=2;
  // dPop: field<2 → −1 → 0; dArch: 0 - 1(dPop<0) → 0; dSusp: 0 - 1(o>=2) → 0
  const rl = step(lo, { t: 0, b: 0, o: 2, w: 3 }, 3, act).next;
  assert.equal(rl.field, 0);
  assert.equal(rl.trade, 0);
  assert.equal(rl.office, 1);
  assert.equal(rl.arms, 2);
  assert.equal(rl.pop, 0);
  assert.equal(rl.arch, 0);
  assert.equal(rl.susp, 0);
  assert.equal(clamp(-5), 0);
  assert.equal(clamp(99), 12);
});

test("T-003 非法分配抛 E-005 且状态不变", () => {
  const s = initialState(pack);
  const snap = JSON.parse(JSON.stringify(s));
  const bad = [
    { t: 2, b: 1, o: 1, w: 0 }, // 和为 4
    { t: 4, b: 1, o: 0, w: 0 }, // 单项越界
    { t: 3, b: 3, o: 0, w: 0 }, // 和为 6
    { t: -1, b: 3, o: 3, w: 0 }, // 负数
    { t: 2, b: 2, o: 1 }, // 缺 w
    { t: "2", b: 2, o: 1, w: 0 }, // 非数字
    { t: 1.5, b: 1.5, o: 1, w: 1 }, // 非整数
    null,
    [5, 0, 0, 0],
  ];
  for (const a of bad) {
    assert.throws(
      () => step(s, a, 0, act1),
      (e) => e.name === "GameError" && e.code === "E-005",
      JSON.stringify(a)
    );
  }
  assert.throws(() => validateAlloc({ t: 4, b: 0, o: 0, w: 1 }), /E-005/);
  assert.throws(() => step(s, { t: 3, b: 2, o: 0, w: 0 }, 4, act1), (e) => e.code === "E-005");
  assert.deepEqual(s, snap, "异常后入参状态不得改变");
});

test("decay 幕间世易损耗：田/商/官/武/丁 −1，其余与倾向不变", () => {
  const s = { field: 0, trade: 1, office: 5, arms: 3, pop: 4, prest: 6, arch: 7, susp: 8, lean: "archive" };
  const d = decay(s);
  assert.deepEqual(d, { field: 0, trade: 0, office: 4, arms: 2, pop: 3, prest: 6, arch: 7, susp: 8, lean: "archive" });
  assert.notEqual(d, s);
  assert.equal(s.field, 0);
});

test("T-005 隐性忌惮线索：susp=2 / 5 / 8 返回对应档位，文案不含数字", () => {
  const clues = pack.suspicion_clues;
  assert.ok(clues.length >= 3);
  const c2 = clueFor(2, clues);
  const c5 = clueFor(5, clues);
  const c8 = clueFor(8, clues);
  assert.deepEqual([c2.min, c2.max], [0, 2]);
  assert.deepEqual([c5.min, c5.max], [5, 6]);
  assert.deepEqual([c8.min, c8.max], [7, 8]);
  assert.notEqual(c2.text, c5.text);
  assert.notEqual(c5.text, c8.text);
  for (const c of clues) {
    assert.doesNotMatch(c.text, /[0-9０-９]/, `线索不得含数字：${c.text}`);
    assert.ok(c.text.length > 0);
  }
  // 边界 0/4/6/9/12 均可命中且单调不降
  let lastMin = -1;
  for (let v = 0; v <= 12; v++) {
    const tier = clueFor(v, clues);
    assert.ok(v >= tier.min && v <= tier.max, `susp=${v}`);
    assert.ok(tier.min >= lastMin);
    lastMin = tier.min;
    assert.doesNotMatch(clueText(v, clues), /[0-9０-９]/);
  }
  // 对照已知线索文案
  assert.equal(clueText(2, clues), pack.suspicion_clues[0].text);
  assert.equal(clueText(5, clues), pack.suspicion_clues[2].text);
  assert.equal(clueText(8, clues), pack.suspicion_clues[3].text);
  assert.equal(leanLabel("farm"), "耕读传家");
  assert.equal(leanLabel(null), "未定");
});
