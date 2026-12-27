// 基线继承器：把 data/surnames/<id>.json 已有五幕转成数据表节点
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

export function baseMeta(id) {
  const p = JSON.parse(fs.readFileSync(path.join(root, "data/surnames", `${id}.json`), "utf8"));
  const m = p.meta;
  const commandery = (m.title || "").replace(/五幕$/, "") || m.place;
  return {
    id, surname: m.surname, reading: m.reading, era: m.era, place: m.place,
    commandery, title: `${commandery}十二幕`, prefix: `bx${id.replace(/[^a-z0-9]/g, "")}`,
    places: (m.migration && m.migration.places) || [m.place],
  };
}

function cleanBoundary(b) {
  return b.replace(/^史实边界[:：]\s*/, "")
    .replace(/[。；;]\s*(本幕)?三条?路线[^。]*属[^。]*推演[^\n]*$/u, "")
    .replace(/[。；;]\s*三路线[^。]*推演[^\n]*$/u, "")
    .replace(/[。；;]?\s*所引皆传世文献[^\n]*$/u, "")
    .replace(/[。；;]\s*$/u, "");
}

export function baseNodes(id) {
  const p = JSON.parse(fs.readFileSync(path.join(root, "data/surnames", `${id}.json`), "utf8"));
  return p.acts.map((a, i) => ({
    y: a.year,
    k: `base${i + 1}`,
    t: a.title.replace(/^幕[一二三四五六七八九十百]+ · /u, ""),
    era: a.era, yl: a.yearLabel, ev: a.event, p: a.place,
    n: a.history.narrative,
    q: a.history.quotes.map((x) => [x.source_type, x.text, x.citation]),
    s: a.history.sources.map((x) => [x.source_type, x.title, x.volume, x.summary]),
    b: cleanBoundary(a.history.boundary),
    r: a.routes.map((x) => `${x.name}|${x.outcome}`),
    se: a.season_events, f: a.failure.outcome, tpl: a.template_id, figs: a.figures,
  }));
}
