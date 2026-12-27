// M-03 门槛与路线判定（纯函数）
import { GameError } from "./errors.js";
import { FIELDS, clamp, cloneState } from "./engine.js";

/** 白名单解释器：仅支持 all / any / gte / lte / eq 与八项数值字段 */
export function evalCond(cond, state) {
  if (!cond || typeof cond !== "object" || Array.isArray(cond)) {
    throw new GameError("E-002", "条件须为对象");
  }
  if (Array.isArray(cond.all)) {
    if (Object.keys(cond).length !== 1) throw new GameError("E-002", "all 节点不得混入其他键");
    return cond.all.every((c) => evalCond(c, state));
  }
  if (Array.isArray(cond.any)) {
    if (Object.keys(cond).length !== 1) throw new GameError("E-002", "any 节点不得混入其他键");
    return cond.any.some((c) => evalCond(c, state));
  }
  if (typeof cond.field !== "string" || !FIELDS.includes(cond.field)) {
    throw new GameError("E-002", `条件字段不在白名单：${String(cond.field)}`);
  }
  const v = state[cond.field];
  if (!Number.isFinite(v)) throw new GameError("E-002", `状态缺少数值字段：${cond.field}`);
  if ("gte" in cond) return v >= cond.gte;
  if ("lte" in cond) return v <= cond.lte;
  if ("eq" in cond) return v === cond.eq;
  throw new GameError("E-002", "叶子条件缺少 gte/lte/eq");
}

/** 当前状态下达标的路线（按声明顺序；空数组即本支除名） */
export function evaluateGates(state, act) {
  if (!act || !Array.isArray(act.routes)) throw new GameError("E-002", "幕次缺少 routes");
  return act.routes.filter((r) => evalCond(r.cond, state));
}

/** 逐项解释门槛未达标/达标原因，供族议面板展示（只做判定说明，不暴露隐藏数值） */
export function explainRoute(state, route) {
  const items = [];
  const walk = (cond, prefix = "") => {
    if (Array.isArray(cond.all)) {
      cond.all.forEach((c) => walk(c, prefix));
      return;
    }
    if (Array.isArray(cond.any)) {
      cond.any.forEach((c) => walk(c, prefix));
      return;
    }
    const v = state[cond.field];
    let ok = false;
    let need = "";
    if ("gte" in cond) {
      ok = v >= cond.gte;
      need = `≥ ${cond.gte}`;
    } else if ("lte" in cond) {
      ok = v <= cond.lte;
      need = `≤ ${cond.lte}`;
    } else if ("eq" in cond) {
      ok = v === cond.eq;
      need = `= ${cond.eq}`;
    }
    items.push({ field: cond.field, ok, need });
  };
  walk(route.cond);
  return items;
}

/**
 * 应用所选路线：仅接受 evaluateGates 返回的达标路线，否则抛 E-003。
 * @returns {object} 新状态（含 lean 与 effect 修正，全部 clamp 至 0..12）
 */
export function resolveRoute(state, routeId, act) {
  const eligible = evaluateGates(state, act);
  const route = eligible.find((r) => r.id === routeId);
  if (!route) {
    const exists = Array.isArray(act.routes) && act.routes.some((r) => r.id === routeId);
    throw new GameError("E-003", exists ? `路线「${routeId}」尚未达标，不可选择` : `路线「${routeId}」不存在`);
  }
  const next = cloneState(state);
  if (route.effect) {
    for (const [k, v] of Object.entries(route.effect)) {
      if (!FIELDS.includes(k)) throw new GameError("E-002", `路线效果字段非法：${k}`);
      next[k] = clamp(next[k] + v);
    }
  }
  next.lean = route.lean;
  return next;
}

/** 路线元信息查找 */
export function findRoute(act, routeId) {
  return (act.routes || []).find((r) => r.id === routeId) || null;
}
