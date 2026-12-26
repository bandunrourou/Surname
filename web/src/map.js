// M-05 大地图与场景渲染（纯字符串生成；按年代自动切换时期的写实浅绛舆图底图、幕次庄点、迁徙连线、部曲阵势、倒计时牌、人物立绘与缩放视口）
// 仅用 docs/SDD.md §6.2 六色板及其透明度派生；不绘制行政边界／国界／历史疆界／争议地区。
// 经纬基准与 assets/maps/geo_data.json 一致：兰勃特等角圆锥投影（中央经线 100°E，标准纬线 25°N／50°N），
// 范围约 45°—150°E、0°—74°N（含域外缓冲：西伯利亚、中亚、日本、朝鲜半岛、中南半岛），画布 2600×1831；南海诸岛按真实比例汇入主图。

import { ERA_PLACES } from "./era_places.js";
import { WORLD_CITIES } from "./world_cities.js";

export { ERA_PLACES, WORLD_CITIES };

export const PALETTE = {
  paper: "#F6E7C1",
  ochre: "#E8C98A",
  ink: "#3A2C1E",
  teal: "#4E7778",
  cinnabar: "#A83424",
  gold: "#C99A4E",
};

// —— 七时期舆图：与 assets/maps/<id>_world.svg、tools/generate_world_maps.py PERIOD_META 同源 ——
// 年代分界与七时期资产一致：上古（前2070前）→商周→秦汉→魏晋→隋唐→宋元→明朝（1368起）；超出末年沿用明朝舆图。
export const MAP_PERIOD_ORDER = ["shanggu", "shangzhou", "qinhan", "weijin", "suitang", "songyuan", "ming"];

export const MAP_PERIODS = {
  shanggu: {
    name: "上古",
    full: "上古时期",
    seal: "上古",
    era: "远古—前2070",
    basis: "据考古都邑与《禹贡》大河故道",
  },
  shangzhou: {
    name: "商周",
    full: "商周时期",
    seal: "商周",
    era: "前2070—前221",
    basis: "据《中国历史地图集》第一册与殷墟、宗周—成周",
  },
  qinhan: {
    name: "秦汉",
    full: "秦汉时期",
    seal: "秦汉",
    era: "前221—220",
    basis: "据《史记》《汉书·地理志》与驰道直道",
  },
  weijin: {
    name: "魏晋",
    full: "魏晋时期",
    seal: "魏晋",
    era: "220—589",
    basis: "据《晋书》《宋书·州郡志》与侨置州郡",
  },
  suitang: {
    name: "隋唐",
    full: "隋唐时期",
    seal: "隋唐",
    era: "589—907",
    basis: "据大运河四段考与唐代州城体系",
  },
  songyuan: {
    name: "宋元",
    full: "宋元时期",
    seal: "宋元",
    era: "907—1368",
    basis: "据《宋史·河渠志》与义门陈氏文献",
  },
  ming: {
    name: "明朝",
    full: "明朝时期",
    seal: "明朝",
    era: "1368—1644",
    basis: "据《明史·食货志》与卫所海防",
  },
};

/** 按公元年份推断舆图时期（公元前为负数）；无法解析时回退宋元 */
export function periodForYear(year) {
  const y = Number(year);
  if (!Number.isFinite(y)) return "songyuan";
  if (y < -2070) return "shanggu";
  if (y < -221) return "shangzhou";
  if (y < 220) return "qinhan";
  if (y < 589) return "weijin";
  if (y < 907) return "suitang";
  if (y < 1368) return "songyuan";
  return "ming";
}

/** 当前幕（当前年代）对应的舆图时期：以幕次年份为准，缺年份时退回参数包显式时期／锚点起点／宋元 */
export function mapPeriodFor(pack, actIdx) {
  const act = pack && pack.acts ? pack.acts[actIdx] : null;
  if (act && act.year !== undefined && act.year !== null && act.year !== "") {
    const y = Number(act.year);
    if (Number.isFinite(y)) return periodForYear(y);
  }
  if (act && typeof act.period === "string" && MAP_PERIODS[act.period]) return act.period;
  const meta = (pack && pack.meta) || {};
  if (typeof meta.period === "string" && MAP_PERIODS[meta.period]) return meta.period;
  if (Array.isArray(meta.anchorRange) && Number.isFinite(Number(meta.anchorRange[0]))) {
    return periodForYear(Number(meta.anchorRange[0]));
  }
  return "songyuan";
}

/** 某时期写实底图的相对地址（与七时期地图 SVG 命名一致） */
export function worldMapHref(period, assetBase = "../assets/") {
  const id = MAP_PERIODS[period] ? period : "songyuan";
  return `${assetBase}maps/${id}_world.svg`;
}

/** 游戏内无底图文字底图（文字全部由前端按字号恒定＋缩放分级＋避让算法统一绘制） */
export function cleanMapHref(period, assetBase = "../assets/") {
  const id = MAP_PERIODS[period] ? period : "songyuan";
  return `${assetBase}maps/${id}_clean.svg`;
}

export function rgba(hex, a) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

const C = PALETTE;
const I = C.ink;
const PAPER = C.paper;
const GOLD = C.gold;
const TEAL = C.teal;
const RED = C.cinnabar;

// —— 与 tools/generate_world_maps.py 相同的兰勃特等角圆锥投影（画布 2600×1831，满幅无外框） ——
// 常量与 assets/maps/geo_data.json 的 projection 字段同源：n/F/rho0 为球面 LCC 参数，xmin/ymax/scale 为画布仿射。
export const MAP_W = 2600;
export const MAP_H = 1831;
const PROJ = {
  lon0: 100,
  lat0: 35,
  lat1: 25,
  lat2: 50,
  w: 2600,
  h: 1831,
  m: 0,
  n: 0.613718806622866,
  F: 1.947512242481974,
  rho0: 1.30459767519567,
  xmin: -1.082107977489403,
  ymax: 0.8189805476402694,
  scale: 1252.4171583466687,
};

export function project(lon, lat) {
  const rad = Math.PI / 180;
  const rho = PROJ.F / Math.pow(Math.tan(Math.PI / 4 + (Number(lat) * rad) / 2), PROJ.n);
  const theta = PROJ.n * (Number(lon) - PROJ.lon0) * rad;
  const X = rho * Math.sin(theta);
  const Y = PROJ.rho0 - rho * Math.cos(theta);
  const x = (X - PROJ.xmin) * PROJ.scale;
  const y = (PROJ.ymax - Y) * PROJ.scale;
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}

/** 铺满视口的起始缩放比（cover）：整张舆图无边框、无留白地直接铺满地图显示区 */
export function fitMapScale(pw, ph, w = MAP_W, h = MAP_H) {
  const vw = Number(pw) || 0;
  const vh = Number(ph) || 0;
  if (vw <= 0 || vh <= 0) return 0;
  return Math.max(vw / w, vh / h);
}

/**
 * 约束平移与缩放：比例限于 [minK, maxK]；铺满后放大只可平移、不露白。
 * 未指定坐标（初始/复位）时：横向溢出靠右（露出东南沿海与台湾），纵向溢出靠底（露出本贯与南海诸岛）。
 * @returns {{k:number, x:number, y:number}}
 */
