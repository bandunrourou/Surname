// M-02 状态机与季度推演引擎（纯函数，禁止访问 document / localStorage）
import { GameError } from "./errors.js";

export const FIELDS = ["field", "trade", "office", "arms", "pop", "prest", "arch", "susp"];
export const LEANS = ["farm", "merchant", "official", "martial", "archive"];
export const LEAN_LABELS = {
  farm: "耕读传家",
  merchant: "货殖通商",
  official: "仕宦致身",
  martial: "武干护族",
  archive: "诗书继世",
};
export const FIELD_LABELS = {
  field: "田产",
  trade: "商资",
  office: "官声",
  arms: "武备",
  pop: "丁口",
  prest: "声望",
  arch: "谱牒",
  susp: "朝廷忌惮",
};
export const ACTION_KEYS = ["t", "b", "o", "w"];
export const ACTION_TO_FIELD = { t: "field", b: "trade", o: "office", w: "arms" };

export const MIN_VALUE = 0;
export const MAX_VALUE = 12;

export function clamp(v) {
  if (!Number.isFinite(v)) return MIN_VALUE;
  if (v < MIN_VALUE) return MIN_VALUE;
  if (v > MAX_VALUE) return MAX_VALUE;
  return Math.round(v);
}

/** 生成某幕的初始状态（深拷贝，避免污染参数包） */
export function initialState(pack) {
  const src = (pack && pack.initial_state) || {};
  const out = {};
  for (const f of FIELDS) out[f] = clamp(Number(src[f] ?? 0));
  out.lean = src.lean && LEANS.includes(src.lean) ? src.lean : null;
  return out;
}

export function cloneState(state) {
  const out = {};
  for (const f of FIELDS) out[f] = state[f];
  out.lean = state.lean ?? null;
  return out;
}

export { cloneState as copyState };

function isInt(v) {
  return typeof v === "number" && Number.isInteger(v);
}

/**
 * 校验族力分配：四项齐备、各 0..maxPer、总和恰为 budget。
 * 非法时抛 E-005，并指出具体违规项。
 */
export function validateAlloc(alloc, budget = 5, maxPer = 3) {
  if (!alloc || typeof alloc !== "object" || Array.isArray(alloc)) {
    throw new GameError("E-005", "族力分配须为 {t,b,o,w} 对象");
  }
  const problems = [];
  let sum = 0;
  for (const k of ACTION_KEYS) {
    const v = alloc[k];
    if (!isInt(v)) {
      problems.push(`${k} 须为整数`);
      continue;
    }
    if (v < 0) problems.push(`${k}=${v} 小于 0`);
    if (v > maxPer) problems.push(`${k}=${v} 超过每项上限 ${maxPer}`);
    sum += v;
  }
  if (sum !== budget) problems.push(`四项之和为 ${sum}，须恰为 ${budget}`);
  if (problems.length) throw new GameError("E-005", problems.join("；"));
  return true;
}

/** 枚举全部合法分配（budget=5, maxPer=3 时恰为 40 种） */
export function enumerateAllocs(budget = 5, maxPer = 3) {
  const out = [];
  for (let t = 0; t <= maxPer; t++) {
    for (let b = 0; b <= maxPer; b++) {
      for (let o = 0; o <= maxPer; o++) {
        for (let w = 0; w <= maxPer; w++) {
          if (t + b + o + w === budget) out.push({ t, b, o, w });
        }
      }
    }
  }
  return out;
}

function deltaText(d) {
  if (d > 0) return `+${d}`;
  if (d < 0) return `−${Math.abs(d)}`;
  return "±0";
}

/**
 * 单季推演（docs/SDD.md §5.1 权威公式）。
 * @returns {{next: object, notes: string[]}} 纯函数，不修改入参
 */
