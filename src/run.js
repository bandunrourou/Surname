// M-02/M-03 回合流程控制器（纯逻辑，不触 DOM 与存储）
import { GameError } from "./errors.js";
import { initialState, step, decay, cloneState, FIELD_LABELS } from "./engine.js";
import { evaluateGates, resolveRoute, findRoute } from "./gates.js";

export const SNAPSHOT_VERSION = 1;

export class Run {
  constructor(pack) {
    this.pack = pack;
    this.reset();
  }

  /** 回到幕一初值，清空当前局一切临时记录（不影响试玩记录） */
  reset() {
    const first = this.pack.acts[0];
    this.actIdx = 0;
    this.left = first.cd;
    this.seasonIndex = 0;
    this.state = initialState(this.pack);
    this.phase = "planning"; // planning | choosing | scroll | ended
    this.eligible = []; // 当前达标路线对象数组
    this.chosen = null; // 所选路线对象；null 且 phase=scroll 表示失败
    this.unlocked = 0; // 已看完史实钩沉卷轴的幕数
    this.allocs = []; // 本局逐季分配
    this.routeIds = []; // 本局逐幕所选路线 id
    this.seasonLog = []; // {actIdx, seasonIndex, alloc, notes, state}
    this.outcome = null; // success | failed
    this.finished = false;
    this.allocDraft = { t: 0, b: 0, o: 0, w: 0 };
    this.ending = null;
    return this;
  }

  get act() {
    return this.pack.acts[this.actIdx];
  }

  get isLastAct() {
    return this.actIdx === this.pack.acts.length - 1;
  }

  get canAdvance() {
    return this.phase === "planning" && this.left > 0 && !this.finished;
  }

  /** 是否处于需要玩家在卷轴/择路界面处理的阶段 */
  get awaitingPlayer() {
    return this.phase === "choosing" || this.phase === "scroll";
  }

  advance(alloc) {
    if (!this.canAdvance) throw new GameError("E-005", "当前阶段不可回合推演");
    if (this.allocs.length + this.routeIds.length < 0) throw new GameError("E-005", "状态异常");
    const season = this.seasonIndex;
    const { next, notes } = step(this.state, alloc, season, this.act);
    const before = cloneState(this.state);
    this.state = next;
    const snapAlloc = { t: alloc.t, b: alloc.b, o: alloc.o, w: alloc.w };
    this.allocs.push(snapAlloc);
    this.seasonLog.push({
      actIdx: this.actIdx,
      seasonIndex: season,
      alloc: snapAlloc,
      notes: notes.slice(),
      before,
      state: cloneState(next),
    });
    this.left -= 1;
    this.seasonIndex += 1;
    if (this.left === 0) {
      this.eligible = evaluateGates(this.state, this.act);
      if (this.eligible.length === 0) {
        this.phase = "scroll"; // 全不达标：直接进入失败结算卷轴
        this.chosen = null;
      } else {
        this.phase = "choosing";
      }
    }
    return { next: cloneState(next), notes, phase: this.phase, eligible: this.eligible.slice(), left: this.left };
  }

  /** 幕末择路：只接受当前达标路线，失败时不可调用 */
  choose(routeId) {
    if (this.phase !== "choosing") throw new GameError("E-003", "当前不在择路阶段");
    const eligible = evaluateGates(this.state, this.act);
    const route = eligible.find((r) => r.id === routeId);
    if (!route) {
      const exists = this.act.routes.some((r) => r.id === routeId);
      throw new GameError("E-003", exists ? `路线「${routeId}」尚未达标，不可选择` : `路线「${routeId}」不存在`);
    }
    this.state = resolveRoute(this.state, routeId, this.act);
    this.chosen = route;
    this.routeIds.push(routeId);
    this.phase = "scroll";
    return { route, state: cloneState(this.state) };
  }

  /**
   * 关闭史实钩沉卷轴：累加解锁幕数；失败或终幕则结束本局，否则入下一幕（含世易损耗）。
   */
  concludeScroll() {
    if (this.phase !== "scroll") throw new GameError("E-003", "当前没有待阅的史实钩沉卷轴");
    this.unlocked = Math.max(this.unlocked, this.actIdx + 1);
    if (this.chosen === null) {
      this.phase = "ended";
      this.outcome = "failed";
      this.finished = true;
      return { ended: true, failed: true, outcome: "failed" };
    }
    if (this.isLastAct) {
      this.phase = "ended";
      this.outcome = "success";
      this.finished = true;
      return { ended: true, failed: false, outcome: "success" };
    }
    this.actIdx += 1;
    this.state = decay(this.state);
    this.left = this.act.cd;
    this.seasonIndex = 0;
    this.eligible = [];
    this.chosen = null;
    this.phase = "planning";
    this.allocDraft = { t: 0, b: 0, o: 0, w: 0 };
    return { ended: false, failed: false, actIdx: this.actIdx };
  }

  /** 试玩记录条目（M-07） */
  playLogEntry(ts = Date.now()) {
    return {
      ts,
      packId: this.pack.meta.id,
      surname: this.pack.meta.surname,
      allocs: this.allocs.map((a) => ({ ...a })),
      routes: this.routeIds.slice(),
      outcome: this.outcome || (this.chosen === null && this.finished ? "failed" : "unfinished"),
      actsReached: this.actIdx + 1,
      ending: this.ending || null,
      finalState: cloneState(this.state),
    };
  }