export function clampMapView(view, pw, ph, minK, maxK, w = MAP_W, h = MAP_H) {
  const vw = Math.max(1, Number(pw) || 1);
  const vh = Math.max(1, Number(ph) || 1);
  const lo = Number(minK) > 0 ? Number(minK) : 0.01;
  const hi = Math.max(lo, Number(maxK) || lo * 4);
  const rawK = Number(view && view.k);
  const k = Math.min(hi, Math.max(lo, Number.isFinite(rawK) && rawK > 0 ? rawK : lo));
  const sw = w * k;
  const sh = h * k;
  let x = Number(view && view.x);
  let y = Number(view && view.y);
  if (!Number.isFinite(x)) x = sw > vw ? vw - sw : (vw - sw) / 2;
  if (!Number.isFinite(y)) y = sh > vh ? vh - sh : (vh - sh) / 2;
  if (sw <= vw + 0.5) x = (vw - sw) / 2;
  else x = Math.min(0, Math.max(vw - sw, x));
  if (sh <= vh + 0.5) y = (vh - sh) / 2;
  else y = Math.min(0, Math.max(vh - sh, y));
  return { k, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}

/** 以视口内某点为锚缩放（滚轮/双击/双指），随后交由 clampMapView 限位 */
export function zoomMapViewAt(view, pw, ph, minK, maxK, factor, cx, cy) {
  const base = clampMapView(view, pw, ph, minK, maxK);
  const k = Math.min(maxK, Math.max(minK, base.k * (Number(factor) || 1)));
  const ax = Number.isFinite(cx) ? cx : pw / 2;
  const ay = Number.isFinite(cy) ? cy : ph / 2;
  const ratio = k / base.k;
  return clampMapView({ k, x: ax - (ax - base.x) * ratio, y: ay - (ay - base.y) * ratio }, pw, ph, minK, maxK);
}

// 史实地点坐标（与 assets/maps/geo_data.json 宋元大地图同源）
export const PLACE_COORDS = {
  "江夏安陆": [113.69, 31.26],
  "武昌": [114.31, 30.4],
  "宁化石壁": [116.66, 26.26],
  "江州德安": [115.9, 29.33],
  "德安": [115.9, 29.33],
  "江州": [116.0, 29.71],
  "东佳书堂": [115.68, 29.42],
  "汴梁": [114.31, 34.8],
  "开封": [114.31, 34.8],
  "洪州": [115.86, 28.68],
  "光州": [115.05, 32.13],
  "弋阳": [115.05, 32.13],
  "固始": [115.65, 32.17],
  "汀州": [116.36, 25.84],
  "长汀": [116.36, 25.84],
  "建州": [118.32, 27.05],
  "福州": [119.3, 26.08],
  "邵武": [117.49, 27.34],
  "兴化": [119.01, 25.43],
  "泉州": [118.68, 24.87],
  "刺桐": [118.68, 24.87],
  // —— 七姓编纂新增地名 ——
  "建康": [118.78, 32.06],
  "江宁": [118.78, 32.06],
  "会稽": [120.58, 30.0],
  "临安": [120.15, 30.27],
  "杭州": [120.15, 30.27],
  "应天府": [115.65, 34.41],
  "商丘": [115.65, 34.41],
  "苏州": [120.58, 31.3],
  "吴县": [120.58, 31.3],
  "荻扁": [120.7, 31.44],
  "无锡": [120.3, 31.57],
  "寿张": [115.95, 36.02],
  "清河": [115.67, 37.06],
  "莘县": [115.67, 36.23],
  "大名": [115.15, 36.28],
  "太原": [112.55, 37.87],
  "临沂": [118.36, 35.1],
  "琅琊": [118.36, 35.1],
  "长安": [108.94, 34.34],
  "陇西": [104.63, 35.0],
  "江夏": [114.31, 30.4],
  "安陆": [113.69, 31.26],
  "彭城": [117.18, 34.26],
  "徐州": [117.18, 34.26],
  "荥阳": [113.38, 34.79],
  "宁化": [116.66, 26.26],
  "石壁": [116.6, 26.2],
  "上杭": [116.42, 25.05],
  "梅州": [116.12, 24.29],
  "程乡": [116.12, 24.29],
  "兴宁": [115.73, 24.15],
  "崖山": [113.05, 22.22],
  "新会": [113.03, 22.52],
  "金门": [118.32, 24.44],
  "料罗湾": [118.42, 24.42],
  "南安": [118.39, 24.96],
  "莆田": [119.01, 25.43],
  "湄洲": [119.12, 25.07],
  "台南": [120.21, 22.99],
  "安平": [120.16, 23.0],
  "澎湖": [119.57, 23.57],
};

// 义门分庄入闽细路（《舆地纪胜》《分庄记》所述南线示意）
export const MIGRATION_MIN = [
  [115.9, 29.33],
  [117.49, 27.34],
  [119.01, 25.43],
  [118.68, 24.87],
];

function findPlace(place) {
  if (!place) return null;
  if (PLACE_COORDS[place]) return PLACE_COORDS[place];
  for (const k of Object.keys(PLACE_COORDS)) {
    if (place.includes(k)) return PLACE_COORDS[k];
  }
  return null;
}

export function baseCoord(pack, actIdx) {
  const acts = pack && Array.isArray(pack.acts) ? pack.acts : [];
  const act = Number.isInteger(actIdx) ? acts[actIdx] : null;
  const actPlace = act && typeof act.place === "string" ? act.place : "";
  const p = actPlace || (pack && pack.meta ? pack.meta.place : "");
  const c = findPlace(p) || findPlace(pack && pack.meta ? pack.meta.place : "") || [116.0, 29.5];
  return { lon: c[0], lat: c[1], name: p || "本贯" };
}

const MIGRATION_DEFAULT_ROUTE = "rumin_kaiji";
const MIGRATION_DEFAULT_PLACES = ["江州德安", "邵武", "兴化", "泉州"];
const MIGRATION_DEFAULT_STAY = ["shouyimen_jiuzhuang", "fenzhuang_zili"];

/** 解析参数包声明的迁徙线（缺省回退陈姓义门分庄入闽线，兼容旧参数包与测试） */
export function migrationConfig(pack) {
  const m = (pack && pack.meta && pack.meta.migration) || {};
  const names = Array.isArray(m.places) && m.places.length >= 2 ? m.places : MIGRATION_DEFAULT_PLACES;
  const places = names
    .map((name) => {
      const c = findPlace(name);
      return c ? { name, lon: c[0], lat: c[1] } : null;
    })
    .filter(Boolean);
  const pts = places.length >= 2 ? places : MIGRATION_DEFAULT_PLACES.map((name) => {
    const c = findPlace(name);
    return { name, lon: c[0], lat: c[1] };
  });
  return {
    route: typeof m.route === "string" && m.route ? m.route : MIGRATION_DEFAULT_ROUTE,
    places: pts,
    stay: Array.isArray(m.stay) && m.stay.length ? m.stay : MIGRATION_DEFAULT_STAY,
    showActs: Array.isArray(m.showActs) ? m.showActs : null,
    fromAct: Number.isInteger(m.fromAct) ? m.fromAct : 0,
  };
}

/** 迁徙线状态：已择迁徙主路（已发生）为红色虚线，尚未发生一律为青绿色虚线；迁徙路线全程在舆图上展示 */
export function migrationState(actIdx, run, pack) {
  const cfg = migrationConfig(pack);
  const routeIds = (run && run.routeIds) || [];
  const chosenNow = run && run.chosen ? run.chosen.id : null;
  const picked = routeIds.includes(cfg.route) || chosenNow === cfg.route;
  const stay = cfg.stay.some((id) => routeIds.includes(id) || chosenNow === id);
  const show = true;
  return {
    show,
    occurred: picked,
    future: !picked,
    strength: picked ? "solid" : "dashed",
    stay: stay && !picked,
    reached: routeIds.length,
    active: Boolean(chosenNow) || routeIds.length > 0,
    route: cfg.route,
    places: cfg.places,
  };
}

/** 宗族当前所在地：未启远迁时在本贯，已择迁徙主路后迁至线末终点 */
export function clanNow(baseGeo, run, pack) {
  const cfg = migrationConfig(pack);
  const routeIds = (run && run.routeIds) || [];
  const chosenNow = run && run.chosen ? run.chosen.id : null;
  const picked = routeIds.includes(cfg.route) || chosenNow === cfg.route;
  if (picked) {
    const end = cfg.places[cfg.places.length - 1];
    return { lon: end.lon, lat: end.lat, name: end.name, moved: true };
  }
  return { lon: baseGeo.lon, lat: baseGeo.lat, name: baseGeo.name, moved: false };
}

// —— 断代地名：按幕次确切年份取当时称谓（族谱地名＋中国西域丝路古城＋域外重要古城） ——
/** 取某地点在指定年份的当时称谓；无精确命中时取最近之前／之后的称谓 */
export function eraPlaceName(site, year, period) {
  const y = Number(year);
  if (!site || !Array.isArray(site.names) || !site.names.length || !Number.isFinite(y)) return null;
  const pid = period && MAP_PERIODS[period] ? period : periodForYear(y);
  const exact = site.names.filter((n) => n.from <= y && y <= n.to);
  // 当年尚无记载的城邑不回溯显示（如 106 年不出现 1661 年才置的承天府）；
  // 已过某称谓截止年但邑治延续时，沿用最近之前的称谓。
  const pool = exact.length ? exact : site.names.filter((n) => n.from <= y);
  if (!pool.length) return null;
  return pool.reduce((best, n) => {
    if (!best) return n;
    const score = (it) => {
      const overlap = Math.max(0, Math.min(it.to, y) - Math.max(it.from, y) + 1);
      const inPeriod = Array.isArray(it.periods) && it.periods.includes(pid) ? 1 : 0;
      const near = -Math.min(Math.abs(y - it.from), Math.abs(y - it.to));
      return [inPeriod, overlap, near, it.from];
    };
    return score(n) > score(best) ? n : best;
  }, null);
}

function actText(pack, actIdx) {
  const act = pack && Array.isArray(pack.acts) ? pack.acts[actIdx] : null;
  if (!act) return "";
  const h = act.history || {};
  const parts = [act.place || "", act.title || "", act.event || "", h.narrative || ""];
  for (const q of h.quotes || []) parts.push(q.text || "", q.citation || "");
  for (const s of h.sources || []) parts.push(s.title || "", s.summary || "");
  for (const r of act.routes || []) parts.push(r.name || "", r.outcome || "");
  for (const ev of act.season_events || []) parts.push(typeof ev === "string" ? ev : (ev.text || ev.desc || ""));
  const meta = (pack && pack.meta) || {};
  const mig = meta.migration || {};
  parts.push(meta.place || "", ...(Array.isArray(mig.places) ? mig.places : []));
  return parts.join(" ");
}

/** 当前幕应显示的断代地名清单：族谱所涉＋本姓郡望＋域外古城＋西域古城，全部按当年称谓命名 */
export function eraPlacesFor(pack, actIdx, period) {
  const meta = (pack && pack.meta) || {};
  const act = pack && Array.isArray(pack.acts) ? pack.acts[actIdx] : null;
  const year = act && act.year !== undefined && act.year !== null ? Number(act.year) : (meta.anchorRange ? Number(meta.anchorRange[0]) : NaN);
  const pid = period && MAP_PERIODS[period] ? period : mapPeriodFor(pack, actIdx);
  const text = actText(pack, actIdx);
  const cid = meta.id || "";
  const surname = meta.surname || "";
  const out = [];
  for (const site of ERA_PLACES.sites || []) {
    const named = eraPlaceName(site, year, pid);
    if (!named) continue;
    const clans = Array.isArray(site.clans) ? site.clans : [];
    const mentions = Array.isArray(site.mentions) ? site.mentions : [];
    const isClan = cid && clans.includes(cid);
    const isMentioned = mentions.some((m) => m && text.includes(m));
    if (site.scope === "genealogy" && !isClan && !isMentioned) continue;
    if (site.scope !== "genealogy" && !isMentioned && site.scope !== "foreign" && site.scope !== "silkroad") continue;
    out.push({
      id: site.id,
      scope: site.scope,
      kind: site.kind,
      lon: site.lon,
      lat: site.lat,
      modern: site.modern,
      name: named.name,
      source: named.source,
      years: [named.from, named.to],
      featured: isMentioned || (surname && named.name === act?.place),
      rank: isMentioned ? 0 : (isClan ? 1 : (site.scope === "genealogy" ? 2 : (site.scope === "foreign" ? 3 : 4))),
    });
  }
  out.sort((a, b) => a.rank - b.rank || a.lon - b.lon || a.lat - b.lat);
  return out;
}

function smoothPath(pts) {
  if (pts.length < 2) return "";
  if (pts.length === 2) return `M${pts[0].x} ${pts[0].y} L${pts[1].x} ${pts[1].y}`;
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x} ${p2.y}`;
  }
  return d;
}

// —— 底图（按当前年代自动选时期；无真实底图资产时的水墨图层仍保留作降级） ——
function inkFallbackLayer(assetBase, period = "songyuan") {
  const pid = MAP_PERIODS[period] ? period : "songyuan";
  const pm = MAP_PERIODS[pid];
  const kx = MAP_W / 1900;
  const ky = MAP_H / 1800;
  let grid = "";
  for (let x = 100; x <= 1800; x += 170) {
    grid += `<line x1="${(x * kx).toFixed(1)}" y1="${(60 * ky).toFixed(1)}" x2="${(x * kx).toFixed(1)}" y2="${(1740 * ky).toFixed(1)}" stroke="${GOLD}" stroke-opacity="0.16" stroke-width="1"/>`;
  }
  for (let y = 100; y <= 1700; y += 160) {
    grid += `<line x1="${(60 * kx).toFixed(1)}" y1="${(y * ky).toFixed(1)}" x2="${(1840 * kx).toFixed(1)}" y2="${(y * ky).toFixed(1)}" stroke="${GOLD}" stroke-opacity="0.16" stroke-width="1"/>`;
  }
  let ridges = "";
  const hill = [
    [140, 760, 220, 250],
    [520, 640, 300, 330],
    [930, 760, 240, 220],
    [1420, 540, 330, 300],
    [1690, 820, 180, 200],
  ];
  for (let i = 0; i < hill.length; i++) {
    const [hx0, hy0, hw0, hh0] = hill[i];
    const hx = hx0 * kx, hy = hy0 * ky, hw = hw0 * kx, hh = hh0 * ky;
    ridges +=
      `<path d="M${hx - hw} ${hy + hh} Q${hx - hw * 0.45} ${hy - hh * 0.1} ${hx} ${hy} Q${hx + hw * 0.4} ${hy - hh * 0.05} ${hx + hw} ${hy + hh} Z" fill="${I}" fill-opacity="${i % 2 ? 0.1 : 0.14}"/>` +
      `<path d="M${hx - hw * 0.7} ${hy + hh} Q${hx - hw * 0.2} ${hy + hh * 0.15} ${hx} ${hy} Q${hx + hw * 0.25} ${hy + hh * 0.2} ${hx + hw * 0.62} ${hy + hh} Z" fill="${I}" fill-opacity="0.1"/>` +
      `<path d="M${hx - hw} ${hy + hh} L${hx - hw * 0.72} ${hy + hh * 0.86} M${hx - hw * 0.5} ${hy + hh} L${hx - hw * 0.2} ${hy + hh * 0.8} M${hx + hw * 0.1} ${hy + hh} L${hx + hw * 0.42} ${hy + hh * 0.76} M${hx + hw * 0.58} ${hy + hh} L${hx + hw * 0.9} ${hy + hh * 0.84}" stroke="${I}" stroke-opacity="0.28" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  }
  const river = (d, w, col, op) =>
    `<path d="${d}" transform="scale(${kx.toFixed(3)} ${ky.toFixed(3)})" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`;
  const riverD = "M120 880 C 420 820, 560 1000, 860 960 S 1280 1080, 1520 1240 S 1760 1420, 1840 1470";
  const riverD2 = "M1180 1080 C 1240 1180, 1300 1200, 1308 1250 S 1370 1360, 1389 1420";
  let waves = "";
  for (let i = 0; i < 18; i++) {
    const wx = (180 + ((i * 197) % 1560)) * kx;
    const wy = (1480 + ((i * 53) % 170)) * ky;
    waves += `<path d="M${wx.toFixed(1)} ${wy.toFixed(1)} q 14 -10 28 0 t 28 0" fill="none" stroke="${TEAL}" stroke-opacity="0.34" stroke-width="3" stroke-linecap="round"/>`;
  }
  const img = assetBase
    ? `<image data-layer="world" data-world-period="${pid}" data-clean="1" href="${cleanMapHref(pid, assetBase)}" x="0" y="0" width="${MAP_W}" height="${MAP_H}" preserveAspectRatio="xMidYMid meet"/>`
    : "";
  return `
  <g data-layer="fallback">
    <rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="${PAPER}"/>
    <rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="${C.ochre}" fill-opacity="0.22"/>
    ${grid}${ridges}${river(riverD, 26, TEAL, 0.4)}${river(riverD, 7, PAPER, 0.4)}${river(riverD2, 12, TEAL, 0.36)}${waves}
  </g>${img}`;
}

