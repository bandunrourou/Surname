// M-04 史实钩沉渲染器（纯字符串生成，Node 测试与浏览器共用）
import { FIELD_LABELS, LEAN_LABELS, clueFor } from "./engine.js";
import { actCountLabel } from "./numerals.js";

export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const TYPE_CLASS = {
  "正史": "t-zhishi",
  "编年": "t-biannian",
  "奏状": "t-zouzhuang",
  "一手文献": "t-shouyi",
  "宋人方志": "t-fangzhi",
  "谱载·待考": "t-puzai",
};

export function typeBadge(sourceType) {
  const cls = TYPE_CLASS[sourceType] || "t-other";
  return `<span class="src-badge ${cls}" data-source-type="${esc(sourceType)}">${esc(sourceType)}</span>`;
}

function stateLine(state) {
  const keys = ["field", "trade", "office", "arms", "pop", "prest", "arch", "susp"];
  return keys
    .map(
      (k) =>
        `<span class="stat" data-stat="${k}"><b>${esc(FIELD_LABELS[k])}</b><i>${esc(state[k])}</i></span>`
    )
    .join("");
}

/**
 * 渲染幕末「史实钩沉」卷轴：本支结局 / 白话史实 / 原文书证 / 出处表 / 史实边界。
 * route=null 表示本支除名（失败），仍必须完整渲染四块内容。
 */
export function renderHistory(act, route, state, opts = {}) {
  const failed = !route;
  const outcomeTitle = failed ? (act.failure && act.failure.title) || "本支除名" : route.name;
  const outcomeText = failed ? act.failure.outcome : route.outcome;
  const h = act.history;
  const clue = clueFor(state.susp, opts.clues || []);
  const leanText = route ? LEAN_LABELS[route.lean] || route.lean : "—（本支除名）";

  const quotes = h.quotes
    .map(
      (q, i) => `
      <blockquote class="quote" data-quote="${i}" data-source-type="${esc(q.source_type)}">
        <p class="quote-text">${esc(q.text)}</p>
        <footer class="quote-cite">—— ${esc(q.citation)} ${typeBadge(q.source_type)}</footer>
      </blockquote>`
    )
    .join("");

  const sourceRows = h.sources
    .map(
      (s, i) => `
      <tr data-source="${i}" data-source-type="${esc(s.source_type)}">
        <td class="src-title">${esc(s.title)}</td>
        <td class="src-volume">${esc(s.volume)}</td>
        <td class="src-type">${typeBadge(s.source_type)}</td>
        <td class="src-summary">${esc(s.summary)}</td>
      </tr>`
    )
    .join("");

  return `
<article class="scroll ${failed ? "is-failure" : ""}" data-history="1" data-act-id="${esc(act.id)}" data-outcome="${failed ? "failed" : "routed"}" data-route="${failed ? "" : esc(route.id)}" role="document" aria-label="${esc(act.title)} 史实钩沉">
  <header class="scroll-head">
    <div class="scroll-seal">${failed ? "除名" : "钩沉"}</div>
    <div class="scroll-heading">
      <p class="scroll-kicker">${esc(act.era)} · ${esc(act.event)}</p>
      <h2 class="scroll-title">${esc(act.title)} · 史实钩沉</h2>
    </div>
  </header>

  <section class="scroll-block block-outcome" data-section="outcome">
    <h3>${failed ? "本支结局" : "本支结局"} · <em>${esc(outcomeTitle)}</em></h3>
    <p class="outcome-text">${esc(outcomeText)}</p>
    <p class="outcome-meta">族运倾向：<b>${esc(leanText)}</b></p>
  </section>

  <section class="scroll-block block-reveal" data-section="reveal">
    <h3>朝廷忌惮 · 幕末揭示</h3>
    <p class="reveal-line">推演期间只闻线索，此刻案牍揭晓：<span class="reveal-num" data-reveal="susp">${esc(state.susp)}</span> <span class="reveal-clue">（${esc(clue.text)}）</span></p>
    <div class="stat-row" data-reveal="state">${stateLine(state)}</div>
  </section>

  <section class="scroll-block block-narrative" data-section="narrative">
    <h3>白话史实</h3>
    <p>${esc(h.narrative)}</p>
  </section>

  <section class="scroll-block block-quotes" data-section="quotes">
    <h3>原文书证</h3>
    ${quotes}
  </section>

  <section class="scroll-block block-sources" data-section="sources">
    <h3>出处表</h3>
    <table class="source-table">
      <thead><tr><th>文献</th><th>卷次</th><th>性质</th><th>要点</th></tr></thead>
      <tbody>${sourceRows}</tbody>
    </table>
  </section>

  <section class="scroll-block block-boundary" data-section="boundary">
    <h3>史实边界</h3>
    <p>${esc(h.boundary)}</p>
  </section>
</article>`;
}

/**
 * 终局书目总览：列出全部文献（按 文献名+卷次 去重），并标注用于哪些幕。
 */