  snapshot() {
    return {
      version: SNAPSHOT_VERSION,
      packId: this.pack.meta.id,
      actIdx: this.actIdx,
      left: this.left,
      seasonIndex: this.seasonIndex,
      state: cloneState(this.state),
      phase: this.phase,
      eligibleIds: this.eligible.map((r) => r.id),
      chosenId: this.chosen ? this.chosen.id : null,
      unlocked: this.unlocked,
      allocs: this.allocs.map((a) => ({ ...a })),
      routeIds: this.routeIds.slice(),
      seasonLog: this.seasonLog.map((e) => ({
        actIdx: e.actIdx,
        seasonIndex: e.seasonIndex,
        alloc: { ...e.alloc },
        notes: e.notes.slice(),
        before: cloneState(e.before),
        state: cloneState(e.state),
      })),
      historyLog: this.seasonLog.map((e) => ({
        actIdx: e.actIdx,
        seasonIndex: e.seasonIndex,
        alloc: { ...e.alloc },
        notes: e.notes.slice(),
      })),
      outcome: this.outcome,
      finished: this.finished,
      ending: this.ending,
      allocDraft: { ...this.allocDraft },
    };
  }

  /** 从存档恢复；版本或参数包不匹配时抛 E-004（不修改当前实例） */
  restore(snap) {
    if (!snap || typeof snap !== "object") throw new GameError("E-004", "存档为空或格式错误");
    if (snap.version !== SNAPSHOT_VERSION) {
      throw new GameError("E-004", `存档版本 ${String(snap.version)} 与当前版本 ${SNAPSHOT_VERSION} 不一致`);
    }
    if (snap.packId !== this.pack.meta.id) {
      throw new GameError("E-004", `存档参数包 ${String(snap.packId)} 与当前参数包 ${this.pack.meta.id} 不一致`);
    }
    const acts = this.pack.acts;
    const actIdx = snap.actIdx;
    if (!Number.isInteger(actIdx) || actIdx < 0 || actIdx >= acts.length) {
      throw new GameError("E-004", "存档幕次越界");
    }
    const act = acts[actIdx];
    if (!Number.isInteger(snap.left) || snap.left < 0 || snap.left > act.cd) {
      throw new GameError("E-004", "存档倒计时越界");
    }
    if (!Number.isInteger(snap.seasonIndex) || snap.seasonIndex < 0 || snap.seasonIndex > act.cd) {
      throw new GameError("E-004", "存档季序号越界");
    }
    const phases = ["planning", "choosing", "scroll", "ended"];
    if (!phases.includes(snap.phase)) throw new GameError("E-004", "存档阶段非法");
    const st = initialState(this.pack);
    if (!snap.state || typeof snap.state !== "object") throw new GameError("E-004", "存档状态缺失");
    for (const f of Object.keys(st)) {
      if (f === "lean") {
        st.lean = snap.state.lean ?? null;
      } else {
        const v = snap.state[f];
        if (!Number.isFinite(v)) throw new GameError("E-004", `存档状态字段 ${f} 非法`);
        st[f] = v;
      }
    }
    const routeIds = Array.isArray(snap.routeIds) ? snap.routeIds.slice() : [];
    let eligible = [];
    let chosen = null;
    if (snap.phase === "choosing" || snap.phase === "scroll") {
      eligible = evaluateGates(st, act);
    }
    if (snap.chosenId) {
      chosen = findRoute(act, snap.chosenId);
      if (!chosen) throw new GameError("E-004", "存档所含路线不存在");
    }
    if (snap.phase === "choosing" && eligible.length === 0) {
      throw new GameError("E-004", "存档择路阶段却无可选路线");
    }
    if (snap.phase === "scroll" && !chosen && eligible.length > 0 && snap.chosenId) {
      throw new GameError("E-004", "存档结算路线非法");
    }

    // 全部校验通过后再写入实例
    this.actIdx = actIdx;
    this.left = snap.left;
    this.seasonIndex = snap.seasonIndex;
    this.state = st;
    this.phase = snap.phase;
    this.eligible = eligible;
    this.chosen = chosen;
    this.unlocked = Number.isInteger(snap.unlocked) ? Math.min(Math.max(snap.unlocked, 0), acts.length) : 0;
    this.allocs = Array.isArray(snap.allocs) ? snap.allocs.map((a) => ({ ...a })) : [];
    this.routeIds = routeIds;
    this.seasonLog = Array.isArray(snap.seasonLog)
      ? snap.seasonLog.map((e) => ({
          actIdx: e.actIdx,
          seasonIndex: e.seasonIndex,
          alloc: { ...e.alloc },
          notes: Array.isArray(e.notes) ? e.notes.slice() : [],
          before: e.before ? { ...e.before } : cloneState(st),
          state: e.state ? { ...e.state } : cloneState(st),
        }))
      : [];
    this.outcome = snap.outcome === "success" || snap.outcome === "failed" ? snap.outcome : null;
    this.finished = Boolean(snap.finished);
    this.ending = snap.ending || null;
    this.allocDraft =
      snap.allocDraft && ["t", "b", "o", "w"].every((k) => Number.isInteger(snap.allocDraft[k]))
        ? { ...snap.allocDraft }
        : { t: 0, b: 0, o: 0, w: 0 };
    return this;
  }

  /** 当前状态字段的中文摘要（调试/测试用） */
  describeState() {
    return Object.keys(FIELD_LABELS)
      .map((k) => `${FIELD_LABELS[k]} ${this.state[k]}`)
      .join(" · ");
  }
}