// —— 前景细节层：江州本贯与入闽沿线的手绘田畴、山石、芦荡、舟帆、飞鸟（写实底图之上的近景笔触；随新投影尺度缩小） ——
function foregroundDetail() {
  const at = (lon, lat) => project(lon, lat);
  const K = 0.4;
  const parts = [];

  // 山石皴笔（仙霞岭、武夷、戴云余脉近景）
  const hills = [
    [117.62, 27.86, 1.0],
    [118.12, 27.32, 0.86],
    [118.72, 26.42, 0.92],
    [119.28, 26.02, 0.8],
    [118.24, 25.62, 0.74],
    [116.86, 27.42, 0.66],
    [115.44, 29.62, 0.7],
  ];
  for (const [lon, lat, s0] of hills) {
    const p = at(lon, lat);
    const s = s0 * K;
    parts.push(
      `<path class="map-hill-mark" d="M${(p.x - 26 * s).toFixed(1)} ${(p.y + 10 * s).toFixed(1)} L${(p.x - 8 * s).toFixed(1)} ${(p.y - 12 * s).toFixed(1)} L${(p.x + 2 * s).toFixed(1)} ${(p.y - 2 * s).toFixed(1)} L${(p.x + 12 * s).toFixed(1)} ${(p.y - 16 * s).toFixed(1)} L${(p.x + 28 * s).toFixed(1)} ${(p.y + 10 * s).toFixed(1)}" fill="none" stroke="${I}" stroke-opacity="0.32" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M${(p.x - 12 * s).toFixed(1)} ${(p.y + 10 * s).toFixed(1)} L${(p.x - 4 * s).toFixed(1)} ${(p.y - 2 * s).toFixed(1)} M${(p.x + 4 * s).toFixed(1)} ${(p.y + 10 * s).toFixed(1)} L${(p.x + 11 * s).toFixed(1)} ${(p.y - 3 * s).toFixed(1)}" fill="none" stroke="${TEAL}" stroke-opacity="0.32" stroke-width="1.2" stroke-linecap="round"/>`
    );
  }

  // 田畴方格（德安本贯南北、邵武—兴化—泉州沿线）
  const fields = [
    [115.52, 29.06, 4, 3],
    [116.34, 28.86, 4, 4],
    [117.06, 27.72, 4, 3],
    [117.86, 26.66, 5, 3],
    [119.18, 25.62, 4, 4],
    [118.34, 25.02, 4, 3],
  ];
  for (const [lon, lat, cols, rows] of fields) {
    const p = at(lon, lat);
    const cw = 15 * K;
    const ch = 12 * K;
    const x0 = p.x - (cols * cw) / 2;
    const y0 = p.y - (rows * ch) / 2;
    let grid = "";
    for (let c = 0; c <= cols; c++) {
      grid += `<line x1="${(x0 + c * cw).toFixed(1)}" y1="${y0.toFixed(1)}" x2="${(x0 + c * cw).toFixed(1)}" y2="${(y0 + rows * ch).toFixed(1)}"/>`;
    }
    for (let r = 0; r <= rows; r++) {
      grid += `<line x1="${x0.toFixed(1)}" y1="${(y0 + r * ch).toFixed(1)}" x2="${(x0 + cols * cw).toFixed(1)}" y2="${(y0 + r * ch).toFixed(1)}"/>`;
    }
    parts.push(
      `<rect x="${(x0 - 1.6).toFixed(1)}" y="${(y0 - 1.6).toFixed(1)}" width="${(cols * cw + 3.2).toFixed(1)}" height="${(rows * ch + 3.2).toFixed(1)}" rx="1.6" fill="${C.ochre}" fill-opacity="0.24" stroke="${GOLD}" stroke-opacity="0.5" stroke-width="0.9"/>` +
        `<g fill="none" stroke="${TEAL}" stroke-opacity="0.34" stroke-width="0.8" stroke-linecap="round">${grid}</g>`
    );
  }

  // 芦荡与松林点景
  const reeds = [
    [116.12, 29.14], [115.74, 29.02], [116.56, 29.22], [118.92, 25.1], [119.2, 25.34],
  ];
  for (const [lon, lat] of reeds) {
    const p = at(lon, lat);
    let blades = "";
    for (let i = 0; i < 6; i++) {
      const dx = (i - 2.5) * 6 * K;
      blades += `<path d="M${(p.x + dx).toFixed(1)} ${p.y.toFixed(1)} q ${(i % 2 ? 4 : -4) * K} ${-10 * K} ${(i % 2 ? 7 : -7) * K} ${-16 * K}" fill="none" stroke="${TEAL}" stroke-opacity="0.45" stroke-width="1" stroke-linecap="round"/>`;
    }
    parts.push(`<g class="map-reeds">${blades}</g>`);
  }

  // 舟帆：鄱阳湖、长江、泉州湾
  const sails = [
    [116.16, 29.06, 0.9], [116.92, 29.86, 1.0], [118.78, 24.82, 0.86],
  ];
  for (const [lon, lat, s0] of sails) {
    const p = at(lon, lat);
    const s = s0 * K;
    parts.push(
      `<g class="map-sail" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${s.toFixed(3)})">` +
        `<path d="M-14 8 Q0 15 14 8 Z" fill="${I}" fill-opacity="0.72"/>` +
        `<line x1="0" y1="7" x2="0" y2="-16" stroke="${I}" stroke-opacity="0.75" stroke-width="2.2"/>` +
        `<path d="M2 -15 L13 4 L2 4 Z" fill="${PAPER}" stroke="${I}" stroke-opacity="0.6" stroke-width="1.6"/>` +
        `<path d="M-2 -10 L-11 4 L-2 4 Z" fill="${GOLD}" fill-opacity="0.75" stroke="${I}" stroke-opacity="0.5" stroke-width="1.4"/>` +
        `<ellipse cx="0" cy="10" rx="20" ry="3.4" fill="none" stroke="${TEAL}" stroke-opacity="0.45" stroke-width="1.8"/>` +
        `</g>`
    );
  }

  // 飞鸟（云梦—江右—闽海上空）
  const birds = [
    [115.36, 30.18, 0.9], [116.72, 28.32, 0.8], [118.46, 26.86, 0.72], [119.46, 25.24, 0.7],
  ];
  for (const [lon, lat, s0] of birds) {
    const p = at(lon, lat);
    const s = s0 * K;
    parts.push(
      `<path class="map-bird" d="M${(p.x - 10 * s).toFixed(1)} ${p.y.toFixed(1)} q ${(5 * s).toFixed(1)} ${(-6 * s).toFixed(1)} ${(10 * s).toFixed(1)} 0 q ${(5 * s).toFixed(1)} ${(-6 * s).toFixed(1)} ${(10 * s).toFixed(1)} 0" fill="none" stroke="${I}" stroke-opacity="0.42" stroke-width="1" stroke-linecap="round"/>`
    );
  }

  return `<g data-layer="detail" data-detail="1" pointer-events="none">${parts.join("")}</g>`;
}

