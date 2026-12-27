import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import {
  renderMap,
  renderCountdown,
  renderFigure,
  project,
  ERA_PLACES,
  eraPlaceName,
  eraPlacesFor,
  cleanMapHref,
  computeMapLabelsFor,
  labelItemsMarkup,
  migrationState,
  clanNow,
  baseCoord,
  fitMapScale,
  clampMapView,
  zoomMapViewAt,
  PLACE_COORDS,
  PALETTE,
  MAP_W,
  MAP_H,
  MAP_PERIODS,
  MAP_PERIOD_ORDER,
  periodForYear,
  mapPeriodFor,
  worldMapHref,
  MAP_LODS,
  mapLodFor,
  MAP_MAX_REL,
  migrationSegments,
  migrationConfig,
  mapCaption,
} from "../src/map.js";
import {
  filterNotes,
  sumAlloc,
  HOME_POEM,
  HOME_FEATURES,
  HOME_STEPS,
  SURNAMES,
  SURNAMES_BY_PINYIN,
  SURNAME_ROWS,
  SURNAME_COLS,
  SURNAME_PAGE_SIZE,
  SURNAME_PAGE_COUNT,
  surnamePinyin,
  clampSurnamePage,
  surnameStepPage,
  surnamePageFor,
  surnamePageItems,
  findSurname,
  routeChain,
  homeInnerHtml,
} from "../src/ui.js";

const pack = JSON.parse(
  readFileSync(new URL("../data/surnames/chen.json", import.meta.url), "utf8")
);
const readPack = (id) =>
  JSON.parse(readFileSync(new URL(`../data/surnames/${id}.json`, import.meta.url), "utf8"));
const ALL_IDS = ["chen", "wang", "li", "zhang", "liu", "huang", "lin", "zheng"];
// 迁徙站标：空心朱砂圆圈 + 圈内序号（按宗族所历城市的先后顺序编号）
const ringStops = (html) =>
  [...html.matchAll(/data-mig-order="(\d+)" data-mig-place="([^"]*)"/g)].map((m) => ({
    order: Number(m[1]),
    place: m[2],
  }));
const pendingStops = (html) => (html.match(/data-migration-future-stop="1"/g) || []).length;

test("T-014a 舆图投影（兰勃特等角圆锥）与满幅写实大地图同基准：东亚居中、域外四至入画", () => {
  const de = project(...PLACE_COORDS["江州德安"]);
  assert.equal(de.x, 1652.8);
  assert.equal(de.y, 1121.9);
  const qz = project(...PLACE_COORDS["泉州"]);
  assert.ok(qz.x > de.x && qz.y > de.y, "泉州应在德安东南");
  assert.ok(qz.x > 0 && qz.x < MAP_W && qz.y > 0 && qz.y < MAP_H);
  // 台湾岛（约 121°E, 23.7°N）、钓鱼岛与南海诸岛按真实经纬与比例直接绘入主图（不设附图）
  const tw = project(121.0, 23.7);
  assert.ok(tw.x > qz.x && tw.x < MAP_W && tw.y > qz.y && tw.y < MAP_H);
  const dys = project(123.5, 25.75);
  assert.ok(dys.x > tw.x && dys.y < tw.y, "钓鱼岛应在台湾岛东北");
  const zengmu = project(112.3, 3.9); // 曾母暗沙：南海最南
  assert.ok(zengmu.x > 1600 && zengmu.x < 1700 && zengmu.y > 1650 && zengmu.y < MAP_H);
  // 地理范围放大：北至西伯利亚、西至中亚、东至日本、南至中南半岛
  const sib = project(100, 70);
  assert.ok(sib.x > 1200 && sib.y > 150 && sib.y < 350, "西伯利亚高纬入画");
  const samarkand = project(66.9, 39.65);
  assert.ok(samarkand.x > 700 && samarkand.x < 950 && samarkand.y > 750 && samarkand.y < 900, "中亚入画");
  const tokyo = project(139.7, 35.7);
  assert.ok(tokyo.x > 1950 && tokyo.x < 2100, "日本列岛入画");
  const bangkok = project(100.5, 13.75);
  assert.ok(bangkok.y > 1450 && bangkok.y < 1550, "中南半岛入画");
});

