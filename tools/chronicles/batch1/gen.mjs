#!/usr/bin/env node
// 第一批十二姓编纂稿生成器：tools/chronicles/batch1/data.mjs → tools/chronicles/<id>.mjs
// 数据表只写史料核心，季事／路线 id／人物／模板／边界尾句由本脚本统一套用既有体例。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATA } from "./data.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, "..");
const CN = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十"];
const FIGS = {
  shanggu: ["shanggu_chief", "shanggu_shaman", "shanggu_farmer", "shanggu_potter"],
  shangzhou: ["shangzhou_lord", "shangzhou_minister", "shangzhou_field_farmer", "shangzhou_bronze_smith"],
  qinhan: ["qinhan_clan_elder", "qinhan_magistrate", "qinhan_officer", "qinhan_scholar"],
  weijin: ["weijin_clan_head", "weijin_scholar_wei", "weijin_official_longguan", "weijin_general_liangdang"],
  suitang: ["suitang_clan_elder", "suitang_official_qing", "suitang_general_mingguang", "suitang_scholar_jinshi"],
  songyuan: ["songyuan_clan_head_song", "songyuan_official_song", "songyuan_scholar_song", "songyuan_general_song"],
  ming: ["ming_clan_head", "ming_official_ming", "ming_daopao_scholar", "ming_general_ming"],
};
const TPL = {
  shanggu: "shangzhou_enfeoffment",
  shangzhou: "shangzhou_enfeoffment",
  qinhan: "qinhan_capital_office",
  weijin: "weijin_court_hall",
  suitang: "suitang_capital_office",
  songyuan: "songyuan_genealogy_hall",
  ming: "ming_ancestral_hall",
};
function period(y) {
  if (y < -2070) return "shanggu";
  if (y < -221) return "shangzhou";
  if (y < 220) return "qinhan";
  if (y < 589) return "weijin";
  if (y < 907) return "suitang";
  if (y < 1368) return "songyuan";
  return "ming";
}
const q = (s) => JSON.stringify(s);
const arr = (xs, ind) => "[\n" + xs.map((x) => ind + "  " + (Array.isArray(x) ? "[" + x.map(q).join(", ") + "]" : q(x))).join(",\n") + "\n" + ind + "]";

function seasons(nd) {
  if (nd.se) return nd.se;
  const [r0, r1, r2] = nd.r.map((x) => x.split("|")[0]);
  const src = nd.q[0][1].replace(/[「」『』]/g, "").slice(0, 46);
  return [
    `春：${nd.ev}`,
    `夏：${src}（${nd.q[0][2]}所载）。`,
    `冬：本支或${r0}、或${r1}、或${r2}，${nd.b.split(/[；。]/)[0]}。`,
  ];
}
function build(d) {
  const nodes = d.nodes;
  const routeId = (i, j) => `${d.prefix}_r${i + 1}_${j + 1}`;
  const acts = nodes.map((nd, i) => {
    const p = period(nd.y);
    const se = seasons(nd);
    const rs = nd.r.map((x, j) => {
      const [name, outcome] = x.split("|");
      return [routeId(i, j), name, outcome.trim()];
    });
    const narrative = nd.n.length >= 40 ? nd.n : `${nd.n}${nd.q[0][1]}（${nd.q[0][2]}）。`;
    const boundary = `史实边界：${nd.b.replace(/[。；]$/, "")}。三路线属本支虚构推演；所引皆传世文献，不取谱牒增补。`;
    const fail = `${nd.ev}之际本支既不能${rs[0][1]}、又不能${rs[1][1]}，亦不能${rs[2][1]}，宗支散于${nd.p}。`;
    return {
      id: `${d.prefix}_act${i + 1}_${nd.k || `n${i + 1}`}`, title: `幕${CN[i]} · ${nd.t}`,
      era: nd.era, year: nd.y, yl: nd.yl, event: nd.ev, cd: se.length,
      place: nd.p, tpl: nd.tpl || TPL[p], figs: FIGS[p],
      seasons: se, routes: rs, fail,
      narrative, quotes: nd.q, sources: nd.s, boundary,
    };
  });
  const mig = d.mig;
  const migration = {
    route: routeId(mig.route[0], mig.route[1]),
    origin: mig.places[0],
    places: mig.places,
    stay: mig.stay.map(([i, j]) => routeId(i, j)),
    showActs: mig.showActs,
  };
  return { d, acts, migration };
}