// HUD 符号随新版满幅画布等比放大以保证可读
const UI_K = 1.3;

// —— 部曲阵势（旗帜数随武备增列） ——
function troopArray(state, base) {
  const U = UI_K;
  const n = Math.max(0, Math.min(12, Number(state.arms) || 0));
  const x0 = base.x - 82 * U;
  const y0 = base.y + 186 * U;
  let flags = "";
  for (let i = 0; i < n; i++) {
    const fx = x0 + (i % 6) * 33 * U;
    const fy = y0 + Math.floor(i / 6) * 40 * U;
    flags += `
      <line x1="${fx.toFixed(1)}" y1="${fy.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${(fy - 32 * U).toFixed(1)}" stroke="${I}" stroke-width="${(3 * U).toFixed(1)}"/>
      <path d="M${fx.toFixed(1)} ${(fy - 33 * U).toFixed(1)} L${(fx + 21 * U).toFixed(1)} ${(fy - 26 * U).toFixed(1)} L${fx.toFixed(1)} ${(fy - 17 * U).toFixed(1)} Z" fill="${RED}" stroke="${I}" stroke-width="${(1.4 * U).toFixed(1)}"/>`;
  }
  return `<g class="map-troops" data-troop-count="${n}"><title>部曲阵势 · 武备 ${n}</title>${flags}</g>`;
}

// —— 迁徙连线（参数包声明的地点序列）：已发生画实线、未发生画虚线，每段附方向箭头 ——
function nearPt(a, b, tol = 0.25) {
  return Math.abs(a.lon - b.lon) < tol && Math.abs(a.lat - b.lat) < tol;
}

function dedupeChain(pts) {
  const out = [];
  for (const p of pts) {
    if (!p || !Number.isFinite(p.lon) || !Number.isFinite(p.lat)) continue;
    if (!out.length || !nearPt(out[out.length - 1], p, 0.2)) out.push(p);
  }
  return out;
}

/**
 * 迁徙分段：从最初宗族位置（幕一起点）经各幕已历地点到当前宗族位置为「已发生」（实线），
 * 从当前位置通往尚未到达的迁徙目的地一段为「未发生」（虚线）。
 */
