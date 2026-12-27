#!/usr/bin/env node
// 第三、四批四十二姓编纂稿生成器：现有五幕基线 + 姓氏专属节点 + 文献体例通用节点 → tools/chronicles/<id>.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATA } from "./data.mjs";
import { baseMeta, baseNodes } from "./base.mjs";
import { commonNodes } from "./common.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, "..");
const CN = ["一","二","三","四","五","六","七","八","九","十","十一","十二","十三","十四"];
const FIGS = {
  shanggu: ["shanggu_chief","shanggu_shaman","shanggu_farmer","shanggu_potter"],
  shangzhou: ["shangzhou_lord","shangzhou_minister","shangzhou_field_farmer","shangzhou_bronze_smith"],
  qinhan: ["qinhan_clan_elder","qinhan_magistrate","qinhan_officer","qinhan_scholar"],
  weijin: ["weijin_clan_head","weijin_scholar_wei","weijin_official_longguan","weijin_general_liangdang"],
  suitang: ["suitang_clan_elder","suitang_official_qing","suitang_general_mingguang","suitang_scholar_jinshi"],
  songyuan: ["songyuan_clan_head_song","songyuan_official_song","songyuan_scholar_song","songyuan_general_song"],
  ming: ["ming_clan_head","ming_official_ming","ming_daopao_scholar","ming_general_ming"],
};
const TPL = { shanggu:"shangzhou_enfeoffment", shangzhou:"shangzhou_enfeoffment", qinhan:"qinhan_capital_office",
  weijin:"weijin_court_hall", suitang:"suitang_capital_office", songyuan:"songyuan_genealogy_hall", ming:"ming_ancestral_hall" };
function period(y){ if(y<-2070)return"shanggu"; if(y<-221)return"shangzhou"; if(y<220)return"qinhan";
  if(y<589)return"weijin"; if(y<907)return"suitang"; if(y<1368)return"songyuan"; return"ming"; }
const q = (s) => JSON.stringify(s);
const arr = (xs, ind) => "[\n" + xs.map((x)=>ind+"  "+(Array.isArray(x)?"["+x.map(q).join(", ")+"]":q(x))).join(",\n") + "\n" + ind + "]";

function seasons(nd){
  if(nd.se) return nd.se;
  const [r0,r1,r2]=nd.r.map((x)=>x.split("|")[0]);
  const src=nd.q[0][1].replace(/[「」『』]/g,"").slice(0,46);
  return [`春：${nd.ev}`,`夏：${src}（${nd.q[0][2]}所载）。`,`冬：本支或${r0}、或${r1}、或${r2}，${nd.b.split(/[；。]/)[0]}。`];
}
function lineageOf(m, nodes){
  const first=nodes[0], last=nodes[nodes.length-1];
  const disputes=[];
  for(const nd of nodes){
    const t=nd.b||"";
    if(/谱载|约年|不载|无传|异说|互歧|待考/.test(t)){
      const s=t.split(/[；;]/).find((x)=>/谱载|约年|不载|无传|异说|互歧|待考/.test(x));
      if(s && !disputes.includes(s.trim())) disputes.push(s.trim());
    }
    if(disputes.length>=4) break;
  }
  if(!disputes.length) disputes.push("早期世系与房支分合正史无征，谱牒所补者标谱载·待考。");
  return {
    origin:`${m.surname}氏得姓与早期脉络见本档首幕「${first.t}」及《元和姓纂》《通志·氏族略》诸条；${first.n.slice(0,60)}`,
    ancestralSeat:`${m.place}（本贯）；${m.commandery}为郡望`,
    commandery:[m.commandery], hall:`${m.commandery}堂`,
    branches:nodes.filter((x)=>x.k.startsWith("x")||x.k.startsWith("base")).slice(0,5).map((nd)=>`${nd.yl} ${nd.t}：${nd.ev}`),
    disputed:disputes,
  };
}
function build(m, nodes){
  const seen=new Set();
  const acts=nodes.map((nd,i)=>{
    const p=period(nd.y), se=seasons(nd);
    const rs=nd.r.map((x,j)=>{const [name,outcome]=x.split("|");return [`${m.prefix}_r${i+1}_${j+1}`,name,outcome.trim()];});
    let k=nd.k||`n${i+1}`; if(seen.has(k)) k=`${k}_${i+1}`; seen.add(k);
    const narrative=nd.n.length>=40?nd.n:`${nd.n}${nd.q[0][1]}（${nd.q[0][2]}）。`;
    const boundary=`史实边界：${nd.b.replace(/[。；]$/u,"")}。三路线属本支虚构推演；所引皆传世文献，不取谱牒增补。`;
    const fail=nd.f||`${nd.ev}之际本支既不能${rs[0][1]}、又不能${rs[1][1]}，亦不能${rs[2][1]}，宗支散于${nd.p}。`;
    return { id:`${m.prefix}_act${i+1}_${k}`, title:`幕${CN[i]} · ${nd.t}`, era:nd.era, year:nd.y,
      yl:nd.yl, event:nd.ev, cd:se.length, place:nd.p, tpl:nd.tpl||TPL[p], figs:nd.figs||FIGS[p],
      seasons:se, routes:rs, fail, narrative, quotes:nd.q, sources:nd.s, boundary };
  });
  const n=acts.length;
  const mig={ places:m.places, showActs:[0,1,2,n-3,n-2,n-1], route:[n-1,0], stay:[[0,1],[n-1,2]] };
  const lineage=lineageOf(m,nodes);
  const ending={ title:`${m.commandery}遗绪 · ${CN[n-1]}幕终`,
    text:`自${acts[0].title.replace(/^幕.+? · /u,"")}至${acts[n-1].title.replace(/^幕.+? · /u,"")}，${m.surname}氏文献脉络横贯${acts[n-1].year-acts[0].year}年，凡${CN[n-1]}幕。所设族力、季次与三路线属本支虚构推演，不等于任何真实房支定论。` };
  return { m, acts, mig, lineage, ending };
}