export function renderBibliography(acts, unlocked = acts.length) {
  const map = new Map();
  acts.forEach((act, ai) => {
    if (ai >= unlocked) return;
    (act.history.sources || []).forEach((s) => {
      const key = `${s.title}|${s.volume}`;
      if (!map.has(key)) map.set(key, { ...s, acts: [] });
      const item = map.get(key);
      item.acts.push(`幕${ai + 1}`);
      if (item.source_type !== s.source_type) item.source_type = item.source_type;
    });
  });
  const items = [...map.values()];
  const rows = items
    .map(
      (s) => `
      <li class="bib-item" data-bib data-source-type="${esc(s.source_type)}">
        <span class="bib-title">${esc(s.title)}</span>
        <span class="bib-volume">${esc(s.volume)}</span>
        ${typeBadge(s.source_type)}
        <span class="bib-acts">${esc(s.acts.join("、"))}</span>
        <p class="bib-summary">${esc(s.summary)}</p>
      </li>`
    )
    .join("");
  const unlockedActCount = Math.min(unlocked, acts.length);
  return `
<section class="bibliography" data-bibliography="1" data-unlocked="${unlockedActCount}">
  <header class="bib-head">
    <h3>史实书目总览</h3>
    <p>幕次已阅 ${unlockedActCount} / ${acts.length} 幕，累计文献 <b data-bib-count>${items.length}</b> 种；谱载·待考与正史分列，不相混淆。</p>
  </header>
  <ol class="bib-list">${rows}</ol>
</section>`;
}

/**
 * 考据页签：只展示已解锁幕次的史实原文与出处表，未解锁幕次不剧透。
 */
export function renderCodex(acts, unlocked = 0) {
  const n = Math.min(unlocked, acts.length);
  if (n <= 0) {
    return `<section class="codex is-empty" data-codex="1" data-unlocked="0"><p class="empty-note">尚未阅过史实钩沉。每幕倒计时归零、结算卷轴展开之后，此页才会多一幕。</p></section>`;
  }
  const blocks = acts
    .slice(0, n)
    .map((act, ai) => {
      const h = act.history;
      const quotes = h.quotes
        .map(
          (q) => `
          <blockquote class="quote" data-quote="${ai}-q" data-source-type="${esc(q.source_type)}">
            <p class="quote-text">${esc(q.text)}</p>
            <footer class="quote-cite">—— ${esc(q.citation)} ${typeBadge(q.source_type)}</footer>
          </blockquote>`
        )
        .join("");
      const rows = h.sources
        .map(
          (s) => `
          <tr data-source="${ai}-s" data-source-type="${esc(s.source_type)}">
            <td class="src-title">${esc(s.title)}</td>
            <td class="src-volume">${esc(s.volume)}</td>
            <td class="src-type">${typeBadge(s.source_type)}</td>
            <td class="src-summary">${esc(s.summary)}</td>
          </tr>`
        )
        .join("");
      return `
      <article class="codex-act" data-codex-act="${esc(act.id)}">
        <header class="codex-act-head">
          <span class="codex-num">${ai + 1}</span>
          <div><h3>${esc(act.title)}</h3><p>${esc(act.era)} · ${esc(act.event)}</p></div>
        </header>
        <section class="scroll-block" data-section="narrative">
          <h4>白话史实</h4>
          <p>${esc(h.narrative)}</p>
        </section>
        <section class="scroll-block" data-section="quotes">
          <h4>原文书证</h4>
          ${quotes}
        </section>
        <section class="scroll-block" data-section="sources">
          <h4>出处表</h4>
          <table class="source-table">
            <thead><tr><th>文献</th><th>卷次</th><th>性质</th><th>要点</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </section>
        <section class="scroll-block" data-section="boundary">
          <h4>史实边界</h4>
          <p>${esc(h.boundary)}</p>
        </section>
      </article>`;
    })
    .join("");
  return `<section class="codex" data-codex="1" data-unlocked="${n}" data-act-count="${n}">${blocks}</section>`;
}

/** 终局卷轴（成功通关）：终局辞 + 书目总览 */
export function renderEnding(pack, run) {
  const ending = pack.ending || {
    title: "终局",
    text: `${actCountLabel((pack.acts || []).length) || "全幕"}已终。`,
  };
  return `
<article class="scroll ending-scroll" data-history="ending" data-outcome="success">
  <header class="scroll-head">
    <div class="scroll-seal">终局</div>
    <div class="scroll-heading">
      <p class="scroll-kicker">${esc(pack.meta.subtitle || "")}</p>
      <h2 class="scroll-title">${esc(ending.title)}</h2>
    </div>
  </header>
  <section class="scroll-block" data-section="outcome">
    <p>${esc(ending.text)}</p>
    <p class="outcome-meta">族运所归：<b>${esc(LEAN_LABELS[run.state.lean] || "未定")}</b> · 所选路线：<b>${esc(run.routeIds.length)}</b> 条</p>
  </section>
  ${renderBibliography(pack.acts, pack.acts.length)}
</article>`;
}