let total = 0;
for (const d of DATA) {
  const { acts, migration } = build(d);
  const meta = {
    id: d.id, surname: d.surname, reading: d.reading, era: d.era, place: d.place,
    title: d.title, migration,
  };
  const src = {
    meta,
    lineage: {
      origin: d.origin, ancestralSeat: d.seat, commandery: d.commandery,
      hall: d.hall, branches: d.branches, disputed: d.disputed,
    },
    ending: { title: `${d.hall.split(" · ")[0]}遗绪 · ${CN[acts.length - 1]}幕终`, text: d.endingText },
    acts,
  };
  // 输出为与既有源稿同体例的可读 ES Module
  const L = [];
  L.push(`// 长跨度史志档案编纂稿`);
  L.push(`// ${d.surname}姓长跨度史志档案编纂稿（${d.era}，${acts[0].year}—${acts.at(-1).year}，${CN[acts.length]}幕）`);
  L.push(`export default {`);
  L.push(`  meta: {`);
  L.push(`    id: ${q(meta.id)}, surname: ${q(meta.surname)}, reading: ${q(meta.reading)}, era: ${q(meta.era)}, place: ${q(meta.place)},`);
  L.push(`    title: ${q(meta.title)},`);
  L.push(`    migration: {`);
  L.push(`      route: ${q(migration.route)},`);
  L.push(`      origin: ${q(migration.origin)},`);
  L.push(`      places: ${arr(migration.places, "      ")},`);
  L.push(`      stay: ${arr(migration.stay, "      ")},`);
  L.push(`      showActs: [${migration.showActs.join(", ")}],`);
  L.push(`    },`);
  L.push(`  },`);
  L.push(`  lineage: {`);
  L.push(`    origin: ${q(src.lineage.origin)},`);
  L.push(`    ancestralSeat: ${q(src.lineage.ancestralSeat)},`);
  L.push(`    commandery: ${arr(src.lineage.commandery, "    ")},`);
  L.push(`    hall: ${q(src.lineage.hall)},`);
  L.push(`    branches: ${arr(src.lineage.branches, "    ")},`);
  L.push(`    disputed: ${arr(src.lineage.disputed, "    ")},`);
  L.push(`  },`);
  L.push(`  ending: { title: ${q(src.ending.title)}, text: ${q(src.ending.text)} },`);
  L.push(``);
  L.push(`  acts: [`);
  for (const a of acts) {
    L.push(`    {`);
    L.push(`      id: ${q(a.id)}, title: ${q(a.title)}, era: ${q(a.era)}, year: ${a.year},`);
    L.push(`      yl: ${q(a.yl)}, event: ${q(a.event)},`);
    L.push(`      cd: ${a.cd}, place: ${q(a.place)}, tpl: ${q(a.tpl)},`);
    L.push(`      figs: ${arr(a.figs, "      ")},`);
    L.push(`      seasons: ${arr(a.seasons, "      ")},`);
    L.push(`      routes: ${arr(a.routes, "      ")},`);
    L.push(`      fail: ${q(a.fail)},`);
    L.push(`      narrative: ${q(a.narrative)},`);
    L.push(`      quotes: ${arr(a.quotes, "      ")},`);
    L.push(`      sources: ${arr(a.sources, "      ")},`);
    L.push(`      boundary: ${q(a.boundary)},`);
    L.push(`    },`);
  }
  L.push(`  ],`);
  L.push(`};`);
  fs.writeFileSync(path.join(outDir, `${d.id}.mjs`), L.join("\n") + "\n", "utf8");
  total += acts.length;
  console.log(`[OK] ${d.id} ${acts.length} 幕 → tools/chronicles/${d.id}.mjs`);
}
console.log(`第一批共 ${DATA.length} 姓、${total} 幕、${total * 3} 条路线`);