export function step(state, alloc, seasonIndex, act) {
  validateAlloc(alloc, 5, 3);
  if (!act || !Number.isInteger(act.cd) || act.cd < 1) {
    throw new GameError("E-002", "幕次缺少合法 cd");
  }
  const yi = Number(seasonIndex);
  if (!Number.isInteger(yi) || yi < 0 || yi >= act.cd) {
    throw new GameError("E-005", `季序号 ${seasonIndex} 超出本幕倒计时 ${act.cd}`);
  }
  const s = state;
  const { t, b, o, w } = alloc;
  const cd = act.cd;

  const n = {};
  n.field = clamp(s.field + t - 1 + (yi === 0 && t >= 2 ? 1 : 0));
  n.trade = clamp(
    s.trade + b - 1 + (s.field >= 4 && b >= 1 ? 1 : 0) + (yi === 2 && b >= 2 ? 1 : 0)
  );
  n.office = clamp(s.office + o - 1 + (s.trade >= 3 && o >= 1 ? 1 : 0));
  n.arms = clamp(s.arms + w - 1 + (s.field >= 4 && w >= 1 ? 1 : 0));
  const dPop =
    (n.field >= 5 ? 1 : 0) - (n.field < 2 ? 1 : 0) - (n.field < 3 && yi === 0 && t < 2 ? 1 : 0);
  n.pop = clamp(s.pop + dPop);
  const dArch =
    (n.office >= 3 && (n.trade >= 2 || yi === 2) ? 1 : 0) -
    (yi === cd - 1 && w === 0 ? 1 : 0) -
    (dPop < 0 ? 1 : 0);
  n.arch = clamp(s.arch + dArch);
  const dSusp =
    (n.field >= 7 ? 1 : 0) +
    (n.arms >= 7 ? 1 : 0) -
    (o >= 2 ? 1 : 0) +
    (yi === 1 ? (o >= 2 ? -1 : 1) : 0);
  n.susp = clamp(s.susp + dSusp);
  n.prest = clamp(s.prest + (n.office >= 6 ? 1 : 0) - (n.susp >= 8 ? 1 : 0));
  n.lean = s.lean ?? null;

  // —— 岁事说明（可核对的逐项变更）——
  const notes = [];
  const se = Array.isArray(act.season_events) ? act.season_events[yi] : null;
  if (se) notes.push(se);

  const reasons = {
    t: `屯田 ${t} 点，季末维护 −1${yi === 0 && t >= 2 ? "，首季垦荒 +1" : ""}`,
    b:
      `经商 ${b} 点，季末维护 −1` +
      `${s.field >= 4 && b >= 1 ? "，田产足则商路通 +1" : ""}` +
      `${yi === 2 && b >= 2 ? "，三季市集 +1" : ""}`,
    o: `从政 ${o} 点，季末维护 −1${s.trade >= 3 && o >= 1 ? "，商资通衢助仕 +1" : ""}`,
    w: `从军 ${w} 点，季末维护 −1${s.field >= 4 && w >= 1 ? "，田产足则乡兵可养 +1" : ""}`,
  };
  notes.push(`田产 ${deltaText(n.field - s.field)}（${reasons.t}）`);
  notes.push(`商资 ${deltaText(n.trade - s.trade)}（${reasons.b}）`);
  notes.push(`官声 ${deltaText(n.office - s.office)}（${reasons.o}）`);
  notes.push(`武备 ${deltaText(n.arms - s.arms)}（${reasons.w}）`);
  notes.push(`丁口 ${deltaText(dPop)}（田产丰则添丁、歉则流散）`);
  notes.push(
    `谱牒 ${deltaText(dArch)}（官声与商资相济则修谱；季末无武备或丁口流散则损）`
  );
  notes.push(
    `朝廷忌惮 ${deltaText(dSusp)}（田产、武备过盛则增，以政绩消弭则减）`
  );
  notes.push(
    `声望 ${deltaText(n.prest - s.prest)}（官声达六则扬，忌惮达八则损）`
  );

  return { next: n, notes };
}

/** 幕间世易损耗：田/商/官/武/丁 各 −1，其余不变 */
export function decay(state) {
  const out = cloneState(state);
  for (const f of ["field", "trade", "office", "arms", "pop"]) out[f] = clamp(state[f] - 1);
  return out;
}

/** 按忌惮区间返回叙事线索（不含数字） */
export function clueFor(susp, clues) {
  const list = Array.isArray(clues) ? clues : [];
  for (const c of list) {
    if (susp >= c.min && susp <= c.max) return c;
  }
  return list.length ? list[list.length - 1] : { min: 0, max: 12, label: "未明", text: "风未起于阡陌。" };
}

/** 仅返回线索文案（无数字） */
export function clueText(susp, clues) {
  return clueFor(susp, clues).text;
}

/** 族运倾向展示名 */
export function leanLabel(lean) {
  return lean ? LEAN_LABELS[lean] || lean : "未定";
}

/** 状态摘要（用于卷轴揭示与测试核对） */
export function stateSummary(state) {
  const parts = [];
  for (const f of FIELDS) parts.push(`${FIELD_LABELS[f]} ${state[f]}`);
  return parts.join(" · ");
}