export function migrationSegments(actIdx, run, pack) {
  const acts = pack && Array.isArray(pack.acts) ? pack.acts : [];
  const meta = (pack && pack.meta) || {};
  const mig = migrationState(actIdx, run, pack);
  const cfg = migrationConfig(pack);
  const placeAt = (a) => {
    const raw = a && typeof a.place === "string" && a.place ? a.place : (meta.place || "");
    const c = findPlace(raw);
    return c ? { name: raw || "本贯", lon: c[0], lat: c[1] } : null;
  };
  const originAct = placeAt(acts[0]) || cfg.places[0];
  const origin = { name: originAct.name, lon: originAct.lon, lat: originAct.lat };
  const lastIdx = Number.isInteger(actIdx) ? actIdx : 0;
  const visited = [origin];
  for (let i = 0; i <= lastIdx && i < acts.length; i++) {
    const p = placeAt(acts[i]);
    if (p) visited.push(p);
  }
  const now = clanNow(baseCoord(pack, actIdx), run || {}, pack);
  const cur = { name: now.name, lon: now.lon, lat: now.lat };
  if (mig.occurred) {
    // 已择定迁徙主路：从最初宗族位置经已历地点与迁徙主线沿途各站直至终点，全程实线
    const chain = dedupeChain([...visited, ...cfg.places, cur]);
    return { origin, current: chain[chain.length - 1] || cur, occurred: chain, future: [], full: chain };
  }
  const occurred = dedupeChain([...visited, cur]);
  // 尚未走过的迁徙线途经站（已历地点不再重复画虚线回程，除当前位置本身外）
  const remaining = cfg.places.filter((p) => !occurred.some((o) => nearPt(o, p, 0.35)) && !nearPt(cur, p, 0.35));
  const future = dedupeChain([cur, ...remaining]);
  return { origin, current: cur, occurred, future, full: dedupeChain([...occurred, ...future]) };
}

function migrationLayer(actIdx, run, base, pack, viewK) {
  const U = UI_K;
  const mig = migrationState(actIdx, run, pack);
  if (!mig.show) return "";
  const seg = migrationSegments(actIdx, run, pack);
  const k = Number(viewK) > 0 ? Number(viewK) : 0.5;
  const invK = (1 / k).toFixed(6);
  // 颜色与线型（六色板透明度派生）：
  //   已发生迁徙（最初位置→当前位置）：朱砂红虚线 #A83424（14 8 节距）
  //   未发生迁徙（当前位置→未达目的地）：浅青绿虚线 #4E7778（0.58 不透明度呈浅绿）
  const OCC_DASH = "14 8";
  const FUT_DASH = "11 8";
  const FUT_OP = 0.68;
  const casingFor = (d, dash) =>
    d
      ? `<path data-migration-casing="1" d="${d}" fill="none" stroke="${PAPER}" stroke-opacity="0.78" stroke-width="6.2" stroke-linecap="butt" stroke-linejoin="round" vector-effect="non-scaling-stroke" stroke-dasharray="${dash}"/>`
      : "";

  let casing = "";
  let lines = "";
  const dOcc = seg.occurred.length >= 2 ? smoothPath(seg.occurred.map((p) => project(p.lon, p.lat))) : "";
  const dFut = !mig.occurred && seg.future.length >= 2 ? smoothPath(seg.future.map((p) => project(p.lon, p.lat))) : "";
  casing += casingFor(dOcc, OCC_DASH);
  casing += casingFor(dFut, FUT_DASH);
  if (dOcc) {
    lines += `<path data-migration-line="1" data-migration-occurred-line="1" data-line-kind="occurred-red-dashed" data-migration-state="${mig.strength}" d="${dOcc}" fill="none" stroke="${RED}" stroke-opacity="0.95" stroke-width="3.4" stroke-linecap="butt" stroke-linejoin="round" vector-effect="non-scaling-stroke" stroke-dasharray="${OCC_DASH}"/>`;
  }
  if (dFut) {
    lines += `<path data-migration-line="1" data-line-kind="future-green-dashed" data-migration-state="dashed" d="${dFut}" fill="none" stroke="${TEAL}" stroke-opacity="${FUT_OP}" stroke-width="3.4" stroke-linecap="butt" stroke-linejoin="round" vector-effect="non-scaling-stroke" stroke-dasharray="${FUT_DASH}"/>`;
  }

  // 方向箭头贴在实际绘制的线上：已发生段用朱砂箭头、未发生段用青绿箭头（屏幕尺寸恒定）
  const occProj = seg.occurred.map((p) => project(p.lon, p.lat));
  const futProj = seg.future.map((p) => project(p.lon, p.lat));
  const segItems = [];
  for (let i = 0; i < occProj.length - 1; i++) segItems.push({ a: occProj[i], b: occProj[i + 1], p0: occProj[Math.max(0, i - 1)], p3: occProj[Math.min(occProj.length - 1, i + 2)], col: RED, op: 0.95 });
  for (let i = 0; i < futProj.length - 1; i++) {
    if (!dFut) break;
    segItems.push({ a: futProj[i], b: futProj[i + 1], p0: futProj[Math.max(0, i - 1)], p3: futProj[Math.min(futProj.length - 1, i + 2)], col: TEAL, op: 0.75 });
  }
  const arrows = [];
  const len = 11.5;
  const half = 5.8;
  segItems.forEach((s, i) => {
    const p0 = s.p0, p1 = s.a, p2 = s.b, p3 = s.p3;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    const t = 0.56;
    const mt = 1 - t;
    const ax = mt ** 3 * p1.x + 3 * mt ** 2 * t * c1.x + 3 * mt * t ** 2 * c2.x + t ** 3 * p2.x;
    const ay = mt ** 3 * p1.y + 3 * mt ** 2 * t * c1.y + 3 * mt * t ** 2 * c2.y + t ** 3 * p2.y;
    const dx = 3 * mt ** 2 * (c1.x - p1.x) + 6 * mt * t * (c2.x - c1.x) + 3 * t ** 2 * (p2.x - c2.x);
    const dy = 3 * mt ** 2 * (c1.y - p1.y) + 6 * mt * t * (c2.y - c1.y) + 3 * t ** 2 * (p2.y - c2.y);
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    arrows.push(
      `<g data-migration-arrow="${i}" transform="translate(${ax.toFixed(1)} ${ay.toFixed(1)}) rotate(${deg.toFixed(1)})"><g data-comp-scale="1" transform="scale(${invK})"><path d="M0 0 L${(-len).toFixed(1)} ${(-half).toFixed(1)} L${(-len * 0.72).toFixed(1)} 0 L${(-len).toFixed(1)} ${half.toFixed(1)} Z" fill="${s.col}" fill-opacity="${s.op}" stroke="${PAPER}" stroke-width="1.5" stroke-linejoin="round"/></g></g>`
    );
  });
  const arrowsGroup = `<g class="map-migration-arrows">${arrows.join("")}</g>`;

  const pts = mig.places.map((p) => project(p.lon, p.lat));
  const placeNames = mig.places.map((p) => p.name);
  const names = pts
    .slice(1)
    .map((p, i) => {
      const mp = mig.places[i + 1];
      const reached = seg.occurred.some((o) => nearPt(o, mp, 0.4)) && (!dFut || !seg.future.slice(1).some((f) => nearPt(f, mp, 0.35)));
      const col = reached || mig.occurred ? RED : TEAL;
      return `<g data-migration-stop="${i}" data-mig-place="${escapeXml(placeNames[i + 1])}" opacity="${mig.occurred || reached ? 1 : 0.82}" transform="translate(${p.x} ${p.y})"><g data-comp-scale="1" transform="scale(${invK})"><circle cx="0" cy="0" r="4.6" fill="${reached || mig.occurred ? RED : PAPER}" stroke="${col}" stroke-width="1.5"/></g></g>`;
    })
    .join("");

  const stayMark = mig.stay
    ? `<g data-stay-mark="1" class="map-stay-mark"><circle cx="${base.x}" cy="${base.y}" r="${(34 / k).toFixed(1)}" fill="none" stroke="${GOLD}" stroke-width="2.4" stroke-dasharray="7 6" vector-effect="non-scaling-stroke"/><g transform="translate(${base.x} ${base.y})"><g data-comp-scale="1" transform="scale(${invK})"><text x="0" y="52" text-anchor="middle" font-family="STKaiti, KaiTi, SimSun, serif" font-size="13" font-weight="700" fill="${I}" stroke="${PAPER}" stroke-width="3.4" paint-order="stroke">本支留居旧庄</text></g></g></g>`
    : "";
  return `<g data-layer="migration" data-migration-route="${escapeXml(mig.route)}" data-migration-strength="${mig.strength}" data-migration-occurred="${mig.occurred ? "1" : "0"}" data-occurred-count="${seg.occurred.length}" data-future-count="${seg.future.length}">${casing}${lines}${arrowsGroup}${names}${stayMark}</g>`;
}