test("T-014b 舆图不叠加幕次数字徽章与时期铭牌：仅保留本贯庄堡、四业与迁徙线", () => {
  const state = { ...pack.initial_state };
  const run = { unlocked: 2, routeIds: [], eligible: [], chosen: null };
  const html = renderMap(state, 2, { pack, run, assetBase: "../assets/" });
  assert.match(html, /data-map="1"/);
  assert.match(html, /data-act-index="2"/);
  // 幕次一、二…数字庄点与左上时期铭牌均已移除
  assert.equal((html.match(/data-act-node=/g) || []).length, 0);
  assert.ok(!/data-map-period-badge|data-period-dot|class="map-period"/.test(html), "不应再渲染时期铭牌与七期轨点");
  assert.ok(!/data-act-node/.test(html), "不应再渲染幕次数字庄点");
  // 本贯庄堡、四业令牌、丁口点阵、部曲小旗与宗族红点已按要求清简，只留迁徙线与编号站圈
  assert.ok(!/data-estate=|data-place-node="seat"|map-seat|map-estate-token|data-pop=/.test(html), "本贯庄堡与四业令牌已移除");
  assert.ok(!/data-troop-count=|map-troops|data-clan-now=|map-clan-now/.test(html), "部曲小旗与宗族红点已清简");
  assert.equal(ringStops(html)[0].order, 1, "宗族所历城市以空心红圈自 1 起编号");
  assert.ok(!/data-map-legend|map-legend|legend-item/.test(html), "左上角迁徙图例已移除");
  // 水墨示意舆图不含行政边界／国界图层或标注
  assert.ok(!/行政边界|国界|疆界|争议地区图/.test(html.replace(/不绘[^"<]*/g, "")), "舆图正文不得出现禁绘图层字样");
  // 只使用六色板色值
  const hexes = new Set((html.match(/#[0-9a-fA-F]{6}/g) || []).map((h) => h.toUpperCase()));
  for (const h of hexes) assert.ok(Object.values(PALETTE).includes(h), `非色板颜色 ${h}`);
});

test("T-014c 迁徙连线：已迁段红色虚线、未迁段浅青绿虚线，均带方向箭头；留庄另标旧庄圈", () => {
  const state = { ...pack.initial_state };
  const before = migrationState(0, { routeIds: [], eligible: [], chosen: null });
  assert.equal(before.strength, "dashed");
  assert.equal(before.future, true);
  assert.equal(before.occurred, false);
  const preview = migrationState(4, { routeIds: [], eligible: [{ id: "rumin_kaiji" }], chosen: null });
  assert.equal(preview.strength, "dashed");
  const picked = migrationState(4, { routeIds: ["rumin_kaiji"], eligible: [], chosen: null });
  assert.equal(picked.occurred, true);
  const stay = migrationState(4, { routeIds: ["shouyimen_jiuzhuang"], eligible: [], chosen: null });
  assert.equal(stay.stay, true);

  // 幕一尚未迁徙：已历本贯与先世祖源各一号空心红圈，未至三城为待至小圈；先世段赭金虚线
  const early = renderMap(state, 0, {
    pack,
    run: { unlocked: 0, routeIds: [], eligible: [], chosen: null },
  });
  assert.match(early, /data-migration-strength="dashed"/);
  assert.match(early, /data-migration-occurred="0"/);
  assert.deepEqual(ringStops(early), [{ order: 1, place: "宛丘" }, { order: 2, place: "江州德安" }]);
  assert.equal(pendingStops(early), 3);
  // 先世祖源地（宛丘）→ 本贯（江州德安）一段为赭金细虚线，与朱砂「本支已历」相区别
  const ancLine = early.match(/<path [^>]*data-migration-ancient="1"[^>]*>/)[0];
  assert.match(ancLine, new RegExp(`stroke="${PALETTE.gold}"`));
  assert.match(ancLine, /stroke-dasharray="12 6"/);
  const futLine = early.match(/<path [^>]*data-line-kind="future-green-dashed"[^>]*>/)[0];
  assert.match(futLine, new RegExp(`stroke="${PALETTE.teal}"`));
  assert.match(futLine, /stroke-dasharray="11 8"/);
  assert.equal((early.match(/data-migration-arrow=/g) || []).length, 3, "先世一段＋德安—邵武—兴化各一枚，短途（兴化—泉州）不叠箭头");
  assert.match(early, /data-migration-arrow="1"[^>]*rotate\(/);

  // 幕五预览仍未发生：保持浅青绿虚线
  const dashed = renderMap(state, 4, {
    pack,
    run: { unlocked: 4, routeIds: [], eligible: [{ id: "rumin_kaiji" }], chosen: null },
  });
  assert.match(dashed, /stroke-dasharray="11 8"/);

  // 择定入闽后：整条已发生路线为朱砂红虚线，不再绘制浅青绿未迁段
  const solid = renderMap(state, 4, {
    pack,
    run: { unlocked: 5, routeIds: ["rumin_kaiji"], eligible: [], chosen: null },
  });
  assert.match(solid, /data-migration-strength="solid"/);
  assert.match(solid, /data-migration-occurred="1"/);
  assert.match(solid, /泉州/);
  const solidLine = solid.match(/<path [^>]*data-migration-occurred-line="1"[^>]*>/)[0];
  assert.match(solidLine, new RegExp(`stroke="${PALETTE.cinnabar}"`));
  assert.match(solidLine, /stroke-dasharray="14 8"/);
  assert.ok(!/data-line-kind="future-green-dashed"/.test(solid), "已迁后不应再绘浅青绿虚线");
  assert.ok((solid.match(/data-migration-arrow=/g) || []).length >= 1);

  // 留庄分支：仍保留未发生浅青绿虚线，并另标「本支留居旧庄」圈
  const stayHtml = renderMap(state, 4, {
    pack,
    run: { unlocked: 4, routeIds: ["shouyimen_jiuzhuang"], eligible: [], chosen: null },
  });
  assert.match(stayHtml, /data-stay-mark="1"/);
  assert.match(stayHtml, /data-migration-strength="dashed"/);
  assert.deepEqual(ringStops(stayHtml), [{ order: 1, place: "宛丘" }, { order: 2, place: "江州德安" }]);
  assert.equal(pendingStops(stayHtml), 3);
});

test("T-014m 宗族所历城市：空心朱砂圆圈按先后次序编号，不再画实心今址红点", () => {
  const state = { ...pack.initial_state };
  const baseGeo = { lon: 115.9, lat: 29.33, name: "江州德安" };
  // 未发生迁徙：今址在江州本贯
  const home = clanNow(baseGeo, { routeIds: [], eligible: [], chosen: null });
  assert.equal(home.name, "江州德安");
  assert.equal(home.moved, false);
  assert.equal(home.lon, 115.9);
  assert.equal(home.lat, 29.33);
  // 守义门旧庄 / 分庄自立：仍在本贯
  const stay = clanNow(baseGeo, { routeIds: ["shouyimen_jiuzhuang"], eligible: [], chosen: null });
  assert.equal(stay.name, "江州德安");
  assert.equal(stay.moved, false);
  // 入闽开基（已择即入）：迁至泉州（118.68, 24.87）
  for (const run of [
    { routeIds: ["rumin_kaiji"], eligible: [], chosen: null },
    { routeIds: [], eligible: [], chosen: { id: "rumin_kaiji" } },
  ]) {
    const moved = clanNow(baseGeo, run);
    assert.equal(moved.name, "泉州");
    assert.equal(moved.moved, true);
    assert.equal(moved.lon, 118.68);
    assert.equal(moved.lat, 24.87);
  }

  // 渲染：全图不再有实心红点，德安处为一号空心朱砂圆圈
  const html = renderMap(state, 0, {
    pack,
    run: { unlocked: 0, routeIds: [], eligible: [], chosen: null },
    assetBase: "../assets/",
  });
  assert.ok(!/data-clan-now=|data-clan-dot=|map-clan-now/.test(html), "宗族实心红点已清简");
  assert.deepEqual(ringStops(html), [{ order: 1, place: "宛丘" }, { order: 2, place: "江州德安" }]);
  const rings = [...html.matchAll(/<circle data-mig-ring="1"[^>]*>/g)].map((m) => m[0]);
  assert.equal(rings.length, 2);
  for (const r of rings) {
    assert.match(r, /fill="none"/, "站圈应为空心圆");
    assert.match(r, new RegExp(`stroke="${PALETTE.cinnabar}"`), "站圈为朱砂红描边");
  }
  const de = project(115.9, 29.33);
  const g2 = html.match(/<g data-migration-stop="1"[^>]*>/)[0];
  assert.ok(g2.includes(`translate(${de.x.toFixed(1)} ${de.y.toFixed(1)})`), "本贯站圈落在德安坐标");
  assert.match(html, /第 2 站 · 江州德安/);
  // 先世祖源地单独标示：一号圈为宛丘，带赭金虚环与「先世祖源」题注
  const g1 = html.match(/<g data-migration-stop="0"[^>]*>/)[0];
  assert.match(g1, /data-mig-ancestor="1"/);
  assert.match(html, /先世祖源 · 宛丘/);
  const ancCoord = project(114.88, 33.73);
  assert.ok(g1.includes(`translate(${ancCoord.x.toFixed(1)} ${ancCoord.y.toFixed(1)})`), "祖源圈落在宛丘坐标");

  // 入闽发生后：宛丘→德安→邵武→兴化→泉州 依次编为 1—5，末站即今址泉州
  const movedHtml = renderMap(state, 4, {
    pack,
    run: { unlocked: 5, routeIds: ["rumin_kaiji"], eligible: [], chosen: null },
    assetBase: "../assets/",
  });
  assert.deepEqual(
    ringStops(movedHtml).map((r) => `${r.order}:${r.place}`),
    ["1:宛丘", "2:江州德安", "3:邵武", "4:兴化", "5:泉州"]
  );
  assert.equal(pendingStops(movedHtml), 0, "已发生路线不再留待至小圈");
  const orders = [...movedHtml.matchAll(/data-mig-order="(\d+)"[^>]*>\s*<title>(?:第 \d+ 站|先世祖源)/g)];
  assert.deepEqual(orders.map((m) => m[1]), ["1", "2", "3", "4", "5"], "序号与站次自洽");
  assert.ok(!/data-place-node="seat"/.test(movedHtml), "本贯庄堡已移除，仅留编号站圈");
});

test("T-014n 择姓页幕次年表随所选姓氏更新：一百一十四姓俱开放，各列本姓档案真实幕次与迁徙脉络", () => {
  // 陈姓（open）：按档案真实十九幕、系年、季数与迁徙脉络
  const chen = homeInnerHtml(pack, { hasSave: false, logs: 0, page: 2, surnamePick: "chen" });
  assert.match(chen, /data-home-acts data-act-surname="chen" data-act-state="open"/);
  assert.match(chen, new RegExp(`<h2>陈姓 · ${pack.meta.title}</h2>`));
  assert.match(chen, /西周—清 前1046—1842 · 锚点固定，存亡由你/);
  assert.equal((chen.match(/data-home-act="/g) || []).length, pack.acts.length);
  assert.equal((chen.match(/class="tl-item[ "]/g) || []).length, pack.acts.length);
  assert.equal((chen.match(/data-act-pending="1"/g) || []).length, 0);
  assert.match(chen, /data-act-note="open"/);
  assert.match(chen, /宛丘受封 → 义门同居 → 奉诏分庄/);
  assert.match(chen, new RegExp(`data-surname-foot-title>择姓 · 陈姓${pack.meta.title}<`));
  assert.match(chen, /data-surname-foot-note>已择此姓/);

  // 王姓（open）：传入其真实参数包后列本姓幕次，不套用陈姓史事
  const wangPack = readPack("wang");
  const wang = homeInnerHtml(wangPack, { hasSave: false, logs: 0, page: 2, surnamePick: "wang" });
  assert.match(wang, /data-home-acts data-act-surname="wang" data-act-state="open"/);
  assert.match(wang, new RegExp(`<h2>王姓 · ${wangPack.meta.title}</h2>`));
  assert.match(wang, /春秋—清 前550—1834 · 锚点固定，存亡由你/);
  assert.equal((wang.match(/data-home-act="/g) || []).length, wangPack.acts.length);
  assert.equal((wang.match(/data-act-pending="1"/g) || []).length, 0);
  assert.match(wang, /data-act-note="open"/);
  assert.match(wang, /太子晋谏 → 衣冠南渡 → 三槐南迁/);
  assert.match(wang, /太子晋谏|王与马共天下|经义述闻/);
  assert.match(wang, new RegExp(`data-surname-foot-title>择姓 · 王姓${wangPack.meta.title}<`));
  assert.match(wang, /data-surname-foot-note>已择此姓/);
  assert.ok(!/约前1046年|嘉祐七年（1062）|<h2>陈姓/.test(wang), "不把陈姓幕次误植到王姓");

  // 缺配保护：择王姓却误传陈姓 pack（或无 pack）时，宁可以「待启」占位，也不张冠李戴
  const mismatch = homeInnerHtml(pack, { hasSave: false, logs: 0, page: 2, surnamePick: "wang" });
  assert.match(mismatch, /data-home-acts data-act-surname="wang" data-act-state="soon"/);
  assert.match(mismatch, /<h2>王姓 · 三槐谱牒<\/h2>/);
  assert.match(mismatch, /太原 · 琅琊 · 周—南宋 · 谱牒编纂中，幕次待启/);
  assert.match(mismatch, /class="home-timeline is-pending" data-act-pending="1"/);
  assert.equal((mismatch.match(/class="tl-item is-pending"/g) || []).length, 1, "幕数未定只占一格");
  assert.equal((mismatch.match(/data-act-pending="1"/g) || []).length, 2, "容器 + 一格待启");
  assert.match(mismatch, /data-act-note="soon"/);
  assert.match(mismatch, /太子晋谏 → 衣冠南渡 → 三槐南迁/);
  assert.match(mismatch, /王姓谱牒编纂中：幕次史事、系年、人物与出处待考订后开放/);
  assert.ok(!/淳化元年（990）|嘉祐七年（1062）|<h2>陈姓/.test(mismatch), "不把陈姓幕次误植到王姓");

  // 选姓切换：每个姓氏配其自有参数包后，年表标识、标题、系年与脉络皆随选姓更新
  for (const s of SURNAMES) {
    const sp = readPack(s.id);
    const html = homeInnerHtml(sp, { hasSave: false, logs: 0, page: 2, surnamePick: s.id });
    assert.match(html, new RegExp(`data-home-acts data-act-surname="${s.id}" data-act-state="open"`), `年表未随 ${s.surname}姓切换`);
    assert.ok(html.includes(`<h2>${s.surname}姓 · ${sp.meta.title}</h2>`), `年表标题缺 ${s.surname}姓`);
    assert.ok(html.includes(routeChain(s.route)), `${s.surname}姓迁徙脉络未入年表`);
    assert.ok(html.includes(`data-surname-foot-title>择姓 · ${s.surname}姓${sp.meta.title}`), `${s.surname}姓页脚标题未更新`);
    assert.ok(html.includes(`data-act-note="open"`), `${s.surname}姓应为开放态`);
    for (const a of sp.acts) assert.ok(html.includes(a.title), `${s.surname}姓缺幕题 ${a.title}`);
  }
  // 攻略页与年表解耦：五幕年表及其按姓数据不再出现在攻略页
  const guide = homeInnerHtml(wangPack, { hasSave: false, logs: 0, page: 1, surnamePick: "wang" });
  assert.ok(!/data-home-acts|data-home-act=|data-act-/.test(guide));
  assert.ok(!/淳化元年（990）|嘉祐七年（1062）|三槐五幕|三槐堂/.test(guide), "攻略页不携带任何姓氏的年表内容");
  assert.match(guide, /攻略 · 四步执谱/, "攻略页页脚为通用说明");
  // 仍为纯字符串自足：无外链、无内联色值、无脚本
  assert.ok(!/https?:\/\//.test(wang + chen + mismatch));
  assert.ok(!/#[0-9a-fA-F]{6}\b/.test(wang + chen + mismatch));
  assert.ok(!/<script/i.test(wang + chen + mismatch));
});

test("T-014d 部曲小旗与四业令牌不再绘出，舆图只留地形、迁徙线与编号站圈", () => {
  const state = { ...pack.initial_state, field: 6, trade: 4, office: 5, arms: 8, pop: 7 };
  const html = renderMap(state, 0, {
    pack,
    run: { unlocked: 0, routeIds: [], eligible: [], chosen: null },
  });
  assert.ok(!/data-troop-count=|map-troops/.test(html), "部曲阵势不随武备数值绘出");
  assert.ok(!/data-pop=|data-estate=|data-place-node="seat"/.test(html), "四业令牌与庄堡已移除");
  assert.equal(ringStops(html).length, 2, "以一号先世祖源圈与二号本贯圈标出宗族所自来");
  assert.match(html, /data-mig-ancestor="1"/, "先世祖源地以赭金虚环单标");
});

test("T-014e 倒计时牌：季数圆牌与余季一致", () => {
  const h3 = renderCountdown(3, 4, 2);
  assert.match(h3, /data-countdown="1" data-left="3" data-cd="4"/);
  assert.equal((h3.match(/class="cd-pip is-full"/g) || []).length, 3);
  assert.equal((h3.match(/class="cd-pip is-empty"/g) || []).length, 1);
  const h0 = renderCountdown(0, 3, 0);
  assert.equal((h0.match(/is-full/g) || []).length, 0);
  assert.equal((h0.match(/is-empty/g) || []).length, 3);
});

test("T-014f 人物立绘：图集缺失时退回古风剪影，有图集时按坐标裁切", () => {
  const fb = renderFigure(null, "songyuan", "songyuan_clan_head_song", "front");
  assert.match(fb, /data-fallback="1"/);
  assert.match(fb, /data-char-id="songyuan_clan_head_song"/);
  const atlas = {
    songyuan_clan_head_song: {
      name: "义门家长",
      caption: "幅巾长袍",
      source: "宋 义门家法",
      views: { front: "108.8 287.2 138.4 256.8", back: "254.6 301.4 130.8 242.6" },
      inner: '<rect x="0" y="0" width="10" height="10"/>',
    },
  };
  const ok = renderFigure(atlas, "songyuan", "songyuan_clan_head_song", "back");
  assert.match(ok, /data-view="back"/);
  assert.match(ok, /viewBox="254.6 301.4 130.8 242.6"/);
  assert.match(ok, /义门家长/);
  assert.ok(!/data-fallback/.test(ok));
});

test("T-014g 岁事说明过滤隐性数值：不向玩家透露忌惮与声望增减", () => {
  const notes = [
    "春荒：仓廪仅支月余。",
    "田产 +2（屯田 2 点，季末维护 −1，首季垦荒 +1）",
    "朝廷忌惮 +1（田产、武备过盛则增，以政绩消弭则减）",
    "声望 +1（官声达六则扬，忌惮达八则损）",
  ];
  const out = filterNotes(notes);
  assert.equal(out.length, 2);
  assert.ok(out.every((l) => !/朝廷忌惮|声望/.test(l)));
  assert.equal(sumAlloc({ t: 2, b: 1, o: 2, w: 0 }), 5);
});

test("T-014h 卷首三页各自独立：卷首开篇、攻略（特点/四步）、择姓（八姓/随姓年表），仅由右上页签导航", () => {
  const p0 = homeInnerHtml(pack, { hasSave: false, logs: 0, page: 0 });
  // 首屏第一页：九句开篇文案逐句不改字、不遗漏
  assert.equal(HOME_POEM.length, 9);
  for (const line of HOME_POEM) {
    assert.ok(p0.includes(line), `首屏缺少开篇句：${line}`);
  }
  assert.match(p0, /data-home-page="0" data-home-page-active="1"/);
  assert.match(p0, /class="home-title"/);
  assert.match(p0, /寻姓<\/span>/);
  assert.match(p0, /九州迁徙录/);
  // 首屏不混入攻略/择姓/年表内容
  assert.equal((p0.match(/data-feature="/g) || []).length, 0);
  assert.equal((p0.match(/data-step-item="1"/g) || []).length, 0);
  assert.equal((p0.match(/data-surname-pick="/g) || []).length, 0);
  assert.equal((p0.match(/data-home-act="/g) || []).length, 0);
  // 三页页签：卷首 / 攻略 / 择姓；导航只此一套（右上三枚页签），页内不设第二套跳转按钮
  assert.equal((p0.match(/class="home-pager-btn"/g) || []).length, 3);
  assert.equal((p0.match(/data-home-page-go="/g) || []).length, 3);
  assert.match(p0, />卷首<\/button>/);
  assert.match(p0, />攻略<\/button>/);
  assert.match(p0, />择姓<\/button>/);
  assert.ok(!/怎么玩/.test(p0), "「怎么玩」已更名为「攻略」");
  assert.match(p0, /data-home-page-go="0"/);
  assert.match(p0, /data-home-page-go="1"/);
  assert.match(p0, /data-home-page-go="2"/);
  assert.equal((p0.match(/home-next-btn|home-nav-row|home-back-btn/g) || []).length, 0);
  // 无存档时只有「展卷入谱」主钮，不出现续谱／另起一册
  assert.match(p0, /data-home-action="enter"[^>]*>展卷入谱</);
  assert.ok(!/data-home-action="(continue|restart)"/.test(p0));
  assert.ok(!/data-home-save=/.test(p0));

  // 第二页攻略：仅游戏特点（六卡）与攻略四步；五幕年表已移至择姓页
  const p1 = homeInnerHtml(pack, { hasSave: false, logs: 0, page: 1 });
  assert.match(p1, /data-home-page="1" data-home-page-active="1"/);
  assert.equal(HOME_FEATURES.length, 6);
  assert.equal(HOME_STEPS.length, 4);
  assert.equal((p1.match(/data-feature="/g) || []).length, 6);
  assert.equal((p1.match(/data-step-item="1"/g) || []).length, 4);
  assert.equal((p1.match(/data-home-act="/g) || []).length, 0, "五幕年表已迁至择姓页");
  assert.ok(!/data-home-acts|data-home-surnames|data-surname-pick=/.test(p1));
  assert.match(p1, /<h2>攻略<\/h2>/);
  assert.match(p1, /分族力 · 推一季 · 择一路 · 观一史/);
  assert.match(p1, /攻略 · 四步执谱/);
  assert.ok(!/怎么玩/.test(p1));
  assert.ok(!p1.includes("你姓什么？"), "攻略页不重复开篇文案");
  assert.equal((p1.match(/class="home-pager-btn"/g) || []).length, 3);
  assert.equal((p1.match(/data-home-page-go="/g) || []).length, 3, "攻略页经右上页签往返，页内无第二套导航");
  assert.ok(!/回卷首|回攻略|择姓 · 谁家谱牒|攻略 · 陈姓/.test(p1));
  assert.ok(!/约前1046年|嘉祐七年（1062）/.test(p1), "年表不再混入攻略页");

  // 第三页择姓：按拼音排序、每页 2 行 × 4 列（8 姓）+ 随所选姓氏更新的五幕年表
  const p2 = homeInnerHtml(pack, { hasSave: false, logs: 0, page: 2 });
  assert.match(p2, /data-home-page="2" data-home-page-active="1"/);
  assert.equal((p2.match(/data-feature="/g) || []).length, 0);
  assert.equal((p2.match(/data-step-item="1"/g) || []).length, 0);
  assert.ok(!/怎么玩/.test(p2));
  assert.equal(SURNAMES.length, 114);
  assert.equal(SURNAME_ROWS, 2);
  assert.equal(SURNAME_COLS, 4);
  assert.equal(SURNAME_PAGE_SIZE, 8);
  assert.equal(SURNAME_PAGE_COUNT, 15);
  assert.equal((p2.match(/data-surname-pick="/g) || []).length, SURNAME_PAGE_SIZE);
  assert.match(p2, /data-surname-page="0" data-surname-page-count="15"/);
  assert.match(p2, /data-surname-pick="chen"[^>]*aria-pressed="true"/);
  assert.equal((p2.match(/aria-pressed="true"/g) || []).length, 1);
  assert.equal((p2.match(/class="home-pager-btn"/g) || []).length, 3);
  assert.equal((p2.match(/data-home-page-go="/g) || []).length, 3, "择姓页经右上页签往返，页内无第二套导航");
  assert.ok(!/回卷首|回攻略/.test(p2));
  // 幕次年表归择姓页：陈姓（open）为档案真实十九幕 + 迁徙脉络
  assert.match(p2, /<section class="home-block home-acts-block" data-home-acts data-act-surname="chen" data-act-state="open"/);
  assert.equal((p2.match(/data-home-act="/g) || []).length, pack.acts.length);
  assert.match(p2, new RegExp(`<h2>陈姓 · ${pack.meta.title}</h2>`));
  assert.match(p2, /西周—清 前1046—1842 · 锚点固定，存亡由你/);
  assert.match(p2, /约前1046（武王克殷）/);
  assert.match(p2, /清道光二十二年（1842）/);
  assert.match(p2, /data-act-note="open"/);
  assert.match(p2, /宛丘受封 → 义门同居 → 奉诏分庄/);
  assert.match(p2, new RegExp(`data-surname-foot-title>择姓 · 陈姓${pack.meta.title}<`));
  // 年表排在择姓列谱之后、页脚之前
  assert.ok(p2.indexOf("data-home-surnames") < p2.indexOf("data-home-acts") && p2.indexOf("data-home-acts") < p2.indexOf("class=\"home-foot\""));
  // 单机自足：不含外链，颜色仅由主题类名承载（HTML 内无色值）
  assert.ok(!/https?:\/\//.test(p0 + p1 + p2));
  assert.ok(!/#[0-9a-fA-F]{6}\b/.test(p0 + p1 + p2));
  assert.ok(!/<script/i.test(p0 + p1 + p2));
});

test("T-014i 卷首首页：有旧册时提供续谱与二次确认的另起一册（攻略与择姓页皆可入谱）", () => {
  const base = {
    hasSave: true,
    actLine: "旧册在案 · 幕二 · 至公无私 · 第 2 / 3 季",
    continueLabel: "续谱 · 回幕二",
    armed: false,
    logs: 3,
    page: 0,
  };
  const html = homeInnerHtml(pack, base);
  assert.match(html, /data-home-save="1"/);
  assert.match(html, /旧册在案/);
  assert.match(html, /data-home-action="continue"[^>]*>续谱 · 回幕二</);
  assert.match(html, /data-home-action="restart"[^>]*>另起一册</);
  assert.ok(!/再点一次/.test(html));
  assert.match(html, /试玩记录 3 局/);
  assert.equal((html.match(/data-home-action="continue"/g) || []).length, 1);
  // 攻略页与择姓页页脚同样可续谱/另起
  for (const pg of [1, 2]) {
    const htmlP = homeInnerHtml(pack, { ...base, page: pg });
    assert.equal((htmlP.match(/data-home-action="continue"/g) || []).length, 1, `第 ${pg} 页应可续谱`);
    assert.equal((htmlP.match(/data-home-action="restart"/g) || []).length, 1, `第 ${pg} 页应可另起`);
  }

  const armed = homeInnerHtml(pack, { ...base, armed: true });
  assert.match(armed, /data-home-action="restart"[^>]*>再点一次 · 舍此旧册</);
  // 终局旧册：主钮改为回看，不误导为继续经营
  const ended = homeInnerHtml(pack, {
    hasSave: true,
    actLine: "旧册已终 · 十九幕通关 · 可回看终局",
    continueLabel: "回看终局",
    armed: false,
    logs: 1,
    page: 0,
  });
  assert.match(ended, /data-home-action="continue"[^>]*>回看终局</);
  assert.match(ended, /旧册已终 · 十九幕通关/);
});

test("T-014j 择姓：一百一十四姓俱开放可展卷，未知姓氏回退陈姓", () => {
  assert.equal(SURNAMES.length, 114);
  for (const s of SURNAMES) assert.equal(s.status, "open", `${s.surname}姓应为开放`);
  assert.equal(findSurname("chen").status, "open");
  assert.equal(findSurname("wang").status, "open");
  assert.equal(findSurname("unknown").id, "chen", "未知姓氏回退陈姓");

  // 王姓开放态：择姓条可即展卷，主钮直接展卷入谱
  const wangPack = readPack("wang");
  const wangHtml = homeInnerHtml(wangPack, {
    hasSave: false,
    logs: 0,
    page: 2,
    surnamePick: "wang",
    surnamePage: surnamePageFor("wang"),
  });
  assert.match(wangHtml, /data-surname-pick="wang"[^>]*aria-pressed="true"/);
  assert.match(wangHtml, /data-surname-current="wang"/);
  assert.match(wangHtml, /已择 <b>王姓<\/b> · 太原 · 琅琊三槐：幕次史实与典籍出处齐备，可即展卷/);
  assert.match(wangHtml, /data-home-action="enter"[^>]*>展卷入谱</);
  assert.ok(!/先以陈姓展卷|谱牒尚在编纂/.test(wangHtml));
  assert.match(wangHtml, /data-surname-foot-note>已择此姓/);
  // 首屏主钮同步
  const wang0 = homeInnerHtml(wangPack, { hasSave: false, logs: 0, page: 0, surnamePick: "wang" });
  assert.match(wang0, /data-home-action="enter"[^>]*>展卷入谱</);
  assert.match(wang0, new RegExp(`<p class="home-kicker">王姓 · ${readPack("wang").meta.title} · 古风策略经营</p>`));
  assert.ok(!/王姓谱牒待启/.test(wang0));
  // 陈姓开放态
  const chen0 = homeInnerHtml(pack, { hasSave: false, logs: 0, page: 0, surnamePick: "chen" });
  assert.match(chen0, /data-home-action="enter"[^>]*>展卷入谱</);
  // 逐页检阅：一百一十四姓每张姓卡皆附郡望堂号与迁徙脉络，无内联色值
  let cards = "";
  let stateCount = 0;
  for (let p = 0; p < SURNAME_PAGE_COUNT; p++) {
    const html = homeInnerHtml(pack, { hasSave: false, logs: 0, page: 2, surnamePage: p });
    assert.equal((html.match(/data-surname-pick="/g) || []).length, surnamePageItems(p).length);
    assert.match(html, new RegExp(`data-surname-page="${p}" data-surname-page-count="${SURNAME_PAGE_COUNT}"`));
    cards += html;
  }
  stateCount = (cards.match(/class="surname-state">现可展卷</g) || []).length;
  assert.equal(stateCount, 114, "一百一十四张姓卡皆标「现可展卷」");
  assert.ok(!/编纂中/.test(cards));
  for (const s of SURNAMES) {
    assert.ok(cards.includes(`${s.surname}姓`), `缺姓卡：${s.surname}`);
    assert.ok(cards.includes(s.xianwang), `缺郡望：${s.xianwang}`);
    assert.ok(cards.includes(s.route), `缺脉络：${s.surname}`);
  }
  assert.ok(!/#[0-9a-fA-F]{6}/.test(cards));
});

test("T-014w 择姓列谱按拼音排序、每页 2 行 × 4 列、滚轮翻页边界", () => {
  assert.equal(SURNAMES_BY_PINYIN.length, 114);
  assert.equal(SURNAME_PAGE_COUNT, 15);
  // 拼音主序严格非降，同音按汉字字典序
  for (let i = 1; i < SURNAMES_BY_PINYIN.length; i++) {
    const prev = surnamePinyin(SURNAMES_BY_PINYIN[i - 1].id);
    const curr = surnamePinyin(SURNAMES_BY_PINYIN[i].id);
    assert.ok(prev <= curr, `拼音乱序：${prev} → ${curr}`);
    if (prev === curr) {
      assert.ok(
        new Intl.Collator("zh-CN").compare(SURNAMES_BY_PINYIN[i - 1].surname, SURNAMES_BY_PINYIN[i].surname) <= 0,
        `同音乱序：${SURNAMES_BY_PINYIN[i - 1].surname} → ${SURNAMES_BY_PINYIN[i].surname}`
      );
    }
  }
  assert.equal(SURNAMES_BY_PINYIN.slice(0, 8).map((s) => s.surname).join(""), "艾白蔡曹柴常陈程");
  assert.equal(SURNAMES_BY_PINYIN.slice(-2).map((s) => s.surname).join(""), "诸葛邹");
  // 全部 114 姓按页切分无重无漏，末页余 2 姓
  const seen = new Set();
  for (let p = 0; p < SURNAME_PAGE_COUNT; p++) {
    const items = surnamePageItems(p);
    assert.ok(items.length <= SURNAME_PAGE_SIZE, `第 ${p + 1} 页超过八姓`);
    if (p < SURNAME_PAGE_COUNT - 1) assert.equal(items.length, SURNAME_PAGE_SIZE);
    for (const s of items) {
      assert.ok(!seen.has(s.id), `重复姓氏：${s.id}`);
      seen.add(s.id);
      assert.equal(clampSurnamePage(surnamePageFor(s.id)), p);
    }
  }
  assert.equal(seen.size, 114);
  // 翻页步进与边界钳制（滚轮向下 +1、向上 -1）
  assert.equal(surnameStepPage(0, -1), 0);
  assert.equal(surnameStepPage(0, 1), 1);
  assert.equal(surnameStepPage(14, 1), 14);
  assert.equal(surnameStepPage(14, -1), 13);
  assert.equal(clampSurnamePage(-5), 0);
  assert.equal(clampSurnamePage(99), 14);
  assert.equal(surnamePageFor("chen"), 0);
  assert.equal(surnamePageFor("wang"), 9);
  // 每页渲染的姓卡顺序与拼音序一致，分页条同步且首尾页禁点
  const first = homeInnerHtml(pack, { hasSave: false, logs: 0, page: 2, surnamePage: 0 });
  const last = homeInnerHtml(pack, { hasSave: false, logs: 0, page: 2, surnamePage: 14 });
  const cardIds = (html) => [...html.matchAll(/data-surname-pick="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(cardIds(first), SURNAMES_BY_PINYIN.slice(0, 8).map((s) => s.id));
  assert.deepEqual(cardIds(last), SURNAMES_BY_PINYIN.slice(-2).map((s) => s.id));
  assert.match(first, /data-surname-page-go="prev"[^>]*disabled/);
  assert.match(last, /data-surname-page-go="next"[^>]*disabled/);
  assert.match(first, /第 1 \/ 15 页 · 鼠标滚轮切换/);
  assert.match(last, /第 15 \/ 15 页 · 鼠标滚轮切换/);
  // 分页翻页控件与页签导航互不混淆
  assert.equal((first.match(/data-home-page-go="/g) || []).length, 3);
  assert.equal((first.match(/data-surname-page-go="/g) || []).length, 2);
});

test("T-014k 舆图视口：满幅铺展可滚轮缩放拖动并限位，不设缩放按钮与附图外框", () => {
  assert.equal(MAP_W, 2600);
  assert.equal(MAP_H, 1831);
  // 初始 cover 比例：直接铺满显示区（不再 contain 留边）
  assert.equal(fitMapScale(950, 900), 900 / 1831);
  assert.equal(fitMapScale(950, 600), 950 / 2600);
  assert.equal(fitMapScale(1000, 1000), 1000 / 1831);
  assert.equal(fitMapScale(0, 600), 0);
  // 初始/复位对齐：横向铺满；纵向溢出时靠底（本贯与南海诸岛入镜）
  const fit = fitMapScale(950, 600); // 950/2600 → 2600×k=950、1831×k≈669
  const init = clampMapView({ k: fit, x: NaN, y: NaN }, 950, 600, fit, fit * 4);
  assert.equal(init.k, fit);
  assert.equal(init.x, 0);
  assert.equal(init.y, Math.round((600 - MAP_H * fit) * 10) / 10);
  // 竖向窄屏：横向溢出靠右（露出东南沿海与台湾），高度铺满
  const tallFit = fitMapScale(390, 700);
  assert.equal(tallFit, 700 / 1831);
  const tall = clampMapView({ k: tallFit, x: NaN, y: NaN }, 390, 700, tallFit, tallFit * 4);
  assert.equal(tall.k, tallFit);
  assert.equal(tall.x, Math.round((390 - MAP_W * tallFit) * 10) / 10);
  assert.equal(tall.y, 0);
  // 放大后平移限位：左/上不得露白，右/下不得露白
  const zoomed = zoomMapViewAt({ k: fit, x: 0, y: init.y }, 950, 600, fit, fit * 4, 2, 475, 300);
  assert.equal(zoomed.k, fit * 2);
  assert.ok(zoomed.x <= 0 && zoomed.y <= 0 && zoomed.x >= 950 - MAP_W * fit * 2 && zoomed.y >= 600 - MAP_H * fit * 2);
  const tooBig = zoomMapViewAt({ k: fit, x: 0, y: 0 }, 950, 600, fit, fit * 4, 99, 475, 300);
  assert.equal(tooBig.k, fit * 4, "缩放不超过上限 4×，放大以指针为锚");
  // 渲染结构：满幅视口 + 写实底图 + 前景细节层 + 断代地名层；已去除缩放按钮、暗角与 HTML 图题签
  const html = renderMap(pack.initial_state, 0, { pack, run: { unlocked: 0, routeIds: [], eligible: [], chosen: null }, assetBase: "../assets/" });
  assert.match(html, /data-map-flat="1"/);
  assert.match(html, /data-map-viewport/);
  assert.match(html, /data-map-world/);
  assert.match(html, /style="--map-w:2600px;--map-h:1831px;/);
  assert.match(html, /class="map-svg" width="2600" height="1831" viewBox="0 0 2600 1831"/);
  assert.match(html, /href="\.\.\/assets\/maps\/shangzhou_clean\.svg"/, "陈姓幕一（前1046）应载商周写实底图");
  assert.match(html, /data-layer="map-labels"/);
  assert.match(html, /data-layer="detail"/);
  assert.match(html, /data-layer="hud-markers"/);
  assert.match(html, /data-layer="eratoponyms"/);
  assert.ok(!/data-act-node=|data-map-period-badge/.test(html), "幕次数字庄点与时期铭牌已从主图移除");
  assert.ok(!/data-map-zoom|map-zoom|map-vignette/.test(html), "不应再出现缩放按钮与暗角遮罩");
  assert.ok(!/map-cartouche|data-layer="cartouche"|滚轮缩放 · 按住拖动/.test(html), "HTML 图题签浮层已按要求移除");
  // 写实底图已满幅无外框：无赭金图廓晕边、无暗角、纸底与海陆均铺满 2600×1831
  const svgText = readFileSync(new URL("../assets/maps/songyuan_world.svg", import.meta.url), "utf8");
  assert.ok(!/stroke="#E8C98A" stroke-width="18"/.test(svgText), "旧外框晕边应已移除");
  assert.ok(!/map-vignette2/.test(svgText), "旧暗角应已移除");
  assert.match(svgText, /<rect width="2600" height="1831" fill="#F6E7C1" id="paper-base"\/>/);
  assert.match(svgText, /viewBox="0 0 2600 1831"/);
  assert.match(svgText, /data-projection="lambert_conformal_conic"/);
  assert.match(svgText, /data-lon-range="45-150"/);
  assert.match(svgText, /data-lat-range="0-74"/);
  // 真实地理底图：海岸线陆地、河湖与南海诸岛同在主图，不设单独附图框
  assert.match(svgText, /id="landmass"/);
  assert.match(svgText, /data-layer="southsea"/);
  assert.match(svgText, /data-merged="1"/);
  assert.ok(!/southsea-inset|南海诸岛附图/.test(svgText), "南海诸岛不再以附图形式另框");
  // 仍只用六色板
  const hexes = new Set((html.match(/#[0-9a-fA-F]{6}/g) || []).map((h) => h.toUpperCase()));
  for (const h of hexes) assert.ok(Object.values(PALETTE).includes(h), `非色板颜色 ${h}`);
});

test("T-014l 舆图按当前年代自动切换时期：七时期边界、底图与题签同步", () => {
  const cases = [
    [-3000, "shanggu"],
    [-2070, "shangzhou"],
    [-500, "shangzhou"],
    [-221, "qinhan"],
    [0, "qinhan"],
    [220, "weijin"],
    [589, "suitang"],
    [700, "suitang"],
    [907, "songyuan"],
    [990, "songyuan"],
    [1062, "songyuan"],
    [1368, "ming"],
    [1520, "ming"],
  ];
  for (const [y, id] of cases) assert.equal(periodForYear(y), id, `年份 ${y} 应属 ${id}`);
  assert.equal(periodForYear(undefined), "songyuan");
  assert.equal(periodForYear("abc"), "songyuan");
  // 陈姓五幕（前1046—1062）跨周宋两期：幕一载商周底图，其后为宋元底图
  assert.deepEqual(
    pack.acts.map((_, i) => mapPeriodFor(pack, i)),
    ["shangzhou", "songyuan", "songyuan", "songyuan", "songyuan"]
  );
  // 合成跨代参数包：以幕次年份自动择期，不写死底图
  const synth = {
    meta: { surname: "陈", place: "江州德安", era: "历代" },
    acts: [
      { year: -500, period: "shangzhou", title: "幕一", yearLabel: "前500年", cd: 3, routes: [], event: "" },
      { year: 100, period: "qinhan", title: "幕二", yearLabel: "100年", cd: 3, routes: [], event: "" },
      { year: 700, period: "suitang", title: "幕三", yearLabel: "700年", cd: 3, routes: [], event: "" },
      { year: 1400, period: "ming", title: "幕四", yearLabel: "1400年", cd: 3, routes: [], event: "" },
    ],
  };
  assert.equal(mapPeriodFor(synth, 0), "shangzhou");
  assert.equal(mapPeriodFor(synth, 2), "suitang");
  assert.equal(mapPeriodFor(synth, 3), "ming");
  // 年份缺失时回退参数包显式时期
  assert.equal(mapPeriodFor({ meta: {}, acts: [{ title: "无年", period: "weijin" }] }, 0), "weijin");
  const state = { ...pack.initial_state };
  const run = { unlocked: 0, routeIds: [], eligible: [], chosen: null };
  const tang = renderMap(state, 2, { pack: synth, run, assetBase: "../assets/" });
  assert.match(tang, /data-map-period="suitang"/);
  assert.match(tang, /data-map-period-name="隋唐"/);
  assert.match(tang, /data-map-year="700"/);
  assert.match(tang, /href="\.\.\/assets\/maps\/suitang_clean\.svg"/);
  assert.match(tang, /data-world-period="suitang"/);
  assert.ok(!/data-map-period-badge|data-period-dot/.test(tang), "时期铭牌与七期轨点已移除");
  assert.ok(!/data-cartouche-period|map-cartouche/.test(tang), "图题签已移除");
  assert.ok(!/songyuan_world\.svg|songyuan_clean\.svg/.test(tang), "隋唐幕不应再加载宋元底图");
  // 时期更替（隋唐→明）带过渡标记，供淡入与年代更迭提示
  const ming = renderMap(state, 3, { pack: synth, run, assetBase: "../assets/", prevPeriod: "suitang" });
  assert.match(ming, /data-map-period="ming"/);
  assert.match(ming, /data-era-change="1"/);
  assert.match(ming, /href="\.\.\/assets\/maps\/ming_clean\.svg"/);
  assert.ok(!/data-cartouche-period|map-cartouche/.test(ming), "图题签已移除");
  // 同期末变不触发过渡
  const same = renderMap(state, 2, { pack: synth, run, assetBase: "../assets/", prevPeriod: "suitang" });
  assert.match(same, /data-era-change="0"/);
  // 七时期底图资产齐备且共享同一画布基准
  assert.deepEqual(MAP_PERIOD_ORDER, ["shanggu", "shangzhou", "qinhan", "weijin", "suitang", "songyuan", "ming"]);
  for (const id of MAP_PERIOD_ORDER) {
    assert.ok(MAP_PERIODS[id] && MAP_PERIODS[id].name && MAP_PERIODS[id].basis, `缺时期元数据 ${id}`);
    const href = worldMapHref(id, "../assets/");
    assert.equal(href, `../assets/maps/${id}_world.svg`);
    const file = new URL(`../assets/maps/${id}_world.svg`, import.meta.url);
    assert.ok(existsSync(file), `缺底图 ${id}_world.svg`);
    const head = readFileSync(file, "utf8").slice(0, 1200);
    assert.match(head, /viewBox="0 0 2600 1831"/);
    assert.match(head, /data-projection="lambert_conformal_conic"/);
    assert.match(head, new RegExp(`data-period="${id}"`));
    assert.match(head, /data-compliance="no-borders"/);
  }
  // 超越末年的年代沿用明朝舆图
  assert.equal(periodForYear(1900), "ming");
});

test("T-014o 七姓舆图迁徙线：按参数包声明绘线，择定主路后线末终点即今址红点", () => {
  for (const id of ALL_IDS) {
    const p = readPack(id);
    const mig = p.meta.migration || null;
    const cfg = mig || { route: "rumin_kaiji", places: ["江州德安", "邵武", "兴化", "泉州"], stay: ["shouyimen_jiuzhuang", "fenzhuang_zili"] };
    const lastIdx = p.acts.length - 1;
    if (mig) {
      assert.ok(mig.places.length >= 2, `${id} 迁徙线至少两处地名`);
      assert.ok(Array.isArray(mig.showActs) && mig.showActs.length >= 1, `${id} 须声明 showActs`);
      for (const i of mig.showActs) assert.ok(i >= 0 && i <= lastIdx, `${id} showActs 越界 ${i}`);
      // 七姓：迁徙主路与留庄路线须为该姓某幕的可达路线，且见于迁徙线展示的那一幕
      const allIds = p.acts.flatMap((a) => a.routes.map((r) => r.id));
      assert.ok(allIds.includes(mig.route), `${id} 迁徙主路 ${mig.route} 不在任何一幕路线中`);
      for (const s of mig.stay) assert.ok(allIds.includes(s), `${id} 留庄路线 ${s} 不在任何一幕路线中`);
      const showActIds = mig.showActs.flatMap((i) => p.acts[i].routes.map((r) => r.id));
      assert.ok(showActIds.includes(mig.route), `${id} 迁徙主路 ${mig.route} 不在展示幕路线中`);
    }
    // 迁徙线全程在舆图上展示：未择主路一律虚线、择定主路（已发生）一律实线
    const showIdx = mig ? mig.showActs[mig.showActs.length - 1] : lastIdx;
    const hidden = mig && mig.showActs.length < p.acts.length ? [0, 1, 2, 3].find((i) => !mig.showActs.includes(i)) : null;
    if (hidden !== null) {
      assert.equal(migrationState(hidden, { routeIds: [] }, p).show, true, `${id} 幕${hidden + 1} 亦应展示迁徙路线`);
      assert.equal(migrationState(hidden, { routeIds: [] }, p).strength, "dashed");
      const h = renderMap({ ...p.initial_state }, hidden, { pack: p, run: { unlocked: hidden + 1, routeIds: [], eligible: [], chosen: null }, assetBase: "../assets/" });
      const hRings = ringStops(h);
      assert.ok(
        /data-migration-strength="dashed"/.test(h) &&
          hRings.length >= 1 &&
          hRings.every((r, i) => r.order === i + 1) &&
          pendingStops(h) >= 1,
        `${id} 未发生迁徙应以虚线显示，已历城市编号成圈、未至之城留待至小圈`
      );
    }
    const before = migrationState(showIdx, { routeIds: [], chosen: null }, p);
    assert.equal(before.show, true, `${id} 末幕应展示迁徙线`);
    assert.equal(before.strength, "dashed");
    assert.equal(before.route, cfg.route);
    const after = migrationState(showIdx, { routeIds: [cfg.route], chosen: null }, p);
    assert.equal(after.strength, "solid", `${id} 择定主路应为实线`);
    assert.equal(after.occurred, true);
    // 迁徙线站数 = 可解析地名数（七姓地名须全部落于舆图坐标）
    if (mig) assert.equal(after.places.length, cfg.places.length, `${id} 有地名未解析到舆图坐标`);
    const endName = after.places[after.places.length - 1].name;
    // 今址：未迁在本贯，择定主路后移至线末终点
    const base = baseCoord(p, showIdx);
    const stayNow = clanNow(base, { routeIds: [] }, p);
    assert.equal(stayNow.moved, false);
    const moved = clanNow(base, { routeIds: [cfg.route] }, p);
    assert.equal(moved.moved, true, `${id} 择定主路后今址应迁移`);
    assert.equal(moved.name, endName, `${id} 今址应落在线末`);
    // 舆图输出：本包路线 id、按先后次序编号的空心红圈（末圈即今址）、仅用六色板
    const html = renderMap(
      { ...p.initial_state },
      showIdx,
      { pack: p, run: { unlocked: 5, routeIds: [cfg.route], eligible: [], chosen: null }, assetBase: "../assets/" }
    );
    assert.match(html, new RegExp(`data-migration-route="${cfg.route}"`));
    assert.match(html, /data-migration-strength="solid"/);
    const rings = ringStops(html);
    const chainEnd = migrationSegments(showIdx, { routeIds: [cfg.route], chosen: null }, p).occurred.slice(-1)[0].name;
    assert.deepEqual(rings.map((r) => r.order), rings.map((_, i) => i + 1), `${id} 站圈须按先后次序 1…n 连续编号`);
    assert.equal(rings[rings.length - 1].place, chainEnd, `${id} 末号圈应落在线末`);
    assert.ok(rings.length >= 2, `${id} 迁徙线至少两站编号`);
    assert.match(html, /<circle data-mig-ring="1"[^>]*fill="none"/, `${id} 站圈应为空心圆`);
    const chainPts = migrationSegments(showIdx, { routeIds: [cfg.route], chosen: null }, p).occurred.map((q) => project(q.lon, q.lat));
    const hasLongHop = chainPts.some((q, i) => i > 0 && Math.hypot(q.x - chainPts[i - 1].x, q.y - chainPts[i - 1].y) >= 30);
    const arrowCount = (html.match(/data-migration-arrow=/g) || []).length;
    if (hasLongHop) assert.ok(arrowCount >= 1, `${id} 迁徙线须有方向箭头`);
    else assert.equal(arrowCount, 0, `${id} 同城群短途不叠箭头，方向由序号表达`);
    assert.ok(!/data-clan-now=|data-clan-dot=/.test(html), `${id} 不再单绘宗族红点（由站圈末号表示）`);
    assert.equal(pendingStops(html), 0, `${id} 已择定主路后不再留待至小圈`);
    const hexes = new Set((html.match(/#[0-9a-fA-F]{6}/g) || []).map((h) => h.toUpperCase()));
    for (const h of hexes) assert.ok(Object.values(PALETTE).includes(h), `${id} 非色板颜色 ${h}`);
  }
});

test("T-015p 分姓存档：八姓各存一册互不覆盖，陈姓兼容旧单键", async () => {
  const { createStorage, SAVE_KEY } = await import("../src/storage.js");
  const mem = new Map();
  const backend = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
  const st = createStorage(backend);
  const snap = (packId, act) => ({ version: 1, savedAt: 1, packId, data: { act } });
  for (const id of ALL_IDS) {
    const res = st.saveProgress(snap(id, id === "chen" ? 1 : 0), id);
    assert.equal(res.ok, true);
    assert.ok(mem.has(`${SAVE_KEY}.${id}`), `${id} 未写入分姓键`);
  }
  for (const id of ALL_IDS) {
    const got = st.loadProgress(id);
    assert.equal(got.error, null);
    assert.equal(got.data.packId, id, `${id} 读档串姓`);
    assert.equal(got.data.data.act, id === "chen" ? 1 : 0);
  }
  // 清除一族不影响余姓
  st.clearProgress("wang");
  assert.equal(st.loadProgress("wang").data, null);
  assert.equal(st.loadProgress("li").data.packId, "li");
  // 旧单键（陈姓旧档）可被陈姓读回
  st.clearProgress("chen");
  assert.equal(mem.has(SAVE_KEY), false);
  mem.set(SAVE_KEY, JSON.stringify(snap("chen", 3)));
  assert.equal(st.loadProgress("wang").data, null, "旧单键不得串读给王姓");
  assert.equal(st.loadProgress("chen").data.data.act, 3, "陈姓应回落读到旧单键");
});

test("T-014q 断代地名：族谱地名按幕次当年称谓、域外古城按历史时期标注，位置参真实经纬", () => {
  const byId = Object.fromEntries(ERA_PLACES.sites.map((s) => [s.id, s]));
  assert.ok(ERA_PLACES.counts.genealogy >= 80, "族谱地名须覆盖八姓主要地名");
  assert.ok(ERA_PLACES.counts.foreign >= 25, "域外重要古城须成规模");
  assert.equal(ERA_PLACES.sites.length, ERA_PLACES.counts.total);
  // 真实经纬同源投影：全部落在 2600×1831 画布内
  for (const s of ERA_PLACES.sites) {
    const p = project(s.lon, s.lat);
    assert.ok(p.x >= 0 && p.x <= MAP_W && p.y >= 0 && p.y <= MAP_H, `${s.id} 经纬越界`);
    assert.ok(s.names.length > 0 && s.names.every((n) => n.name && n.source), `${s.id} 缺称谓或出处`);
    assert.ok(s.names.every((n) => n.source.length >= 4), `${s.id} 出处过短`);
  }
  // 同一地点在不同年代取当时称谓，不做时代错置
  const name = (id, y) => eraPlaceName(byId[id], y)?.name ?? null;
  assert.equal(name("gp_dean", 990), "江州德安");
  assert.equal(name("gp_dean", 500), "柴桑");
  assert.equal(name("gp_dean", 700), "浔阳");
  assert.equal(name("gp_bianliang", -300), "大梁");
  assert.equal(name("gp_bianliang", 1006), "东京开封府（汴梁）");
  assert.equal(name("gp_jiankang", 318), "建康");
  assert.equal(name("gp_jiankang", 1149), "建康府");
  assert.equal(name("gp_jiankang", 1368), "应天府");
  assert.equal(name("gp_quanzhou", 686), "泉州");
  assert.equal(name("gp_quanzhou", 990), "刺桐城·泉州");
  assert.equal(name("gp_quanzhou", 1662), "泉州府");
  assert.equal(name("gp_taiwan", 325), "夷洲");
  assert.equal(name("gp_taiwan", 1662), "东都（台湾）");
  assert.equal(name("gp_tainan", 106), null, "尚未出现的承天府不得回溯到汉代");
  assert.equal(name("gp_tainan", 1662), "承天府（东都）");
  assert.equal(name("fx_kaesong", 1123), "高丽开京（松都）");
  assert.equal(name("fx_pyongyang", 1123), "高丽西京");
  assert.equal(name("fx_samarkand", 751), "康国·萨末鞬");
  assert.equal(name("fx_samarkand", 1400), "撒马尔罕（帖木儿）");
  assert.equal(name("fx_edo", 1603), "江户");
  assert.equal(name("fx_delhi", 106), null, "尚未建城的德里不得回溯到汉代");
  // 八姓四十幕：每幕均按当年称谓输出族谱地名与域外古城，且坐标可投影
  for (const id of ALL_IDS) {
    const p = readPack(id);
    for (let i = 0; i < p.acts.length; i++) {
      const list = eraPlacesFor(p, i);
      // 先秦断代地名存世有限：商周/上古幕按可得下限校验（族谱≥1、域外≥3），秦汉以后仍按≥7/≥8
      const early = ["shanggu", "shangzhou"].includes(mapPeriodFor(p, i));
      const gNeed = early ? 1 : 7;
      const fNeed = early ? 3 : 8;
      assert.ok(list.filter((x) => x.scope === "genealogy").length >= gNeed, `${id} 幕${i + 1} 族谱地名不足`);
      assert.ok(list.filter((x) => x.scope === "foreign").length >= fNeed, `${id} 幕${i + 1} 域外古城不足`);
      const clanSites = ERA_PLACES.sites.filter((s) => s.scope === "genealogy" && s.clans.includes(id) && eraPlaceName(s, p.acts[i].year));
      for (const s of clanSites) assert.ok(list.some((x) => x.id === s.id), `${id} 幕${i + 1} 漏标本姓地名 ${s.id}`);
      for (const x of list) {
        const pt = project(x.lon, x.lat);
        assert.ok(pt.x >= 0 && pt.x <= MAP_W && pt.y >= 0 && pt.y <= MAP_H);
        assert.equal(x.name, eraPlaceName(byId[x.id], p.acts[i].year)?.name, `${x.id} 非当年称谓`);
      }
    }
  }
  // 舆图渲染：断代地名层与幕次称谓同步，仅用六色板
  const chen990 = renderMap(pack.initial_state, 1, { pack, run: { routeIds: [], chosen: null }, assetBase: "../assets/" });
  assert.match(chen990, /data-layer="eratoponyms"/);
  assert.match(chen990, /data-era-name="江州德安"/);
  assert.match(chen990, /data-era-name="东京开封府（汴梁）"/);
  assert.match(chen990, /data-era-name="刺桐城·泉州"/);
  assert.match(chen990, /data-era-name="高丽开京（松都）"/);
  assert.ok(!/map-cartouche/.test(chen990), "图题签浮层已移除");
  // 幕一（前1046）载商周称谓：宛丘成周等先秦地名，且不出现后世城名
  const chen1046 = renderMap(pack.initial_state, 0, { pack, run: { routeIds: [], chosen: null }, assetBase: "../assets/" });
  assert.match(chen1046, /data-era-name="宛丘"/);
  assert.ok(!/data-era-name="江州德安"/.test(chen1046), "前1046 不得出现宋代德安县名");
  const huang = readPack("huang");
  const huang1662 = renderMap(huang.initial_state, 4, { pack: huang, run: { routeIds: [], chosen: null }, assetBase: "../assets/" });
  assert.match(huang1662, /data-era-name="承天府（东都）"/);
  assert.match(huang1662, /data-era-name="东都（台湾）"/);
  assert.match(huang1662, /data-era-name="鹿耳门"/);
  assert.ok(!/data-era-name="承天府（东都）"/.test(renderMap(huang.initial_state, 0, { pack: huang, run: {}, assetBase: "../assets/" })));
  for (const html of [chen990, huang1662]) {
    const hexes = new Set((html.match(/#[0-9a-fA-F]{6}/g) || []).map((h) => h.toUpperCase()));
    for (const h of hexes) assert.ok(Object.values(PALETTE).includes(h), `非色板颜色 ${h}`);
  }
  // 七时期静态大地图：断代地名层与 JSON 实体目录同步，且同城跨期异名
  for (const pid of MAP_PERIOD_ORDER) {
    const svg = readFileSync(new URL(`../assets/maps/${pid}_world.svg`, import.meta.url), "utf8");
    const json = JSON.parse(readFileSync(new URL(`../assets/maps/${pid}_world.json`, import.meta.url), "utf8"));
    assert.match(svg, /data-layer="eratoponyms"/);
    const eraEnts = json.entities.filter((e) => e.layer === "eratoponyms");
    assert.equal(eraEnts.length, json.counts.eraPlaces);
    assert.ok(eraEnts.every((e) => e.kind === "era_place" && e.name && e.modern && e.source), `${pid} 断代实体字段不全`);
  }
  const wp = (pid, eid) => JSON.parse(readFileSync(new URL(`../assets/maps/${pid}_world.json`, import.meta.url), "utf8"))
    .entities.find((e) => e.id === eid)?.name;
  assert.equal(wp("weijin", "ep_gp_jiankang"), "建康");
  assert.equal(wp("songyuan", "ep_gp_jiankang"), "建康府");
  assert.equal(wp("qinhan", "ep_fx_pyongyang"), "乐浪郡·朝鲜");
  assert.equal(wp("songyuan", "ep_fx_pyongyang"), "高丽西京");
  assert.equal(wp("suitang", "ep_fx_samarkand"), "康国·萨末鞬");
  assert.equal(wp("ming", "ep_fx_samarkand"), "撒马尔罕（帖木儿）");
});

test("T-014r 舆图标注：放大字号不变、缩小时只显示重要城市、标签互不遮挡", () => {
  const viewAt = (rel, x = 0, y = 0, pk = pack, ai = 0) => {
    const pw = 1280, ph = 600;
    const fit = fitMapScale(pw, ph);
    // 以本贯在初始画面中的位置为缩放锚点（模拟玩家对准本贯滚轮放大）
    const basePt = project(...(() => { const c = PLACE_COORDS[pk.meta.place] || [115.9, 29.33]; return c; })());
    void pk, ai;
    const init = clampMapView({ k: fit, x: NaN, y: NaN }, pw, ph, fit, fit * 4);
    const anchorX = Math.min(pw - 1, Math.max(1, basePt.x * fit + init.x));
    const anchorY = Math.min(ph - 1, Math.max(1, basePt.y * fit + init.y));
    const z = zoomMapViewAt({ ...init, fit }, pw, ph, fit, fit * 4, rel, anchorX, anchorY);
    return { k: z.k, fit, pw, ph, x: z.x + x, y: z.y + y };
  };
  const boxOf = (it) => {
    let w = 0;
    for (const ch of it.name) w += ch.charCodeAt(0) > 255 ? it.fs : it.fs * 0.56;
    w += 8;
    return { w, h: it.fs * 1.3 + 4 };
  };
  const assertNoOverlap = (items, view) => {
    const boxes = items.map((it) => {
      const { w, h } = boxOf(it);
      const ax = it.px * view.k + view.x;
      const ay = it.py * view.k + view.y;
      return [ax + it.ox - w / 2, ay + it.oy - h * 0.62, ax + it.ox + w / 2, ay + it.oy + h * 0.38];
    });
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        const overlap = !(a[2] <= b[0] || a[0] >= b[2] || a[3] <= b[1] || a[1] >= b[3]);
        assert.ok(!overlap, `标签重叠：${items[i].name} 与 ${items[j].name}（rel=${(view.k / view.fit).toFixed(2)}）`);
      }
    }
  };
  const chenRun = { unlocked: 0, routeIds: [], eligible: [], chosen: null };
  const zheng = readPack("zheng");
  for (const [pk, ai] of [[pack, 0], [pack, 4], [zheng, 0], [zheng, 4]]) {
    for (const rel of [1, 1.22, 1.8, 2.6, 4]) {
      for (const [dx, dy] of [[0, 0], [-200, -120], [200, 80]]) {
        const view = viewAt(rel, dx, dy, pk, ai);
        const items = computeMapLabelsFor(pk, ai, undefined, view, chenRun);
        // 缩小时（rel=1）只显示重要城市（tier 0／1）
        if (rel === 1) assert.ok(items.every((it) => it.tier <= 1), "缩小时不得显示低层级小城");
        assertNoOverlap(items, view);
        // 渲染标签字号与屏幕补偿缩放：font-size 恒定，外层 scale 为 1/k
        const markup = labelItemsMarkup(items, view.k);
        const fsList = [...markup.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
        for (const fs of fsList) assert.ok([13, 13.5, 14, 15].includes(fs), `非屏幕恒定字号 ${fs}`);
        const scales = [...markup.matchAll(/<g transform="scale\(([\d.]+)\)">/g)].map((m) => Number(m[1]));
        for (const s of scales) assert.ok(Math.abs(s * view.k - 1) < 1e-4, `缺少 scale(1/k) 补偿 ${s} * ${view.k}`);
      }
    }
    // 缩小时数量显著少于放大时，且放大时包含低层级小城
    const small = computeMapLabelsFor(pk, ai, undefined, viewAt(1, 0, 0, pk, ai), chenRun);
    const large = computeMapLabelsFor(pk, ai, undefined, viewAt(4, 0, 0, pk, ai), chenRun);
    assert.ok(small.length >= 5, "缩小时仍应有重要城市");
    assert.ok(large.length > small.length, `放大后应显示更多城市（小 ${small.length} vs 大 ${large.length}）`);
  }
  // 七时期无字底图：存在且不含 <text>
  for (const id of MAP_PERIOD_ORDER) {
    assert.equal(cleanMapHref(id, "../assets/"), `../assets/maps/${id}_clean.svg`);
    const clean = readFileSync(new URL(`../assets/maps/${id}_clean.svg`, import.meta.url), "utf8");
    assert.ok(!/<text\b/.test(clean), `${id}_clean.svg 不应包含烘焙文字`);
    assert.match(clean, /data-compliance="no-borders"/);
  }
});

test("T-014t 分级缩放与分级显示：五档位逐级加注，山川之名只在深层档出现", () => {
  // 档位单调递增、共五档，末档仍在最大缩放的余量之内
  assert.equal(MAP_LODS.length, 5);
  assert.deepEqual(MAP_LODS.map((l) => l.name), ["全域", "州域", "府路", "城邑", "山川"]);
  for (let i = 1; i < MAP_LODS.length; i++) assert.ok(MAP_LODS[i].minRel > MAP_LODS[i - 1].minRel);
  assert.ok(MAP_MAX_REL > MAP_LODS[MAP_LODS.length - 1].minRel, "末档之后仍留可读余量");
  // 按相对缩放落到对应档位
  const at = (rel) => mapLodFor(rel);
  assert.equal(at(1).level, 0);
  assert.equal(at(1.44).level, 0);
  assert.equal(at(1.45).level, 1);
  assert.equal(at(2.2).level, 2);
  assert.equal(at(3.2).level, 3);
  assert.equal(at(4.4).level, 4);
  assert.equal(at(9).level, 4);

  const viewAt = (rel) => {
    const pw = 1280, ph = 600;
    const fit = fitMapScale(pw, ph);
    const basePt = project(...(PLACE_COORDS[pack.meta.place] || [115.9, 29.33]));
    const init = clampMapView({ k: fit, x: NaN, y: NaN }, pw, ph, fit, fit * MAP_MAX_REL);
    const ax = Math.min(pw - 1, Math.max(1, basePt.x * fit + init.x));
    const ay = Math.min(ph - 1, Math.max(1, basePt.y * fit + init.y));
    const z = zoomMapViewAt({ ...init, fit }, pw, ph, fit, fit * MAP_MAX_REL, rel, ax, ay);
    return { k: z.k, fit, pw, ph, x: z.x, y: z.y };
  };
  const run = { unlocked: 0, routeIds: [], eligible: [], chosen: null };
  const tiersOf = (items) => new Set(items.map((it) => it.tier));

  const shallow = computeMapLabelsFor(pack, 0, undefined, viewAt(1), run);
  assert.ok(!shallow.some((it) => it.scope === "terrain"), "全域档不应出现山川注记");
  assert.ok([...tiersOf(shallow)].every((t) => t <= 1));

  const middle = computeMapLabelsFor(pack, 0, undefined, viewAt(2.2), run);
  assert.ok(middle.some((it) => it.tier === 3), "府路档应显城池县邑");

  // 山川档：显出山川湖泊名与寺观遗址，字号仍在屏幕恒定档位内，且互不遮挡
  const view = viewAt(4.6);
  const deep = computeMapLabelsFor(pack, 0, undefined, view, run);
  const terrain = deep.filter((it) => it.scope === "terrain");
  assert.ok(terrain.length >= 4, `山川档应显山川湖泊之名（实际 ${terrain.length}）`);
  assert.ok(terrain.every((it) => it.marker === false), "山川注记不另设点符");
  assert.ok(terrain.every((it) => ["mountain", "river", "lake", "canal"].includes(it.kind)));
  const markup = labelItemsMarkup(deep, view.k);
  const fsList = [...markup.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
  for (const fs of fsList) assert.ok([13, 13.5, 14, 15].includes(fs), `非屏幕恒定字号 ${fs}`);
  assert.match(markup, /class="map-label-item map-terrain-label"[^>]*data-terrain-kind="mountain"/);
  const wOf = (it) => {
    let w = 0;
    for (const ch of it.name) w += ch.charCodeAt(0) > 255 ? it.fs : it.fs * 0.56;
    return { w: w + 8, h: it.fs * 1.3 + 4 };
  };
  const boxes = deep.map((it) => {
    const { w, h } = wOf(it);
    const ax = it.px * view.k + view.x + it.ox;
    const ay = it.py * view.k + view.y + it.oy;
    return [ax - w / 2, ay - h * 0.62, ax + w / 2, ay + h * 0.38];
  });
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      assert.ok(a[2] <= b[0] || a[0] >= b[2] || a[3] <= b[1] || a[1] >= b[3], `山川档标签重叠：${deep[i].name} 与 ${deep[j].name}`);
    }
  }

  // 幕次数据属性与 CSS 档位样式：近景皴笔在全域／州域两档收起
  const html = renderMap(pack.initial_state, 0, { pack, run, assetBase: "../assets/", view });
  assert.match(html, /data-lod="4" data-lod-name="山川"/);
  const css = readFileSync(new URL("../styles/theme.css", import.meta.url), "utf8");
  assert.match(css, /\[data-lod="2"\] \[data-layer="detail"\]/);
  assert.match(css, /\.map-scene \[data-layer="detail"\] \{ opacity: 0;/, "默认（全域／州域）应收起近景皴笔");
});

test("T-014s 已迁徙路线：自最初位置至当前位置为红色虚线，未发生段为浅青绿虚线", async () => {  const { migrationSegments } = await import("../src/map.js");
  const close = (a, b, tol = 0.35) => Math.abs(a.lon - b.lon) < tol && Math.abs(a.lat - b.lat) < tol;
  for (const id of ALL_IDS) {
    const p = readPack(id);
    const cfg = p.meta.migration || { route: "rumin_kaiji", places: ["江州德安", "邵武", "兴化", "泉州"] };
    for (let i = 0; i < p.acts.length; i++) {
      const run = { routeIds: [], chosen: null };
      const seg = migrationSegments(i, run, p);
      const html = renderMap(p.initial_state, i, { pack: p, run, assetBase: "../assets/" });
      assert.ok(close(seg.occurred[seg.occurred.length - 1], seg.current), `${id} 已迁段终点应落在当前宗族位置`);
      if (seg.future.length >= 2) assert.ok(close(seg.future[0], seg.current), `${id} 未迁段应从当前宗族位置接续`);
      // 先世祖源一段单绘赭金虚线；本支已历（含本贯）另绘朱砂虚线
      const bodyLen = seg.occurred.length - (seg.ancestor ? 1 : 0);
      if (seg.ancestor) {
        const ma = html.match(/<path [^>]*data-migration-ancient="1"[^>]*>/);
        assert.ok(ma, `${id} 幕${i + 1} 应绘出先世祖源一段`);
        assert.match(ma[0], new RegExp(`stroke="${PALETTE.gold}"`), `${id} 先世段应为赭金`);
      }
      if (bodyLen >= 2) {
        const m = html.match(/<path [^>]*data-migration-occurred-line="1"[^>]*>/);
        assert.ok(m, `${id} 幕${i + 1} 应绘出已迁路线`);
        assert.match(m[0], new RegExp(`stroke="${PALETTE.cinnabar}"`), `${id} 已迁路线应为红色`);
        assert.ok(/stroke-dasharray=/.test(m[0]), `${id} 已迁路线应为虚线`);
      }
      if (seg.future.length >= 2) {
        const m = html.match(/<path [^>]*data-line-kind="future-green-dashed"[^>]*>/);
        assert.ok(m, `${id} 未迁路线应绘出`);
        assert.match(m[0], new RegExp(`stroke="${PALETTE.teal}"`), `${id} 未迁路线应为浅青绿色`);
        assert.ok(/stroke-dasharray=/.test(m[0]), `${id} 未迁路线应为虚线`);
      }
      // 已择迁徙主路：起点至终点全为红色虚线，不再有浅青绿虚线
      const pickedRun = { routeIds: [cfg.route], chosen: null };
      const seg2 = migrationSegments(i, pickedRun, p);
      assert.equal(seg2.future.length, 0);
      const h2 = renderMap(p.initial_state, i, { pack: p, run: pickedRun, assetBase: "../assets/" });
      assert.ok(!/data-line-kind="future-green-dashed"/.test(h2), `${id} 主路已迁后图上不应再有未迁虚线`);
      if (seg2.occurred.length - (seg2.ancestor ? 1 : 0) >= 2) {
        const mo = h2.match(/<path [^>]*data-migration-occurred-line="1"[^>]*>/)[0];
        assert.match(mo, new RegExp(`stroke="${PALETTE.cinnabar}"`));
      }
    }
  }
});

test("T-014u 迁徙主线一条线到底：不折返打结、以声明终点收束，幕注只列已发生路线、今在地与当幕名目", async () => {
  for (const id of ALL_IDS) {
    const p = readPack(id);
    const cfg = migrationConfig(p);
    // 声明主线按 0.2° 邻距去连续重复点（如王氏荻扁紧邻苏州）
    const lineNames = cfg.places
      .filter((pt, i) => {
        if (i === 0) return true;
        const prev = cfg.places[i - 1];
        return Math.abs(pt.lon - prev.lon) >= 0.2 || Math.abs(pt.lat - prev.lat) >= 0.2;
      })
      .map((x) => x.name);
    const lineText = cfg.places.map((x) => x.name).join(" → ");
    for (let i = 0; i < p.acts.length; i++) {
      const run = { routeIds: [cfg.route], chosen: null };
      const seg = migrationSegments(i, run, p);
      const names = seg.occurred.map((x) => x.name);
      assert.equal(seg.future.length, 0, `${id} 幕${i + 1} 主线已发生后不应再有未迁段`);
      // 不折返：同一地点不在链上重复出现（绕行段已折叠）
      assert.equal(new Set(names).size, names.length, `${id} 幕${i + 1} 主线不应折返打结：${names.join("→")}`);
      // 声明主线整体作为链上有序子序列保留，且以声明终点收束
      let at = -1;
      for (const n of lineNames) {
        const hit = names.indexOf(n, at + 1);
        assert.ok(hit > at, `${id} 幕${i + 1} 主线站序缺失或倒置：${n}（${names.join("→")}）`);
        at = hit;
      }
      assert.equal(names[names.length - 1], lineNames[lineNames.length - 1], `${id} 幕${i + 1} 应以声明终点收束`);
      // 幕注（舆图左上提示）：只列已发生的「先世祖源地 → 当前所在地」一段，再书今在地与当幕名目
      const cap = mapCaption(p, run, i);
      assert.ok(cap.startsWith("迁徙线："), `${id} 幕${i + 1} 幕注应以「迁徙线：」起句：${cap}`);
      assert.ok(cap.includes(names.join(" → ")), `${id} 幕${i + 1} 幕注应按序连写已发生路线：${cap}`);
      const nowName = clanNow(baseCoord(p, i), run, p).name;
      assert.ok(cap.includes(`｜ 今在${nowName}`), `${id} 幕${i + 1} 幕注应标明宗族今在地：${cap}`);
      assert.ok(cap.endsWith(`｜ ${p.acts[i].title}`), `${id} 幕${i + 1} 幕注应以当幕名目收束：${cap}`);
    }
  }
});

test("T-014v 幕注口径：迁徙线只写祖源地至今在地的已发生一段，未发生目的地不入幕注", async () => {
  for (const id of ALL_IDS) {
    const p = readPack(id);
    for (let i = 0; i < p.acts.length; i++) {
      const run = { routeIds: [], chosen: null };
      const seg = migrationSegments(i, run, p);
      const nowName = clanNow(baseCoord(p, i), run, p).name;
      const cap = mapCaption(p, run, i);
      const occurredText = seg.occurred.map((x) => x.name).join(" → ");
      // 三段式：迁徙线：<已发生路线> ｜ 今在X ｜ 幕N · 幕名
      assert.equal(cap, `迁徙线：${occurredText} ｜ 今在${nowName} ｜ ${p.acts[i].title}`, `${id} 幕${i + 1} 幕注格式应为「迁徙线：… ｜ 今在X ｜ 幕名」`);
      assert.ok(cap.includes(nowName), `${id} 幕${i + 1} 幕注应含今在地 ${nowName}`);
      assert.ok(cap.includes(p.acts[i].title), `${id} 幕${i + 1} 幕注应含当幕名目`);
      // 未发生的途经站不得出现在幕注里（图上仍以青绿虚线提示）
      for (const f of seg.future.slice(1)) {
        if (f.name === nowName) continue;
        assert.ok(!cap.includes(f.name), `${id} 幕${i + 1} 幕注不应写入未发生之地 ${f.name}：${cap}`);
      }
      // 已发生段必以今在地收束
      assert.equal(seg.occurred[seg.occurred.length - 1].name, nowName, `${id} 幕${i + 1} 已发生段应终于今在地`);
    }
  }
});