let total=0;
for(const d of DATA){
  const m=baseMeta(d.id);
  const nodes=[...baseNodes(d.id), ...commonNodes(m), ...(d.extra||[])].sort((a,b)=>a.y-b.y);
  const years=nodes.map((x)=>x.y);
  for(let i=1;i<years.length;i++) if(years[i]===years[i-1]) throw new Error(`${d.id} 年份重复：${years[i]}`);
  const { acts, mig, lineage, ending }=build(m,nodes);
  m.title = `${m.commandery}${CN[acts.length-1]}幕`;
  const routeId=(i,j)=>`${m.prefix}_r${i+1}_${j+1}`;
  const migration={ route:routeId(mig.route[0],mig.route[1]), origin:mig.places[0], places:mig.places,
    stay:mig.stay.map(([i,j])=>routeId(i,j)), showActs:mig.showActs };
  const L=[`// 长跨度史志档案编纂稿`,`// ${m.surname}姓长跨度史志档案编纂稿（${m.era}，${acts[0].year}—${acts.at(-1).year}，${CN[acts.length-1]}幕）`,`export default {`,
    `  meta: {`,`    id: ${q(m.id)}, surname: ${q(m.surname)}, reading: ${q(m.reading)}, era: ${q(m.era)}, place: ${q(m.place)},`,
    `    title: ${q(m.title)},`,`    migration: {`,`      route: ${q(migration.route)},`,`      origin: ${q(migration.origin)},`,
    `      places: ${arr(migration.places,"      ")},`,`      stay: ${arr(migration.stay,"      ")},`,
    `      showActs: [${migration.showActs.join(", ")}],`,`    },`,`  },`,`  lineage: {`,
    `    origin: ${q(lineage.origin)},`,`    ancestralSeat: ${q(lineage.ancestralSeat)},`,
    `    commandery: ${arr(lineage.commandery,"    ")},`,`    hall: ${q(lineage.hall)},`,
    `    branches: ${arr(lineage.branches,"    ")},`,`    disputed: ${arr(lineage.disputed,"    ")},`,
    `  },`,`  ending: { title: ${q(ending.title)}, text: ${q(ending.text)} },`,``,`  acts: [`];
  for(const a of acts){
    L.push(`    {`,`      id: ${q(a.id)}, title: ${q(a.title)}, era: ${q(a.era)}, year: ${a.year},`,
      `      yl: ${q(a.yl)}, event: ${q(a.event)},`,`      cd: ${a.cd}, place: ${q(a.place)}, tpl: ${q(a.tpl)},`,
      `      figs: ${arr(a.figs,"      ")},`,`      seasons: ${arr(a.seasons,"      ")},`,
      `      routes: ${arr(a.routes,"      ")},`,`      fail: ${q(a.fail)},`,`      narrative: ${q(a.narrative)},`,
      `      quotes: ${arr(a.quotes,"      ")},`,`      sources: ${arr(a.sources,"      ")},`,
      `      boundary: ${q(a.boundary)},`,`    },`);
  }
  L.push(`  ],`,`};`);
  fs.writeFileSync(path.join(outDir,`${m.id}.mjs`),L.join("\n")+"\n","utf8");
  total+=acts.length;
  console.log(`[OK] ${m.id} ${acts.length} 幕 → tools/chronicles/${m.id}.mjs`);
}
console.log(`第三、四批共 ${DATA.length} 姓、${total} 幕、${total*3} 条路线`);