// —— 宗族当前所在地：实心红点（随迁徙主路由本贯移至线末终点） ——
function clanNowMark(baseGeo, run, pack, viewK) {
  const now = clanNow(baseGeo, run, pack);
  const p = project(now.lon, now.lat);
  const invK = (1 / (Number(viewK) > 0 ? Number(viewK) : 0.5)).toFixed(6);
  return `<g class="map-clan-now" data-clan-now="1" data-clan-place="${escapeXml(now.name)}" data-clan-moved="${now.moved ? "1" : "0"}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})">
    <title>宗族当前所在地 · ${escapeXml(now.name)}</title>
    <g data-comp-scale="1" transform="scale(${invK})"><circle cx="0" cy="0" r="6" fill="${PAPER}" fill-opacity="0.92"/><circle data-clan-dot="1" cx="0" cy="0" r="4.6" fill="${RED}" stroke="${PAPER}" stroke-width="1.4"/></g>
  </g>`;
}

// —— 统一城邑标注引擎：字号屏幕恒定、缩小时只显示重要城市、屏幕坐标碰撞检测杜绝叠字 ——
// 重要度层级（tier）：0 本贯／幕次所涉／迁徙主线站（常显）；1 都城与重要岛屿（常显）；
// 2 州府／港口／郡治（rel ≥ 1.22）；3 城池／县邑（rel ≥ 1.75）；4 山川寺观遗址等（rel ≥ 2.45）。
export const LABEL_TIER_ZOOM = { 0: 1, 1: 1, 2: 1.22, 3: 1.75, 4: 2.45 };

function eraPlaceTier(p) {
  if (p.id === "gp_taiwan" || p.id === "gp_penghu") return 1;
  if (p.featured) return 0;
  if (p.kind === "capital") return 1;
  if (p.kind === "prefecture" || p.kind === "port" || p.kind === "commandery") return 2;
  if (p.kind === "county" || p.kind === "city") return 3;
  return 4;
}

/** 汇总当前幕候选标注（族谱断代地名＋迁徙线站＋同期重要城邑＋域外古城），去重保留较高优先级 */
export function mapLabelCandidates(pack, actIdx, period, run) {
  const pid = period && MAP_PERIODS[period] ? period : mapPeriodFor(pack, actIdx);
  const eraList = eraPlacesFor(pack, actIdx, pid);
  const migPlaces = migrationConfig(pack).places || [];
  const baseGeo = baseCoord(pack, actIdx);
  const items = eraList.map((p) => {
    const inMig = migPlaces.some((m) => Math.abs(m.lon - p.lon) < 0.3 && Math.abs(m.lat - p.lat) < 0.3);
    const isBase = Math.abs(baseGeo.lon - p.lon) < 0.3 && Math.abs(baseGeo.lat - p.lat) < 0.3;
    const featured = Boolean(p.featured || inMig || isBase);
    return { ...p, tier: eraPlaceTier({ ...p, featured }), marker: true, priority: featured ? 0 : 1 };
  });
  const hasNear = (lon, lat, tolLon = 0.65, tolLat = 0.55) =>
    items.some((it) => Math.abs(it.lon - lon) < tolLon && Math.abs(it.lat - lat) < tolLat);

  // 迁徙线停靠点（tier 0，圆圈由迁徙层绘制，标注层只出文字，不重复画点）
  const mig = migrationState(actIdx, run || {}, pack);
  if (mig.show) {
    mig.places.forEach((mp, idx) => {
      if (idx === 0 || !mp) return;
      const matched = items.find((it) => Math.abs(it.lon - mp.lon) < 0.35 && Math.abs(it.lat - mp.lat) < 0.35);
      if (matched) {
        matched.tier = 0;
        matched.migLabel = matched.name || mp.name;
        matched.migStopIdx = idx - 1;
      } else {
        items.push({ id: `mig_${idx}`, name: mp.name, lon: mp.lon, lat: mp.lat, modern: mp.name, source: "迁徙线", scope: "migration", kind: "site", tier: 0, marker: false, migLabel: mp.name, migStopIdx: idx - 1, priority: 0 });
      }
    });
  }

  // 同期其他重要城邑（都城、州府、城池等）：与断代地名库重合时让位于断代称谓
  for (const c of WORLD_CITIES[pid] || []) {
    if (hasNear(c.lon, c.lat)) continue;
    items.push({ ...c, scope: "city", marker: true, priority: 2 });
  }
  // 钓鱼岛及其附属岛屿标注（常显重要岛屿，确保位置与名称清晰）
  if (!hasNear(123.48, 25.75)) {
    items.push({ id: "isle_diaoyu", name: "钓鱼岛", lon: 123.48, lat: 25.75, modern: "中国钓鱼岛及其附属岛屿", source: "国家标准地图范围", scope: "city", kind: "island", tier: 1, marker: false, priority: 1 });
  }
  return items;
}

function textWidthPx(text, fs) {
  let w = 0;
  for (const ch of String(text)) w += ch.charCodeAt(0) > 255 ? fs : fs * 0.56;
  return w + 8;
}

function boxesOverlap(a, b, pad = 4) {
  return !(a[2] + pad < b[0] || a[0] - pad > b[2] || a[3] + pad < b[1] || a[1] - pad > b[3]);
}

/**
 * 计算当前视口下应显示的标注：按重要度层级过滤，屏幕坐标贪心避让（含红点、迁徙站、图例与图注保留区）。
 * @param {object[]} candidates mapLabelCandidates 结果
 * @param {{k:number,x:number,y:number,pw:number,ph:number,fit:number}} view 当前视口（k 为绝对 CSS 缩放）
 * @param {{baseGeo?:object, run?:object, pack?:object, actIdx?:number}} [ctx]
 * @returns {object[]} 已避让的标签列表（ox/oy 为屏幕像素偏移，fs 为屏幕像素字号）
 */
