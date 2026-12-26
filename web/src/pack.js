// M-01 参数包加载与校验（纯校验函数 + 同源加载器）
import { GameError } from "./errors.js";
import { FIELDS, LEANS, ACTION_KEYS, ACTION_TO_FIELD } from "./engine.js";

export const SOURCE_TYPES = ["正史", "编年", "奏状", "一手文献", "宋人方志", "谱载·待考"];
export const PERIOD_IDS = ["shanggu", "shangzhou", "qinhan", "weijin", "suitang", "songyuan", "ming"];
export const COND_FIELDS = FIELDS;
export const COND_OPS = ["gte", "lte", "eq"];
export const COND_GROUPS = ["all", "any"];
export const MAX_CD = 4;

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim().length > 0;
}

function isInt(v) {
  return typeof v === "number" && Number.isInteger(v);
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * 校验声明式条件 DSL：只允许 all/any/gte/lte/eq 与字段白名单，禁止任意源码。
 * 返回错误描述数组（空数组为合法）。
 */
export function validateCond(cond, path = "cond", errors = []) {
  if (!isPlainObject(cond)) {
    errors.push({ code: "E-002", path, message: "条件须为 JSON 对象" });
    return errors;
  }
  const keys = Object.keys(cond);
  if (keys.length === 0) {
    errors.push({ code: "E-002", path, message: "条件不能为空对象" });
    return errors;
  }
  const groups = keys.filter((k) => COND_GROUPS.includes(k));
  if (groups.length > 0) {
    if (keys.length !== 1) {
      errors.push({ code: "E-002", path, message: "all/any 节点不得混入其他键" });
      return errors;
    }
    const list = cond[groups[0]];
    if (!Array.isArray(list) || list.length === 0) {
      errors.push({ code: "E-002", path: `${path}.${groups[0]}`, message: "all/any 须为非空数组" });
      return errors;
    }
    list.forEach((c, i) => validateCond(c, `${path}.${groups[0]}[${i}]`, errors));
    return errors;
  }
  const unknown = keys.filter((k) => k !== "field" && !COND_OPS.includes(k));
  if (unknown.length) {
    errors.push({ code: "E-002", path, message: `条件含未知操作符：${unknown.join(",")}` });
  }
  if (!("field" in cond)) {
    errors.push({ code: "E-002", path, message: "叶子条件缺少 field" });
    return errors;
  }
  if (!COND_FIELDS.includes(cond.field)) {
    errors.push({ code: "E-002", path: `${path}.field`, message: `条件字段不在白名单：${String(cond.field)}` });
  }
  const ops = COND_OPS.filter((k) => k in cond);
  if (ops.length !== 1) {
    errors.push({ code: "E-002", path, message: "叶子条件须恰有 gte/lte/eq 之一" });
  } else if (!Number.isFinite(cond[ops[0]])) {
    errors.push({ code: "E-002", path: `${path}.${ops[0]}`, message: "比较值须为数字" });
  }
  return errors;
}

/** 收集条件中引用的字段（供测试/展示） */
export function condFields(cond, out = []) {
  if (!isPlainObject(cond)) return out;
  if (Array.isArray(cond.all)) cond.all.forEach((c) => condFields(c, out));
  if (Array.isArray(cond.any)) cond.any.forEach((c) => condFields(c, out));
  if (typeof cond.field === "string" && !out.includes(cond.field)) out.push(cond.field);
  return out;
}

/**
 * 校验姓氏参数包（纯函数，不修改入参）。
 * @returns {{ok: boolean, errors: Array<{code:string,path:string,message:string}>}}
 */
export function validatePack(json) {
  const errors = [];
  const err = (path, message) => errors.push({ code: "E-002", path, message });

  if (!isPlainObject(json)) {
    err("$", "参数包须为 JSON 对象");
    return { ok: false, errors };
  }

  // —— meta ——
  const meta = json.meta;
  if (!isPlainObject(meta)) {
    err("meta", "缺少 meta 对象");
  } else {
    for (const k of ["surname", "era", "place", "default_surname"]) {
      if (!isNonEmptyString(meta[k])) err(`meta.${k}`, `meta.${k} 须为非空字符串`);
    }
    if (isNonEmptyString(meta.default_surname) && !/^[a-z][a-z0-9_-]*$/.test(meta.default_surname)) {
      err("meta.default_surname", "default_surname 须为小写拼音标识");
    }
  }

  // —— 初始状态 ——
  const st = json.initial_state;
  if (!isPlainObject(st)) {
    err("initial_state", "缺少 initial_state 对象");
  } else {
    for (const f of FIELDS) {
      if (!isInt(st[f]) || st[f] < 0 || st[f] > 12) {
        err(`initial_state.${f}`, `${f} 须为 0..12 的整数`);
      }
    }
    if (!(st.lean === null || st.lean === undefined || LEANS.includes(st.lean))) {
      err("initial_state.lean", "lean 须为 null 或合法倾向枚举");
    }
  }

  // —— 族力与行动 ——
  if (json.budget !== 5) err("budget", "验证版 budget 固定为 5");
  if (json.max_per_action !== 3) err("max_per_action", "验证版 max_per_action 固定为 3");
  const actions = json.actions;
  if (!Array.isArray(actions) || actions.length !== 4) {
    err("actions", "actions 须为 4 项数组（t/b/o/w）");
  } else {
    const seen = new Set();
    actions.forEach((a, i) => {
      if (!isPlainObject(a)) return err(`actions[${i}]`, "行动须为对象");
      if (!ACTION_KEYS.includes(a.key)) err(`actions[${i}].key`, "行动键须为 t/b/o/w");
      if (seen.has(a.key)) err(`actions[${i}].key`, `行动键重复：${a.key}`);
      seen.add(a.key);
      if (!isNonEmptyString(a.name)) err(`actions[${i}].name`, "行动名不能为空");
      if (ACTION_TO_FIELD[a.key] && a.field !== ACTION_TO_FIELD[a.key]) {
        err(`actions[${i}].field`, `行动 ${a.key} 须映射到 ${ACTION_TO_FIELD[a.key]}`);
      }
    });
    for (const k of ACTION_KEYS) {
      if (!seen.has(k)) err("actions", `缺少行动 ${k}`);
    }
  }

  // —— 忌惮线索 ——
  const clues = json.suspicion_clues;
  if (!Array.isArray(clues) || clues.length < 3) {
    err("suspicion_clues", "忌惮线索至少 3 档");
  } else {
    let expectMin = 0;
    clues.forEach((c, i) => {
      if (!isPlainObject(c)) return err(`suspicion_clues[${i}]`, "线索须为对象");
      if (!isInt(c.min) || !isInt(c.max) || c.min < 0 || c.max > 12 || c.min > c.max) {
        err(`suspicion_clues[${i}]`, "线索区间须为 0..12 的合法整数闭区间");
      } else {
        if (c.min !== expectMin) err(`suspicion_clues[${i}].min`, `线索区间须自 0 起连续衔接，期望 ${expectMin}`);
        expectMin = c.max + 1;
      }
      if (!isNonEmptyString(c.text)) err(`suspicion_clues[${i}].text`, "线索文案不能为空");
      else if (/[0-9０-９]/.test(c.text)) err(`suspicion_clues[${i}].text`, "推演阶段线索文案不得含数字");
    });
    if (expectMin !== 13) err("suspicion_clues", "线索区间须完整覆盖 0..12");
  }

  // —— 幕次 ——
  const acts = json.acts;
  if (!Array.isArray(acts) || acts.length === 0) {
    err("acts", "acts 须为非空数组");
  } else {
    const seenAct = new Set();
    const seenRoute = new Set();
    acts.forEach((act, ai) => {
      const p = `acts[${ai}]`;
      if (!isPlainObject(act)) return err(p, "幕次须为对象");
      for (const k of ["id", "title", "era", "event", "period", "template_id"]) {
        if (!isNonEmptyString(act[k])) err(`${p}.${k}`, `${k} 须为非空字符串`);
      }
      if (isNonEmptyString(act.id)) {
        if (seenAct.has(act.id)) err(`${p}.id`, `幕次 id 重复：${act.id}`);
        seenAct.add(act.id);
      }
      if (!isInt(act.year)) err(`${p}.year`, "year 须为整数年份");
      if (![3, 4].includes(act.cd)) err(`${p}.cd`, "cd 须为 3 或 4");
      if (isNonEmptyString(act.period) && !PERIOD_IDS.includes(act.period)) {
        err(`${p}.period`, `未知时期：${act.period}`);
      }
      if (Array.isArray(act.season_events)) {
        if (isInt(act.cd) && act.season_events.length !== act.cd) {
          err(`${p}.season_events`, `岁事条数须等于倒计时季数 ${act.cd}`);
        }
        act.season_events.forEach((s, si) => {
          if (!isNonEmptyString(s)) err(`${p}.season_events[${si}]`, "岁事文案不能为空");
        });
      } else {
        err(`${p}.season_events`, "season_events 须为数组");
      }
      if (act.figures !== undefined) {
        if (!Array.isArray(act.figures) || act.figures.some((x) => !isNonEmptyString(x))) {
          err(`${p}.figures`, "figures 须为角色 id 字符串数组");
        }
      }
      // 失败结局
      if (!isPlainObject(act.failure) || !isNonEmptyString(act.failure.title) || !isNonEmptyString(act.failure.outcome)) {
        err(`${p}.failure`, "failure 须含非空 title 与 outcome");
      }
      // 路线
      if (!Array.isArray(act.routes) || act.routes.length !== 3) {
        err(`${p}.routes`, "routes 须为 3 条路线");
      } else {
        act.routes.forEach((r, ri) => {
          const rp = `${p}.routes[${ri}]`;
          if (!isPlainObject(r)) return err(rp, "路线须为对象");
          for (const k of ["id", "name", "min_text", "outcome"]) {
            if (!isNonEmptyString(r[k])) err(`${rp}.${k}`, `${k} 须为非空字符串`);
          }
          if (isNonEmptyString(r.id)) {
            if (seenRoute.has(r.id)) err(`${rp}.id`, `路线 id 重复：${r.id}`);
            seenRoute.add(r.id);
          }
          if (!LEANS.includes(r.lean)) err(`${rp}.lean`, "lean 须为合法族运倾向枚举");
          validateCond(r.cond, `${rp}.cond`, errors);
          if (!isPlainObject(r.effect)) {
            err(`${rp}.effect`, "effect 须为对象");
          } else {
            for (const [k, v] of Object.entries(r.effect)) {
              if (!FIELDS.includes(k)) err(`${rp}.effect.${k}`, "effect 仅允许八项数值字段");
              else if (!isInt(v) || Math.abs(v) > 3) err(`${rp}.effect.${k}`, "effect 修正须为 −3..3 的整数");
            }
          }
        });
      }
      // 史实钩沉
      const h = act.history;
      if (!isPlainObject(h)) {
        err(`${p}.history`, "缺少 history 对象");
      } else {
        if (!isNonEmptyString(h.narrative)) err(`${p}.history.narrative`, "白话史实不能为空");
        if (!isNonEmptyString(h.boundary)) err(`${p}.history.boundary`, "史实边界声明不能为空");
        else if (!h.boundary.includes("史实边界")) err(`${p}.history.boundary`, "史实边界声明须以「史实边界」标明分区");
        if (!Array.isArray(h.quotes) || h.quotes.length === 0) {
          err(`${p}.history.quotes`, "quotes 须为非空数组");
        } else {
          h.quotes.forEach((q, qi) => {
            const qp = `${p}.history.quotes[${qi}]`;
            if (!isPlainObject(q)) return err(qp, "书证须为对象");
            if (!isNonEmptyString(q.text)) err(`${qp}.text`, "原文书证不能为空");
            if (!isNonEmptyString(q.citation)) err(`${qp}.citation`, "书证须注明卷次出处");
            if (!SOURCE_TYPES.includes(q.source_type)) {
              err(`${qp}.source_type`, `source_type 非法：${String(q.source_type)}`);
            }
          });
        }
        if (!Array.isArray(h.sources) || h.sources.length === 0) {
          err(`${p}.history.sources`, "sources 须为非空数组");
        } else {
          h.sources.forEach((s, si) => {
            const sp = `${p}.history.sources[${si}]`;
            if (!isPlainObject(s)) return err(sp, "出处表项须为对象");
            for (const k of ["title", "volume", "summary"]) {
              if (!isNonEmptyString(s[k])) err(`${sp}.${k}`, `${k} 须为非空字符串`);
            }
            if (!SOURCE_TYPES.includes(s.source_type)) {
              err(`${sp}.source_type`, `source_type 非法：${String(s.source_type)}`);
            }
          });
        }
      }
    });
  }

  // —— 可选：终局 ——
  if (json.ending !== undefined) {
    if (!isPlainObject(json.ending) || !isNonEmptyString(json.ending.title) || !isNonEmptyString(json.ending.text)) {
      err("ending", "ending 须含非空 title 与 text");
    }
  }

  return { ok: errors.length === 0, errors };
}

/**
 * 加载姓氏参数包：仅接受同源相对路径 JSON。
 * 网络/解析失败抛 E-001；schema 或出处分级非法抛 E-002。
 */
export async function loadPack(url) {
  if (typeof url !== "string" || !url.length || /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("//") || url.startsWith("..")) {
    throw new GameError("E-001", `仅接受同源相对路径：${String(url)}`);
  }
  let res;
  try {
    res = await fetch(url, { headers: { Accept: "application/json" } });
  } catch (e) {
    throw new GameError("E-001", `无法读取参数包：${e && e.message ? e.message : e}`);
  }
  if (!res || !res.ok) throw new GameError("E-001", `参数包不存在或不可读（HTTP ${res ? res.status : "?"}）`);
  let json;
  try {
    json = await res.json();
  } catch (e) {
    throw new GameError("E-001", "参数包不是合法 JSON");
  }
  const v = validatePack(json);
  if (!v.ok) {
    const first = v.errors[0];
    throw new GameError("E-002", `${first.path}：${first.message}（共 ${v.errors.length} 项）`);
  }
  return json;
}