export function computeMapLabels(candidates, view, ctx = {}) {
  const pw = Number(view && view.pw) || 1280;
  const ph = Number(view && view.ph) || 600;
  const fit = Number(view && view.fit) > 0 ? Number(view.fit) : fitMapScale(pw, ph) || 0.5;
  const k = Number(view && view.k) > 0 ? Number(view.k) : fit;
  const vx = Number.isFinite(Number(view && view.x)) ? Number(view.x) : (pw - MAP_W * k) / 2;
  const vy = Number.isFinite(Number(view && view.y)) ? Number(view.y) : (ph - MAP_H * k) / 2;
  const rel = k / fit;
  const cx0 = pw / 2;
  const cy0 = ph / 2;

  const visible = [];
  for (const c of candidates || []) {
    const minRel = LABEL_TIER_ZOOM[c.tier] ?? 3;
    if (rel + 1e-6 < minRel) continue;
    const p = project(c.lon, c.lat);
    const sx = p.x * k + vx;
    const sy = p.y * k + vy;
    if (sx < -20 || sx > pw + 20 || sy < -20 || sy > ph + 20) continue;
    visible.push({ c, px: p.x, py: p.y, sx, sy, dist: Math.hypot(sx - cx0, sy - cy0) });
  }
  visible.sort((a, b) => a.c.tier - b.c.tier || (a.c.priority ?? 1) - (b.c.priority ?? 1) || a.dist - b.dist);

  const boxes = [];
  const mBoxes = [];
  // 左上幕注单行浮层保留区（屏幕像素），避免标签压到幕注下面
  if (view && view.captionBox && Number.isFinite(view.captionBox.x1)) {
    const cb = view.captionBox;
    boxes.push([cb.x0 - 2, cb.y0 - 2, cb.x1 + 2, cb.y1 + 2]);
  } else {
    boxes.push([0, 0, Math.min(pw, 560), 32]);
  }

  // 宗族今址红点保留区
  try {
    const pack = ctx.pack || null;
    const actIdx = Number.isInteger(ctx.actIdx) ? ctx.actIdx : 0;
    const run = ctx.run || {};
    const baseGeo = ctx.baseGeo || baseCoord(pack, actIdx);
    const now = clanNow(baseGeo, run, pack);
    const np = project(now.lon, now.lat);
    const r = 7;
    mBoxes.push([np.x * k + vx - r, np.y * k + vy - r, np.x * k + vx + r, np.y * k + vy + r]);
  } catch { /* 无参数包时跳过 */ }
  // 迁徙线圆圈保留区（屏幕像素）
  if (ctx.pack) {
    const mig = migrationState(ctx.actIdx ?? 0, ctx.run || {}, ctx.pack);
    if (mig.show) {
      mig.places.slice(1).forEach((mp) => {
        if (!mp) return;
        const mpj = project(mp.lon, mp.lat);
        const r = 8;
        mBoxes.push([mpj.x * k + vx - r, mpj.y * k + vy - r, mpj.x * k + vx + r, mpj.y * k + vy + r]);
      });
    }
  }

  const placed = [];
  for (const v of visible) {
    const fs = v.c.tier === 0 ? 15 : (v.c.tier === 1 ? 14 : (v.c.tier === 2 ? 13.5 : 13));
    const mR = v.c.tier <= 1 ? 5 : 4.2;
    const bw = textWidthPx(v.c.name, fs);
    const bh = fs * 1.3 + 4;
    const ring = [
      [0, -(mR + bh / 2 + 4)], [0, mR + bh / 2 + 4],
      [mR + bw / 2 + 5, 0], [-(mR + bw / 2 + 5), 0],
      [mR + bw * 0.34, -(mR + bh / 2 + 4)], [-(mR + bw * 0.34), -(mR + bh / 2 + 4)],
      [mR + bw * 0.34, mR + bh / 2 + 4], [-(mR + bw * 0.34), mR + bh / 2 + 4],
      [0, -(2 * mR + 1.5 * bh)], [0, 2 * mR + 1.5 * bh],
      [1.6 * (mR + bw / 2), 0], [-1.6 * (mR + bw / 2), 0],
      [1.9 * mR + bw * 0.5, -(2 * mR + bh)], [-1.9 * mR - bw * 0.5, -(2 * mR + bh)],
      [1.9 * mR + bw * 0.5, 2 * mR + bh], [-1.9 * mR - bw * 0.5, 2 * mR + bh],
      [0, -(3 * mR + 2.4 * bh)], [0, 3 * mR + 2.4 * bh],
      [2.4 * (mR + bw / 2), -(bh * 0.9)], [-2.4 * (mR + bw / 2), -(bh * 0.9)],
      [2.4 * (mR + bw / 2), bh * 0.9], [-2.4 * (mR + bw / 2), bh * 0.9],
    ];
    const mbox = [v.sx - mR - 1, v.sy - mR - 1, v.sx + mR + 1, v.sy + mR + 1];
    for (const [ox, oy] of ring) {
      const bx = v.sx + ox - bw / 2;
      const by = v.sy + oy - bh * 0.62;
      const rect = [bx, by, bx + bw, by + bh];
      if (bx < 3 || by < 3 || bx + bw > pw - 3 || by + bh > ph - 3) continue;
      if (boxes.some((b) => boxesOverlap(rect, b)) || mBoxes.some((b) => boxesOverlap(rect, b, 2))) continue;
      boxes.push(rect);
      if (v.c.marker !== false) mBoxes.push(mbox);
      placed.push({ ...v.c, px: v.px, py: v.py, ox, oy, fs, mR });
      break;
    }
  }
  return placed;
}

function labelMarkerSvg(it) {
  if (it.marker === false) return "";
  const r = it.mR || 4.5;
  if (it.scope === "foreign") {
    return `<circle cx="0" cy="0" r="${r}" fill="${PAPER}" stroke="${TEAL}" stroke-width="1.7"/>`;
  }
  if (it.scope === "city") {
    return `<rect x="${(-r).toFixed(1)}" y="${(-r).toFixed(1)}" width="${(2 * r).toFixed(1)}" height="${(2 * r).toFixed(1)}" fill="${PAPER}" stroke="${I}" stroke-opacity="0.75" stroke-width="1.3"/>`;
  }
  const col = it.tier === 0 ? RED : GOLD;
  return `<path d="M0 ${-r.toFixed(1)} L${r.toFixed(1)} 0 L0 ${r.toFixed(1)} L${(-r).toFixed(1)} 0 Z" fill="${PAPER}" stroke="${col}" stroke-width="1.6"/>`;
}

/** 将标签列表渲染为 SVG 字符串：以 scale(1/k) 抵消底图缩放，使字号与图标屏幕尺寸恒定 */
export function labelItemsMarkup(items, k) {
  const scale = Number(k) > 0 ? Number(k) : 0.5;
  const inv = (1 / scale).toFixed(6);
  const parts = items.map((it) => {
    const col = it.tier === 0 ? RED : (it.scope === "foreign" ? TEAL : I);
    const fs = it.fs || 14;
    const dist = Math.hypot(it.ox, it.oy);
    const leader = dist > it.mR + 16
      ? `<line x1="0" y1="0" x2="${(it.ox).toFixed(1)}" y2="${(it.oy - (it.oy > 0 ? it.fs * 0.62 : -it.fs * 0.62)).toFixed(1)}" stroke="${col}" stroke-opacity="0.45" stroke-width="1"/>`
      : "";
    return (
      `<g class="map-label-item" data-label-id="${escapeXml(it.id)}" data-label-tier="${it.tier}" transform="translate(${it.px.toFixed(1)} ${it.py.toFixed(1)})">` +
      `<g transform="scale(${inv})">` +
      `<title>${escapeXml(`${it.name}（${it.modern || ""}）`)}</title>` +
      labelMarkerSvg(it) +
      leader +
      `<text class="map-era-label" data-era-label="${escapeXml(it.id)}" x="${it.ox.toFixed(1)}" y="${(it.oy + it.fs * 0.35).toFixed(1)}" text-anchor="middle" font-family="STKaiti, KaiTi, SimSun, serif" font-size="${fs}" font-weight="${it.tier <= 1 ? "700" : "normal"}" fill="${col}" stroke="${PAPER}" stroke-width="3.4" paint-order="stroke">${escapeXml(it.name)}</text>` +
      `</g></g>`
    );
  });
  return parts.join("");
}

/** 供 renderMap 与 ui.js 实时刷新共用：输出断代地名标记层与文字标签层 */
export function computeMapLabelsFor(pack, actIdx, period, view, run) {
  const candidates = mapLabelCandidates(pack, actIdx, period, run);
  return computeMapLabels(candidates, view, { pack, run, actIdx });
}

function mapLabelsLayerMarkup(pack, actIdx, period, view, run) {
  const items = computeMapLabelsFor(pack, actIdx, period, view || {}, run);
  // 断代实体数据属性保留在非文字标记上（不绘重叠文字，供测试与检索核验）
  const eraList = eraPlacesFor(pack, actIdx, period);
  const shownIds = new Set(items.map((it) => it.id));
  const eraMeta = eraList
    .filter((p) => shownIds.has(p.id) || p.featured || p.kind === "capital")
    .map((p) => `<g data-entity-id="ep_${escapeXml(p.id)}" data-type="era_place" data-name="${escapeXml(p.name)}" data-lon="${p.lon}" data-lat="${p.lat}" data-interactive="true" data-scope="${p.scope}" data-era-name="${escapeXml(p.name)}" data-modern="${escapeXml(p.modern)}" data-source="${escapeXml(p.source)}"></g>`)
    .join("");
  return `<g data-layer="eratoponyms" data-era-place-count="${eraList.length}">${eraMeta}</g>` +
    `<g data-layer="map-labels" data-label-count="${items.length}">${labelItemsMarkup(items, view && view.k)}</g>`;
}

function escapeXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * 渲染主舆图：水墨大地图 + 幕次庄点 + 本贯庄堡 + 部曲阵势 + 迁徙连线
 * @param {object} state 当前族运状态
 * @param {number} actIdx 当前幕序号（0 起）
 * @param {{pack?:object, run?:object, assetBase?:string}} [ctx]
 */
export function renderMap(state, actIdx, ctx = {}) {
  const pack = ctx.pack || null;
  const run = ctx.run || null;
  const assetBase = ctx.assetBase === undefined ? "../assets/" : ctx.assetBase;
  const baseGeo = baseCoord(pack, actIdx);
  const base = { ...project(baseGeo.lon, baseGeo.lat), name: baseGeo.name };
  const mig = migrationState(actIdx, run || {}, pack);
  const period = ctx.period && MAP_PERIODS[ctx.period] ? ctx.period : mapPeriodFor(pack, actIdx);
  const pm = MAP_PERIODS[period] || MAP_PERIODS.songyuan;
  const act = pack && pack.acts ? pack.acts[actIdx] : null;
  const yearAttr = act && act.year !== undefined && act.year !== null ? String(act.year) : "";
  const eraChanged = Boolean(ctx.prevPeriod && ctx.prevPeriod !== period);
  const surname = (pack && pack.meta && pack.meta.surname) || "";

  const defs = `
    <defs>
      <marker id="mig-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 1 L9 5 L0 9 Z" fill="${RED}"/>
      </marker>
    </defs>`;

  const initPw = (ctx.view && ctx.view.pw) || 1280;
  const initPh = (ctx.view && ctx.view.ph) || 600;
  const initFit = fitMapScale(initPw, initPh) || 0.5;
  const rawView = ctx.view && ctx.view.k > 0 ? ctx.view : { k: initFit, x: NaN, y: NaN };
  const cv = clampMapView(rawView, initPw, initPh, rawView.k || initFit, initFit * 4);
  const view = { k: rawView.k || initFit, x: Number.isFinite(rawView.x) ? rawView.x : cv.x, y: Number.isFinite(rawView.y) ? rawView.y : cv.y, fit: rawView.fit || initFit, pw: initPw, ph: initPh };

  const overlay = `
        <g data-layer="hud-markers">
          ${migrationLayer(actIdx, run, base, pack, view.k)}
          ${troopArray(state, base)}
          ${clanNowMark(baseGeo, run, pack, view.k)}
        </g>`;

  return `
<section class="map-scene" data-map="1" data-act-index="${actIdx}" data-base-place="${escapeXml(baseGeo.name)}" data-migration-route="${escapeXml(mig.route)}" data-migration-strength="${mig.strength}" data-map-flat="1" data-map-period="${period}" data-map-period-name="${escapeXml(pm.name)}" data-map-year="${escapeXml(yearAttr)}" data-era-change="${eraChanged ? "1" : "0"}">
  <div class="map-viewport" data-map-viewport tabindex="0" role="application" aria-label="${escapeXml(surname)}姓 ${escapeXml(baseGeo.name)} ${escapeXml(pm.full)}迁徙舆图：满幅铺展，滚轮缩放，按住拖动，双击放大，方向键微移，0 键复位">
    <div class="map-world" data-map-world style="--map-w:${MAP_W}px;--map-h:${MAP_H}px;transform:translate(0px,0px) scale(1)">
      <svg class="map-svg" width="${MAP_W}" height="${MAP_H}" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="${escapeXml(surname)}姓 ${escapeXml(baseGeo.name)} ${escapeXml(pm.full)}迁徙写实舆图">
        ${defs}
        ${inkFallbackLayer(assetBase, period)}
        ${foregroundDetail()}
        ${overlay}
        ${mapLabelsLayerMarkup(pack, actIdx, period, view, run)}
      </svg>
    </div>
  </div>
</section>`;
}

/** 顶部倒计时牌：季数圆牌 + 余季 */
export function renderCountdown(left, cd, actIdx) {
  const total = Math.max(1, Number(cd) || 1);
  const n = Math.max(0, Math.min(total, Number(left) || 0));
  let pips = "";
  for (let i = 0; i < total; i++) {
    pips += `<i class="cd-pip ${i < n ? "is-full" : "is-empty"}" data-pip="${i}"></i>`;
  }
  return `<div class="countdown-plaque" data-countdown="1" data-left="${n}" data-cd="${total}" data-act="${actIdx ?? ""}" role="status" aria-label="倒计时 余 ${n} 季">
    <span class="cd-label">余季</span>
    <span class="cd-num">${n}</span>
    <span class="cd-pips">${pips}</span>
  </div>`;
}

/** 幕次年份印章文字 */
export function actYearLabel(pack, actIdx) {
  if (!pack || !pack.acts || !pack.acts[actIdx]) return "";
  const a = pack.acts[actIdx];
  return a.yearLabel || `${a.era}（${a.year}）`;
}

// —— 人物立绘：从时期图集加载并按图集坐标裁切，未加载成功时退回古风剪影 ——
const atlasCache = new Map();

export async function loadAtlas(period, assetBase = "../assets/") {
  const key = `${assetBase}|${period}`;
  if (atlasCache.has(key)) return atlasCache.get(key);
  const job = (async () => {
    try {
      const metaRes = await fetch(`${assetBase}periods/${period}/characters.json`);
      if (!metaRes.ok) throw new Error("meta " + metaRes.status);
      const meta = await metaRes.json();
      const svgRes = await fetch(`${assetBase}periods/${period}/characters.svg`);
      if (!svgRes.ok) throw new Error("svg " + svgRes.status);
      const text = await svgRes.text();
      const Parser = globalThis.DOMParser;
      if (!Parser) throw new Error("no DOMParser");
      const doc = new Parser().parseFromString(text, "image/svg+xml");
      const ser = new XMLSerializer();
      const out = {};
      for (const ch of meta.characters || []) {
        const node = doc.querySelector(`g[data-char-id="${ch.id}"]`);
        if (!node) continue;
        const inner = ser.serializeToString(node).replace(/^<g[^>]*>/, "").replace(/<\/g>$/, "");
        const views = {};
        for (const v of ["front", "back"]) {
          const box = (ch.atlas && ch.atlas[v]) || null;
          if (!box) continue;
          const pad = 6;
          const vb = `${(box[0] - pad).toFixed(1)} ${(box[1] - pad).toFixed(1)} ${(box[2] + pad * 2).toFixed(1)} ${(box[3] + pad * 2).toFixed(1)}`;
          views[v] = vb;
        }
        out[ch.id] = {
          id: ch.id,
          name: ch.name,
          caption: ch.caption,
          garment: ch.garment,
          source: ch.source,
          views,
          inner,
        };
      }
      return Object.keys(out).length ? out : null;
    } catch (e) {
      return null;
    }
  })();
  atlasCache.set(key, job);
  return job;
}

/**
 * 渲染单个人物立绘卡。
 * @param {object|null} atlas loadAtlas() 结果
 * @param {string} period 时期 id
 * @param {string} charId 角色 id
 * @param {"front"|"back"} [view]
 */
export function renderFigure(atlas, period, charId, view = "front") {
  const v = view === "back" ? "back" : "front";
  const ch = atlas && atlas[charId];
  if (ch && ch.views[v]) {
    return `
    <figure class="figure-card" data-figure="1" data-char-id="${escapeXml(charId)}" data-view="${v}" data-period="${escapeXml(period)}">
      <div class="figure-art">
        <svg class="figure-svg" viewBox="${ch.views[v]}" role="img" aria-label="${escapeXml(ch.name)}">${ch.inner}</svg>
      </div>
      <figcaption>
        <b class="figure-name">${escapeXml(ch.name)}</b>
        <span class="figure-caption">${escapeXml(ch.caption || "")}</span>
        <span class="figure-source">${escapeXml(ch.source || "")}</span>
      </figcaption>
    </figure>`;
  }
  // 降级：不依赖外部资产的古风剪影
  const glyph = (ch && ch.name ? ch.name : "人").slice(0, 1);
  return `
    <figure class="figure-card is-fallback" data-figure="1" data-char-id="${escapeXml(charId)}" data-view="${v}" data-period="${escapeXml(period)}" data-fallback="1">
      <div class="figure-art">
        <svg class="figure-silhouette" viewBox="0 0 120 160" role="img" aria-label="${escapeXml(glyph)}">
          <circle cx="60" cy="42" r="22" fill="${C.teal}" fill-opacity="0.85"/>
          <path d="M22 150 Q26 84 60 78 Q94 84 98 150 Z" fill="${I}" fill-opacity="0.82"/>
          <rect x="44" y="6" width="32" height="18" rx="4" fill="${I}" fill-opacity="0.9"/>
          <text x="60" y="126" text-anchor="middle" font-family="STKaiti, KaiTi, SimSun, serif" font-size="28" fill="${PAPER}">${escapeXml(glyph)}</text>
        </svg>
      </div>
      <figcaption>
        <b class="figure-name">${escapeXml(charId)}</b>
        <span class="figure-caption">人物图集未载，暂以剪影代之</span>
      </figcaption>
    </figure>`;
}

/** 舆图快捷提示：当前幕庄点名与路线 */
export function mapCaption(pack, run, actIdx) {
  const act = pack && pack.acts ? pack.acts[actIdx] : null;
  if (!act) return "";
  const mig = migrationState(actIdx, run, pack);
  if (mig.strength === "solid") return `迁徙线已发生：${mig.places.map((p) => p.name).join(" → ")}（实线）`;
  if (mig.stay) return "本支留居旧庄，未启远迁（迁徙线仍为未发生虚线）";
  return `${act.title} · ${act.event}`;
}
