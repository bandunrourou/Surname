// M-06 界面层：HUD／舆图／内政／族议／考据／编年、史实钩沉卷轴、存档与试玩记录
import { loadPack } from "./pack.js";
import { FIELD_LABELS, LEAN_LABELS, clueFor, leanLabel, step, validateAlloc } from "./engine.js";
import { evaluateGates, findRoute } from "./gates.js";
import { Run } from "./run.js";
import { renderHistory, renderBibliography, renderCodex, renderEnding, esc } from "./history.js";
import { createBrowserStorage, MAX_LOG_ENTRIES } from "./storage.js";
import {
  renderMap,
  renderCountdown,
  renderFigure,
  loadAtlas,
  actYearLabel,
  mapCaption,
  fitMapScale,
  clampMapView,
  zoomMapViewAt,
  mapPeriodFor,
  MAP_PERIODS,
  cleanMapHref,
  computeMapLabelsFor,
  labelItemsMarkup,
  mapLodFor,
  MAP_LODS,
  MAP_MAX_REL,
  migrationStopParts,
} from "./map.js";
import { GameError } from "./errors.js";
import { cnNum, actCountLabel } from "./numerals.js";

export const PACK_URL = "./data/surnames/chen.json";
/** 按姓取参数包同源相对路径（如 ./data/surnames/wang.json） */
export function packUrlFor(id) {
  return `./data/surnames/${id}.json`;
}
export const ASSET_BASE = "./assets/";

const TABS = [
  { id: "map", label: "舆图", glyph: "舆", title: "舆图 · 写实大地图（随当前年代自动切换时期）" },
  { id: "neidi", label: "内政", glyph: "政", title: "内政 · 四业族力分配" },
  { id: "zuyi", label: "族议", glyph: "议", title: "族议 · 风声与出路" },
  { id: "kaoju", label: "考据", glyph: "考", title: "考据 · 已阅史实与出处" },
  { id: "biannian", label: "编年", glyph: "编", title: "编年" },
];

const RES_KEYS = ["field", "trade", "office", "arms", "pop", "prest", "arch"];
const RES_GLYPH = { field: "田", trade: "商", office: "官", arms: "武", pop: "丁", prest: "望", arch: "谱" };
const ACTION_ORDER = ["t", "b", "o", "w"];

const S = {
  pack: null,
  packs: new Map(), // 八姓参数包（按 id 索引），择姓即切换
  run: null,
  storage: null,
  atlas: null,
  screen: "home", // home | game
  homePage: 0, // 卷首页：0 卷首（首屏）| 1 攻略（特点/四步）| 2 择姓（一百一十四姓列谱 + 随姓幕次年表）
  surnamePick: "chen",
  surnamePage: 0, // 择姓页码：按拼音排序、每页 2 行 × 4 列，滚轮切换
  surnameWheelAcc: 0,
  surnameWheelAt: 0,
  tab: "neidi",
  figView: {},
  overlay: null, // null | {type:"scroll"} | {type:"ending"} | {type:"failed"}
  lastNotes: [],
  lastLabel: "",
  logRecorded: false,
  clearArmed: false,
  clearTimer: null,
  homeArmed: false,
  homeTimer: null,
  mapSig: "",
  mapPeriod: "",
  mapView: { k: 0, x: NaN, y: NaN, fit: 0, pw: 0, ph: 0, rel: 1, bound: false, ro: null },
  els: null,
};

// ——— 可被测试引用的纯函数 ———
/** 岁月说明中隐藏「朝廷忌惮／声望」的数值增减，只保留可公开的岁事 */
export function filterNotes(notes) {
  const list = Array.isArray(notes) ? notes : [];
  return list.filter((l) => !/^(朝廷忌惮|声望)/.test(String(l)));
}

export function sumAlloc(draft) {
  return ACTION_ORDER.reduce((n, k) => n + (Number.isInteger(draft && draft[k]) ? draft[k] : 0), 0);
}

// ——— 卷首首页（R-016）：开篇文案、游戏特点与玩法说明 ——
const HOME_TITLE = "寻姓：九州迁徙录 · 一姓一谱，七期舆图";
// 三页各自独立成屏，浏览器标题随页切换
const HOME_PAGE_TITLES = [HOME_TITLE, "攻略 · 寻姓：九州迁徙录", "择姓 · 寻姓：九州迁徙录"];

export const HOME_POEM = [
  "姓什么？",
  "这三个字，问过千年。",
  "一姓之始，或出于封国，或出于赐姓，或出于避乱改易。",
  "其后子孙散于九州，遍布寰球，",
  "每一支，都是一条路；每一步，都是一次选择。",
  "此刻，尔执一册空谱，行于舆图之上。",
  "择地而居，应时而动，分支演化，",
  "让史官为尔落笔——",
  "寻姓，寻的不是一个答案，是一条来时路。",
];

export const HOME_FEATURES = [
  {
    key: "jingshang",
    glyph: "业",
    tag: "经营",
    title: "四业经营 · 每季五族力",
    desc: "屯田、经商、从政、从军四业并举。每季 5 点族力，田、商、官、武、丁、望、谱七项宗族状态随之涨落。",
  },
  {
    key: "daojishi",
    glyph: "时",
    tag: "时限",
    title: "倒计时归零 · 只择达标之路",
    desc: "每幕 3～4 季倒计时，归零时族议只列出四业已达门槛的出路；若全不达标，史册以「本支除名」收卷。",
  },
  {
    key: "shishi",
    glyph: "史",
    tag: "史实",
    title: "史实为骨 · 幕幕锚定正史",
    desc: "幕幕剧情皆锚定真实史事，年代、人物与原文书证有据；史实边界随卷轴明示，虚构推演不混作史料。",
  },
  {
    key: "chunchu",
    glyph: "典",
    tag: "考据",
    title: "典籍为证 · 逐条注明出处",
    desc: "每幕结算展开史实钩沉卷轴：本支结局、白话史实、原文书证与出处表；正史、编年、奏状、一手文献、宋人方志、谱载·待考分级列明。",
  },
  {
    key: "fengsheng",
    glyph: "风",
    tag: "风声",
    title: "风声只给线索 · 忌惮幕末揭晓",
    desc: "朝廷忌惮随经营暗自变动，推演期间只以「朝廷风声」透露气氛、不给数字；直到收卷，才在卷轴上揭示真实数值。",
  },
  {
    key: "yutu",
    glyph: "图",
    tag: "风物",
    title: "舆图与立绘 · 七期风物",
    desc: "七时期手绘大地图与历史服饰人物立绘随年代登场；主舆图随本支迁徙逐幕点亮，幕中人物可翻面细看。",
  },
];

export const HOME_STEPS = [
  {
    num: "壹",
    title: "分族力",
    desc: "每季 5 点族力，点 ＋／－ 分给屯田、经商、从政、从军，每项至多 3 点；满 5 点后，季末预估即时显现。",
  },
  {
    num: "贰",
    title: "推演一季",
    desc: "点右下朱红「回合推演」大印结算本季；七项状态随四业涨落，右上倒计时牌又少一季。",
  },
  {
    num: "叁",
    title: "归零择路",
    desc: "倒计时归零，族议只列出已达门槛的出路；择其一并定族运倾向。若一条都不达标，本支除名。",
  },
  {
    num: "肆",
    title: "展卷观史",
    desc: "每幕收卷展开史实钩沉——本局结局、真实历史、原文书证、出处表与史实边界；下一幕开卷时另有世易损耗。",
  },
];

// —— 可选姓氏：一百一十四姓谱牒俱已校订，幕次史事与出处齐备，皆可展卷 ——
export const SURNAMES = [
  { id: "chen", surname: "陈", xianwang: "颍川", tanghao: "义门", era: "周—宋 · 宛丘—嘉祐", route: "宛丘受封 → 义门同居 → 奉诏分庄", status: "open", tone: "zhu" },
  { id: "wang", surname: "王", xianwang: "太原 · 琅琊", tanghao: "三槐", era: "周—南宋", route: "太子晋谏，衣冠南渡，三槐南迁", status: "open", tone: "qing" },
  { id: "li", surname: "李", xianwang: "陇西", tanghao: "陇西", era: "周—宋", route: "苦县立言，江王出藩，火德开基上杭", status: "open", tone: "jin" },
  { id: "zhang", surname: "张", xianwang: "清河", tanghao: "清河", era: "战国—宋", route: "连横相秦，百忍同居，化孙开基上杭", status: "open", tone: "mo" },
  { id: "liu", surname: "刘", xianwang: "彭城", tanghao: "彭城", era: "夏—宋", route: "御龙受氏，彭城立国，开七入粤", status: "open", tone: "qing" },
  { id: "huang", surname: "黄", xianwang: "江夏", tanghao: "江夏", era: "周—明", route: "黄国不祀，江夏黄童，闽南渡台", status: "open", tone: "jin" },
  { id: "lin", surname: "林", xianwang: "西河", tanghao: "西河", era: "周—明", route: "长林受姓，晋安开闽，疏陈省俭，江防驰疏", status: "open", tone: "zhu" },
  { id: "zheng", surname: "郑", xianwang: "荥阳", tanghao: "荥阳", era: "周—明", route: "桓公受封，南湖开莆，渡海复台", status: "open", tone: "mo" },
  { id: "zhu", surname: "朱", xianwang: "沛国", tanghao: "紫阳", era: "东汉—明", route: "会稽募兵，江陵拒魏，考亭守学，永乐迁都", status: "open", tone: "jin" },
  { id: "wu2", surname: "吴", xianwang: "延陵 · 渤海", tanghao: "延陵", era: "春秋—明", route: "姑苏去国，成都定蜀，汴州修史，崇仁讲学", status: "open", tone: "qing" },
  { id: "wu31", surname: "武", xianwang: "太原", tanghao: "文水", era: "商—唐", route: "殷都辅治，临淄说齐，文水起兵，洛阳革命", status: "open", tone: "zhu" },
  { id: "wu32", surname: "伍", xianwang: "安定 · 武陵", tanghao: "椒邑", era: "春秋—明", route: "郢都直谏，昭关夜遁，柏举入郢，松滋平叛", status: "open", tone: "mo" },
  { id: "wu1", surname: "邬", xianwang: "太原", tanghao: "颍川", era: "春秋—明", route: "邬田入周，邬邑得氏，望出南昌，汀州卜居", status: "open", tone: "jin" },
  { id: "wu4", surname: "毋", xianwang: "河东", tanghao: "河东", era: "汉—宋", route: "兰陵持法，寿春举义，成都刻书，开封上板", status: "open", tone: "qing" },
  { id: "sa", surname: "撒", xianwang: "西域 · 安定", tanghao: "安定", era: "汉—清", route: "康居通使，长安入贡，云南屯戍，宁夏立坊", status: "open", tone: "jin" },
  { id: "yan", surname: "颜", xianwang: "琅琊", tanghao: "琅琊", era: "春秋—唐", route: "陋巷受学，临淄抗礼，邺下传家，蔡州殉节", status: "open", tone: "zhu" },
  { id: "shao", surname: "邵", xianwang: "博陵 · 洛阳", tanghao: "安乐", era: "周—清", route: "燕蓟受封，寿春循吏，伊洛讲学，无锡守礼", status: "open", tone: "mo" },
  { id: "chai", surname: "柴", xianwang: "平阳", tanghao: "平阳", era: "春秋—明", route: "阙里受学，晋阳从义，汴京开国，洛阳奉祀", status: "open", tone: "qing" },
  { id: "cao", surname: "曹", xianwang: "沛国", tanghao: "谯国", era: "周—明", route: "陶丘受封，沛上从龙，许都定鼎，汴梁平蜀", status: "open", tone: "jin" },
  { id: "zhao", surname: "赵", xianwang: "天水", tanghao: "天水", era: "周—元", route: "赵城受封，晋阳分晋，阏与破秦，陈桥受禅", status: "open", tone: "zhu" },
  { id: "ma", surname: "马", xianwang: "扶风", tanghao: "扶风", era: "战国—明", route: "马服受号，伏波定边，东观注经，汝州御淮", status: "open", tone: "mo" },
  { id: "hou", surname: "侯", xianwang: "上谷", tanghao: "上谷", era: "战国—清", route: "夷门抱关，密县循吏，长安开边，汀州南迁", status: "open", tone: "qing" },
  { id: "niu", surname: "牛", xianwang: "陇西", tanghao: "陇西", era: "春秋—明", route: "长丘御狄，开皇定乐，东都秉政，汝州抗金", status: "open", tone: "jin" },
  { id: "mou", surname: "牟", xianwang: "荥阳", tanghao: "荥阳", era: "春秋—明", route: "牟娄守国，安丘传经，井研入蜀，栖霞耕读", status: "open", tone: "zhu" },
  { id: "mu", surname: "穆", xianwang: "河南", tanghao: "河南", era: "春秋—明", route: "宋公让国，楚元守节，河内持法，郓州倡文", status: "open", tone: "mo" },
  { id: "ximen", surname: "西门", xianwang: "邺郡", tanghao: "邺郡", era: "战国—清", route: "漳水投巫，长安论谶，唐宋分派，河南守祠", status: "open", tone: "qing" },
  { id: "zhuge", surname: "诸葛", xianwang: "琅琊", tanghao: "琅琊", era: "汉—明", route: "琅琊持节，隆中耕读，建康辅政，兰溪聚族", status: "open", tone: "jin" },
  { id: "ouyang", surname: "欧阳", xianwang: "渤海", tanghao: "渤海", era: "汉—明", route: "千乘传书，长安定楷，兰台继业，庐陵倡文", status: "open", tone: "zhu" },
  { id: "feng", surname: "冯", xianwang: "始平", tanghao: "始平", era: "战国—宋", route: "薛邑弹铗，代北持节，西域立功，五朝历相", status: "open", tone: "mo" },
  { id: "wei", surname: "魏", xianwang: "巨鹿", tanghao: "巨鹿", era: "春秋—清", route: "魏城受封，大梁徙都，巨鹿直谏，蒲江讲学", status: "open", tone: "qing" },
  { id: "wei2", surname: "卫", xianwang: "河东", tanghao: "河东", era: "周—明", route: "康叔封卫，楚丘中兴，朔方立功，尚书持衡", status: "open", tone: "jin" },
  { id: "han", surname: "韩", xianwang: "颍川", tanghao: "颍川", era: "春秋—宋", route: "韩原受封，三分晋地，淮阴用兵，昌黎倡文", status: "open", tone: "zhu" },
  { id: "yang", surname: "杨", xianwang: "弘农", tanghao: "弘农", era: "春秋—明", route: "杨侯失国，弘农四知，开皇定鼎，庐陵吟诗", status: "open", tone: "mo" },
  { id: "liu2", surname: "柳", xianwang: "河东", tanghao: "河东", era: "春秋—明", route: "柳下三黜，襄阳将略，永州谪居，长安笔谏", status: "open", tone: "qing" },
  { id: "ai", surname: "艾", xianwang: "天水", tanghao: "天水", era: "夏—清", route: "女艾谍浇，艾陵争盟，豫章立社，陕北垦荒", status: "open", tone: "jin" },
  { id: "xu", surname: "徐", xianwang: "东海", tanghao: "东海", era: "周—明", route: "徐国受封，徐福东渡，农政全书", status: "open", tone: "qing" },
  { id: "sun", surname: "孙", xianwang: "乐安", tanghao: "乐安", era: "周—清", route: "卫卿受氏，江东定基，夏峰讲学", status: "open", tone: "jin" },
  { id: "hu", surname: "胡", xianwang: "安定", tanghao: "安定", era: "周—明", route: "陈胡公封陈，安定望族，浙直督师", status: "open", tone: "mo" },
  { id: "guo", surname: "郭", xianwang: "太原", tanghao: "太原", era: "周—清", route: "虢叔受封，收复两京，出使西洋", status: "open", tone: "zhu" },
  { id: "he", surname: "何", xianwang: "庐江", tanghao: "庐江", era: "秦—明", route: "韩亡何氏，庐江相业，闽书纂成", status: "open", tone: "qing" },
  { id: "luo", surname: "罗", xianwang: "豫章", tanghao: "豫章", era: "周—明", route: "罗国立国，湘中琳琅，念庵舆图", status: "open", tone: "jin" },
  { id: "gao", surname: "高", xianwang: "渤海", tanghao: "渤海", era: "周—明", route: "高傒受氏，高适镇蜀，东林讲学", status: "open", tone: "mo" },
  { id: "liang", surname: "梁", xianwang: "安定", tanghao: "安定", era: "周—明", route: "梁国受封，举案齐眉，后五子诗", status: "open", tone: "zhu" },
  { id: "xie", surname: "谢", xianwang: "陈郡", tanghao: "陈郡", era: "周—明", route: "申伯封谢，乌衣诗名，五杂组", status: "open", tone: "qing" },
  { id: "song", surname: "宋", xianwang: "京兆", tanghao: "京兆", era: "周—明", route: "微子封宋，开元贤相，天工开物", status: "open", tone: "jin" },
  { id: "tang", surname: "唐", xianwang: "晋昌", tanghao: "晋昌", era: "周—明", route: "唐叔虞封唐，瓢中诗，武进古文", status: "open", tone: "mo" },
  { id: "xu2", surname: "许", xianwang: "高阳", tanghao: "高阳", era: "周—明", route: "许国受封，玄言诗名，敬庵讲学", status: "open", tone: "zhu" },
  { id: "deng", surname: "邓", xianwang: "南阳", tanghao: "南阳", era: "周—清", route: "邓国受封，云台元勋，虎门禁烟", status: "open", tone: "qing" },
  { id: "peng", surname: "彭", xianwang: "陇西", tanghao: "陇西", era: "商—清", route: "大彭立国，保境吉州，水师名将", status: "open", tone: "jin" },
  { id: "zeng", surname: "曾", xianwang: "鲁国", tanghao: "鲁国", era: "周—清", route: "曾子受学，南丰文章，湘军初建", status: "open", tone: "mo" },
  { id: "xiao", surname: "萧", xianwang: "兰陵", tanghao: "兰陵", era: "周—清", route: "萧国受封，江左开国，姑孰画派", status: "open", tone: "zhu" },
  { id: "tian", surname: "田", xianwang: "雁门", tanghao: "雁门", era: "周—明", route: "田氏入齐，田横五百士，西湖游览志", status: "open", tone: "qing" },
  { id: "dong", surname: "董", xianwang: "陇西", tanghao: "陇西", era: "周—明", route: "董狐直笔，董卓入京，华亭书画", status: "open", tone: "jin" },
  { id: "pan", surname: "潘", xianwang: "荥阳", tanghao: "荥阳", era: "周—明", route: "潘邑受采，金谷俊游，河工三任", status: "open", tone: "mo" },
  { id: "yuan", surname: "袁", xianwang: "陈郡", tanghao: "陈郡", era: "周—明", route: "辕涛涂受氏，东征赋，了凡四训", status: "open", tone: "zhu" },
  { id: "cai", surname: "蔡", xianwang: "济阳", tanghao: "济阳", era: "周—宋", route: "蔡叔受封，楚灭蔡国，洛阳桥", status: "open", tone: "qing" },
  { id: "yu", surname: "余", xianwang: "新安", tanghao: "新安", era: "周—明", route: "由余归秦，曲江直臣，建阳刻书", status: "open", tone: "jin" },
  { id: "jiang", surname: "蒋", xianwang: "乐安", tanghao: "乐安", era: "周—清", route: "蒋伯受封，蒋琬秉政，藏园九种", status: "open", tone: "mo" },
  { id: "ye", surname: "叶", xianwang: "南阳", tanghao: "南阳", era: "周—明", route: "叶公受封，石林燕语，内阁首辅", status: "open", tone: "zhu" },
  { id: "yu2", surname: "于", xianwang: "河南", tanghao: "河南", era: "周—清", route: "邘叔受封，贞观宰相，四库总纂", status: "open", tone: "qing" },
  { id: "du", surname: "杜", xianwang: "京兆", tanghao: "京兆", era: "周—唐", route: "杜伯受氏，草堂诗史，樊川文集", status: "open", tone: "jin" },
  { id: "su", surname: "苏", xianwang: "武功", tanghao: "武功", era: "周—宋", route: "苏忿生受封，苏武持节，东坡终老", status: "open", tone: "mo" },
  { id: "cheng", surname: "程", xianwang: "广平", tanghao: "广平", era: "周—明", route: "程伯休父，二程理学，墨苑刊行", status: "open", tone: "zhu" },
  { id: "ding", surname: "丁", xianwang: "济阳", tanghao: "济阳", era: "周—清", route: "丁公受氏，武经总要，浙派篆刻", status: "open", tone: "qing" },
  { id: "lv", surname: "吕", xianwang: "河东", tanghao: "河东", era: "周—宋", route: "吕侯受封，徐州争衡，鹅湖之会", status: "open", tone: "jin" },
  { id: "lu", surname: "卢", xianwang: "范阳", tanghao: "范阳", era: "周—明", route: "卢邑受氏，初唐四杰，巨鹿殉国", status: "open", tone: "mo" },
  { id: "ren", surname: "任", xianwang: "乐安", tanghao: "乐安", era: "上古—元", route: "任国受封，文章缘起，浙西治水", status: "open", tone: "zhu" },
  { id: "yao", surname: "姚", xianwang: "吴兴", tanghao: "吴兴", era: "上古—清", route: "姚墟受姓，梁陈二书，桐城义法", status: "open", tone: "qing" },
  { id: "shen", surname: "沈", xianwang: "吴兴", tanghao: "吴兴", era: "周—宋", route: "聃季封沈，宋书始修，梦溪笔谈", status: "open", tone: "jin" },
  { id: "zhong", surname: "钟", xianwang: "颍川", tanghao: "颍川", era: "周—明", route: "钟离受氏，楷书之祖，竟陵诗派", status: "open", tone: "mo" },
  { id: "jiang2", surname: "姜", xianwang: "天水", tanghao: "天水", era: "上古—清", route: "姜水受姓，继志北伐，明史分纂", status: "open", tone: "zhu" },
  { id: "cui", surname: "崔", xianwang: "博陵", tanghao: "博陵", era: "周—清", route: "崔邑受氏，四民月令，考信录", status: "open", tone: "qing" },
  { id: "tan", surname: "谭", xianwang: "齐郡", tanghao: "齐郡", era: "周—明", route: "谭国受封，化书，竟陵诗派", status: "open", tone: "jin" },
  { id: "fan", surname: "范", xianwang: "高平", tanghao: "高平", era: "周—明", route: "范邑受氏，岳阳楼记，天一阁", status: "open", tone: "mo" },
  { id: "lu2", surname: "陆", xianwang: "吴郡", tanghao: "吴郡", era: "周—宋", route: "陆乡受氏，夷陵破蜀，剑南诗稿", status: "open", tone: "zhu" },
  { id: "wang2", surname: "汪", xianwang: "平阳", tanghao: "平阳", era: "周—明", route: "汪邑受氏，六州保境，太函文名", status: "open", tone: "qing" },
  { id: "liao", surname: "廖", xianwang: "汝南", tanghao: "汝南", era: "周—明", route: "伯廖受氏，世彩堂，吏部持衡", status: "open", tone: "jin" },
  { id: "shi", surname: "石", xianwang: "武威", tanghao: "武威", era: "周—清", route: "石碏谏卫，后赵立国，苦瓜和尚", status: "open", tone: "mo" },
  { id: "jin", surname: "金", xianwang: "彭城", tanghao: "彭城", era: "上古—清", route: "金天受氏，仁山理学，扬州八怪", status: "open", tone: "zhu" },
  { id: "wei3", surname: "韦", xianwang: "京兆", tanghao: "京兆", era: "上古—宋", route: "豕韦受封，韦苏州诗，钱塘韦氏", status: "open", tone: "qing" },
  { id: "jia", surname: "贾", xianwang: "武陵", tanghao: "武陵", era: "周—唐", route: "贾伯受封，晋室佐命，推敲之辨", status: "open", tone: "jin" },
  { id: "xia", surname: "夏", xianwang: "会稽", tanghao: "会稽", era: "上古—明", route: "夏后受姓，夏半边，南冠草", status: "open", tone: "mo" },
  { id: "fu", surname: "付", xianwang: "清河", tanghao: "清河", era: "商—清", route: "傅岩版筑，高识之传，霜红龛", status: "open", tone: "zhu" },
  { id: "fang", surname: "方", xianwang: "河南", tanghao: "河南", era: "周—清", route: "方叔南征，十族之祸，桐城义法", status: "open", tone: "qing" },
  { id: "bai", surname: "白", xianwang: "太原", tanghao: "太原", era: "周—明", route: "白乙丙将兵，浔阳司马，引汶济运", status: "open", tone: "jin" },
  { id: "zou", surname: "邹", xianwang: "范阳", tanghao: "范阳", era: "周—明", route: "邹邑受氏，狱中上书，东林耆旧", status: "open", tone: "mo" },
  { id: "xiong", surname: "熊", xianwang: "江陵", tanghao: "江陵", era: "周—明", route: "鬻熊事周，楚亡于秦，经略辽东", status: "open", tone: "zhu" },
  { id: "meng", surname: "孟", xianwang: "平昌", tanghao: "平昌", era: "周—宋", route: "孟孙受氏，南中归服，东京梦华", status: "open", tone: "qing" },
  { id: "qin", surname: "秦", xianwang: "天水", tanghao: "天水", era: "周—明", route: "非子封秦，淮海词名，白杆之兵", status: "open", tone: "jin" },
  { id: "qiu", surname: "邱", xianwang: "河南", tanghao: "河南", era: "周—明", route: "营丘受封，雪山论道，衍义之补", status: "open", tone: "mo" },
  { id: "jiang3", surname: "江", xianwang: "济阳", tanghao: "济阳", era: "周—清", route: "江国受封，江郎才尽，礼书纲目", status: "open", tone: "zhu" },
  { id: "yin", surname: "尹", xianwang: "天水", tanghao: "天水", era: "周—清", route: "尹佚作诰，良二千石，四督两江", status: "open", tone: "qing" },
  { id: "xue", surname: "薛", xianwang: "河东", tanghao: "河东", era: "上古—宋", route: "奚仲封薛，三箭定天山，五代之史", status: "open", tone: "jin" },
  { id: "yan2", surname: "闫", xianwang: "天水", tanghao: "天水", era: "周—清", route: "阎邑受封，步辇之图，古文疏证", status: "open", tone: "mo" },
  { id: "duan", surname: "段", xianwang: "京兆", tanghao: "京兆", era: "周—清", route: "共叔奔共，酉阳杂俎，说文解字注", status: "open", tone: "zhu" },
  { id: "lei", surname: "雷", xianwang: "冯翊", tanghao: "冯翊", era: "上古—清", route: "雷公受氏，睢阳死守，样式雷家", status: "open", tone: "qing" },
  { id: "long", surname: "龙", xianwang: "天水", tanghao: "天水", era: "上古—清", route: "纳言受氏，衡阳耕读，杉湖吟社", status: "open", tone: "jin" },
  { id: "li2", surname: "黎", xianwang: "京兆", tanghao: "京兆", era: "商—清", route: "西伯戡黎，朱子语类，出使日本", status: "open", tone: "mo" },
  { id: "shi2", surname: "史", xianwang: "京兆", tanghao: "京兆", era: "周—明", route: "史佚作诰，范阳兵起，扬州殉城", status: "open", tone: "zhu" },
  { id: "tao", surname: "陶", xianwang: "济阳", tanghao: "济阳", era: "上古—元", route: "陶唐受氏，彭泽归去，辍耕之录", status: "open", tone: "qing" },
  { id: "he2", surname: "贺", xianwang: "会稽", tanghao: "会稽", era: "周—明", route: "庆封奔吴，镜湖归老，武昌殉城", status: "open", tone: "jin" },
  { id: "mao", surname: "毛", xianwang: "西河", tanghao: "西河", era: "周—清", route: "毛伯受封，东堂词名，西河经学", status: "open", tone: "mo" },
  { id: "hao", surname: "郝", xianwang: "太原", tanghao: "太原", era: "商—清", route: "郝乡受封，使宋被留，尔雅义疏", status: "open", tone: "zhu" },
  { id: "gu", surname: "顾", xianwang: "吴郡", tanghao: "吴郡", era: "周—清", route: "顾邑受氏，传神写照，日知录", status: "open", tone: "qing" },
  { id: "gong", surname: "龚", xianwang: "武陵", tanghao: "武陵", era: "上古—清", route: "共工受氏，中山出游，己亥杂诗", status: "open", tone: "jin" },
  { id: "wan", surname: "万", xianwang: "扶风", tanghao: "扶风", era: "周—清", route: "芮伯受氏，开皇乐议，明史定稿", status: "open", tone: "mo" },
  { id: "qin2", surname: "覃", xianwang: "会稽", tanghao: "会稽", era: "周—清", route: "谭去言为覃，柳州屯垦，梧州义学", status: "open", tone: "zhu" },
  { id: "yan3", surname: "严", xianwang: "天水", tanghao: "天水", era: "周—清", route: "庄氏世卿，镇蜀安边，全上古三代文", status: "open", tone: "qing" },
  { id: "qian", surname: "钱", xianwang: "彭城", tanghao: "彭城", era: "周—清", route: "钱府受氏，西昆酬唱，绛云楼藏", status: "open", tone: "jin" },
  { id: "dai", surname: "戴", xianwang: "谯郡", tanghao: "谯郡", era: "周—清", route: "戴公受氏，剡溪琴画，四库纂修", status: "open", tone: "mo" },
  { id: "mo", surname: "莫", xianwang: "巨鹿", tanghao: "巨鹿", era: "周—清", route: "莫敖受氏，桂林风土，郘亭书目", status: "open", tone: "zhu" },
  { id: "kong", surname: "孔", xianwang: "鲁国", tanghao: "鲁国", era: "周—清", route: "孔父受氏，太牢祀孔，桃花扇", status: "open", tone: "qing" },
  { id: "xiang", surname: "向", xianwang: "河南", tanghao: "河南", era: "周—明", route: "向邑受氏，咸平宰相，辰沅大族", status: "open", tone: "jin" },
  { id: "chang", surname: "常", xianwang: "平原", tanghao: "平原", era: "周—明", route: "常邑受氏，曲径通幽，平原经术", status: "open", tone: "mo" },
];

export function findSurname(id) {
  return SURNAMES.find((s) => s.id === id) || SURNAMES.find((s) => s.id === "chen") || SURNAMES[0];
}

// —— 择姓列谱：按拼音排序，每页 2 行 × 4 列 ——
/** 取参数包 id 的拼音主体（去同音后缀编号，ü 归 u 便于字母序比较） */
export function surnamePinyin(id) {
  return String(id || "").replace(/\d+$/, "").replace(/v/g, "u");
}
const PINYIN_COLLATOR = typeof Intl !== "undefined" && Intl.Collator ? new Intl.Collator("zh-CN") : null;
/** 一百一十四姓按拼音排序；同音再依汉字字典序（声调／笔画） */
export const SURNAMES_BY_PINYIN = [...SURNAMES].sort((a, b) => {
  const pa = surnamePinyin(a.id);
  const pb = surnamePinyin(b.id);
  if (pa !== pb) return pa < pb ? -1 : 1;
  if (PINYIN_COLLATOR) {
    const c = PINYIN_COLLATOR.compare(a.surname, b.surname);
    if (c) return c;
  }
  return a.surname < b.surname ? -1 : a.surname > b.surname ? 1 : 0;
});
export const SURNAME_ROWS = 2;
export const SURNAME_COLS = 4;
export const SURNAME_PAGE_SIZE = SURNAME_ROWS * SURNAME_COLS;
export const SURNAME_PAGE_COUNT = Math.ceil(SURNAMES_BY_PINYIN.length / SURNAME_PAGE_SIZE);

export function clampSurnamePage(page) {
  const n = Number(page);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(SURNAME_PAGE_COUNT - 1, Math.trunc(n)));
}
export function surnameStepPage(page, delta) {
  const d = Number(delta);
  return clampSurnamePage(page + (d > 0 ? 1 : d < 0 ? -1 : 0));
}
export function surnamePageFor(id) {
  const i = SURNAMES_BY_PINYIN.findIndex((s) => s.id === id);
  return i < 0 ? 0 : Math.floor(i / SURNAME_PAGE_SIZE);
}
export function surnamePageItems(page) {
  const p = clampSurnamePage(page);
  return SURNAMES_BY_PINYIN.slice(p * SURNAME_PAGE_SIZE, (p + 1) * SURNAME_PAGE_SIZE);
}

const SURNAME_KEY = "xunxing.surname.v1";
function readSurnamePick() {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(SURNAME_KEY);
    if (raw && SURNAMES.some((s) => s.id === raw)) return raw;
  } catch (e) {
    /* 忽略读写被禁 */
  }
  return "chen";
}
function writeSurnamePick(id) {
  try {
    if (globalThis.localStorage) globalThis.localStorage.setItem(SURNAME_KEY, id);
  } catch (e) {
    /* 忽略读写被禁 */
  }
}

function pagerHtml(page) {
  const btn = (p, label) =>
    `<button type="button" class="home-pager-btn" role="tab" aria-selected="${page === p}" data-home-page-go="${p}">${label}</button>`;
  return `<nav class="home-pager" aria-label="卷首页签">
    <span class="home-pager-brand"><i aria-hidden="true">寻</i>卷首 · 三页</span>
    <div class="home-pager-tabs" role="tablist" aria-label="卷首三页">${btn(0, "卷首")}${btn(1, "攻略")}${btn(2, "择姓")}</div>
  </nav>`;
}

function surnameCardHtml(s, picked) {
  const sel = s.id === picked;
  const stateText = s.status === "open" ? "现可展卷" : "编纂中";
  return `<button type="button" class="surname-card${sel ? " is-picked" : ""}${s.status === "open" ? " is-open" : " is-soon"}" data-surname-pick="${esc(s.id)}" data-surname-status="${s.status}" data-tone="${s.tone}" aria-pressed="${sel}" aria-label="${esc(s.surname)}姓，${esc(s.xianwang)} ${esc(s.tanghao)}，${stateText}${sel ? "，已择" : ""}">
      <span class="surname-seal" aria-hidden="true">${esc(s.surname)}</span>
      <span class="surname-body">
        <span class="surname-line"><b class="surname-name">${esc(s.surname)}姓</b><em class="surname-xw">${esc(s.xianwang)}</em><span class="surname-state">${stateText}</span></span>
        <span class="surname-tang">${esc(s.tanghao)}堂 · ${esc(s.era)}</span>
        <span class="surname-route">${esc(s.route)}</span>
      </span>
    </button>`;
}

function homeCtasHtml(info, extraClass = "") {
  if (!info.hasSave) {
    const pick = findSurname(info.surnamePick);
    const pending = pick.status !== "open";
    const label = pending ? "先以陈姓展卷" : "展卷入谱";
    const note = pending ? `${esc(pick.surname)}姓谱牒待启 · 可先以陈姓展卷` : "自幕一启程";
    return `<div class="home-ctas ${extraClass}"><button type="button" class="btn btn-primary home-cta" data-home-action="enter">${label}</button><span class="home-cta-note">${note}</span></div>`;
  }
  return `<div class="home-ctas ${extraClass}">
    <button type="button" class="btn btn-primary home-cta" data-home-action="continue">${esc(info.continueLabel || "续上次前缘")}</button>
    <button type="button" class="btn btn-ghost home-cta-ghost" data-home-action="restart">${info.armed ? "再点一次 · 舍此旧册" : "另起一册"}</button>
  </div>`;
}

/** 迁徙脉络统一成「甲 → 乙 → 丙」的箭头串（兼容顿号逗号与既有箭头写法） */
export function routeChain(route) {
  return String(route || "")
    .split(/\s*(?:，|,|→)\s*/)
    .filter(Boolean)
    .join(" → ");
}

/**
 * 择姓页·幕次年表（随所选姓氏更新）
 * - 已开放姓氏：渲染参数包中真实的幕题、系年与季数，幕数取自档案 acts.length，不写死
 * - 编纂中姓氏：只以虚框「待启」占位，配该姓年代与迁徙脉络，明示谱牒在编，不伪造幕数
 */
function homeTimelineHtml(pack, pick) {
  const meta = (pack && pack.meta) || {};
  const acts = (pack && pack.acts) || [];
  const chain = routeChain(pick.route);
  const open = pick.status === "open" && acts.length > 0 && (!meta.id || meta.id === pick.id);

  if (open) {
    const range = Array.isArray(meta.anchorRange) ? meta.anchorRange : [];
    const yl = (y) => (Number(y) < 0 ? `前${-y}` : String(y));
const years = range.length === 2 ? `${yl(range[0])}—${yl(range[1])}` : "千年";
    const timeline = acts
      .map((a, i) => {
        const isFirst = i === 0;
        return `<div class="tl-item${isFirst ? " is-first" : ""}" data-home-act="${i}">
        <span class="tl-dot" aria-hidden="true"></span>
        <b class="tl-name">${esc(a.title)}</b>
        <span class="tl-year">${esc(actYearLabel(pack, i))}</span>
        <span class="tl-cd">${esc(a.cd)} 季</span>
      </div>`;
      })
      .join("");
    return `<section class="home-block home-acts-block" data-home-acts data-act-surname="${esc(pick.id)}" data-act-state="open" aria-label="${esc(pick.surname)}姓${acts.length}幕年表">
      <div class="home-block-head"><h2>${esc(meta.surname || pick.surname)}姓 · ${esc(meta.title || `${pick.tanghao}${actCountLabel(acts.length) || "谱牒"}`)}</h2><span>${esc(meta.era || pick.era)} ${esc(years)} · 锚点固定，存亡由你</span></div>
      <div class="home-timeline">${timeline}</div>
      <p class="home-acts-note" data-act-note="open"><b>谱系脉络</b><span class="han-route">${esc(chain)}</span><span class="han-sep" aria-hidden="true">◆</span><span>${esc(pick.surname)}姓${acts.length}幕皆锚定真实史事，年代与人物有据；每幕收卷附出处表。</span></p>
    </section>`;
  }

  // 编纂中的姓氏：幕数未定，只给一格「幕次待启」，不按旧版五幕占位
  const pending = `<div class="tl-item is-pending" data-home-act="0" data-act-pending="1">
        <span class="tl-dot" aria-hidden="true"></span>
        <b class="tl-name">幕次待启</b>
        <span class="tl-year">待启</span>
      </div>`;
  return `<section class="home-block home-acts-block" data-home-acts data-act-surname="${esc(pick.id)}" data-act-state="soon" aria-label="${esc(pick.surname)}姓幕次待启">
      <div class="home-block-head"><h2>${esc(pick.surname)}姓 · ${esc(pick.tanghao)}谱牒</h2><span>${esc(pick.xianwang)} · ${esc(pick.era)} · 谱牒编纂中，幕次待启</span></div>
      <div class="home-timeline is-pending" data-act-pending="1">${pending}</div>
      <p class="home-acts-note is-pending" data-act-note="soon"><b>谱系脉络</b><span class="han-route">${esc(chain)}</span><span class="han-sep" aria-hidden="true">◆</span><span>${esc(pick.surname)}姓谱牒编纂中：幕次史事、系年、人物与出处待考订后开放。</span></p>
    </section>`;
}

/**
 * 卷首三页内容（纯字符串，供首屏与测试复用）；三页独立成屏，仅由右上角页签「卷首／攻略／择姓」导航
 * info.page: 0 = 卷首（标题、开篇九句、入谱）；1 = 攻略（游戏特点、四步玩法）；2 = 择姓（一百一十四姓列谱 + 随所选姓氏更新的幕次年表）
 */
export function homeInnerHtml(pack, info = {}) {
  const meta = (pack && pack.meta) || {};
  const acts = (pack && pack.acts) || [];
  const page = info.page === 2 ? 2 : info.page === 1 ? 1 : 0;
  const pick = findSurname(info.surnamePick);

  const poem = HOME_POEM.map((line, i) => {
    if (i === 0) return `<p class="poem-lead">${esc(line)}</p>`;
    if (i === HOME_POEM.length - 1) return `<p class="poem-coda">${esc(line)}</p>`;
    return `<p>${esc(line)}</p>`;
  }).join("");

  const stats = RES_KEYS.map(
    (k) => `<span class="home-stat" data-stat="${k}"><i aria-hidden="true">${RES_GLYPH[k]}</i>${esc(FIELD_LABELS[k])}</span>`
  ).join("");

  const saveChip = info.hasSave
    ? `<p class="home-save-chip" data-home-save="1"><span class="home-save-dot" aria-hidden="true"></span>${esc(info.actLine || "旧册在案")}</p>`
    : "";

  const metaLine = `一局${acts.length ? `${cnNum(acts.length)}幕` : ""} · 约十分钟 · 进度只存于此机${info.logs ? ` · 试玩记录 ${info.logs} 局` : ""}`;

  if (page === 0) {
    return `
  <div class="home-scroll home-page" data-home-page="0" data-home-page-active="1">
    ${pagerHtml(0)}
    <header class="home-hero">
      <div class="home-hero-grid">
        <div class="home-brand">
          <p class="home-kicker">${esc(meta.surname || "陈")}姓 · ${esc(meta.title || actCountLabel(acts.length) || "一姓一谱")} · 古风策略经营</p>
          <h1 class="home-title">
            <span class="home-title-main">寻姓</span>
            <span class="home-title-sub">九州迁徙录</span>
            <span class="home-stamp" aria-hidden="true"><span>一</span><span>姓</span><span>一</span><span>谱</span></span>
          </h1>
          <p class="home-tagline">一姓一谱，幕幕择路；执空册行于舆图，让史官为你落笔。</p>
          ${saveChip}
          <div class="home-stats" data-home-stats aria-label="七项宗族状态">${stats}</div>
          ${homeCtasHtml(info, "home-ctas-hero")}
          <p class="home-meta">${esc(metaLine)}</p>
        </div>
        <aside class="home-poem" data-home-poem aria-label="卷首语">
          <span class="poem-seal" aria-hidden="true">卷首</span>
          ${poem}
        </aside>
      </div>
      <div class="home-panorama" aria-hidden="true">
        <svg class="home-art" viewBox="0 0 1120 140" preserveAspectRatio="none" focusable="false">
          <circle class="ha-sun" cx="884" cy="42" r="24"/>
          <path class="ha-bird" d="M742 34 q 9 -8 18 0 q 9 -8 18 0"/>
          <path class="ha-bird" d="M788 22 q 7 -6 14 0 q 7 -6 14 0"/>
          <path class="ha-bird" d="M696 50 q 6 -5 12 0 q 6 -5 12 0"/>
          <path class="ha-far" d="M0 112 C 90 84 150 52 230 76 C 300 96 350 60 430 68 C 510 76 560 104 640 90 C 720 76 790 46 880 64 C 960 80 1040 92 1120 74 L1120 140 L0 140 Z"/>
          <path class="ha-mid" d="M0 124 C 100 104 180 92 280 108 C 380 124 450 92 560 102 C 660 111 740 124 840 112 C 940 100 1030 110 1120 104 L1120 140 L0 140 Z"/>
          <path class="ha-near" d="M0 136 C 120 126 250 132 400 136 C 560 140 720 128 900 134 C 1010 137 1080 138 1120 136 L1120 140 L0 140 Z"/>
          <path class="ha-river" d="M40 138 C 230 118 300 134 460 124 C 620 114 680 128 860 118 C 950 113 1010 120 1100 112"/>
          <path class="ha-route" d="M298 128 C 372 112 430 96 520 92 C 590 89 630 82 688 72"/>
          <circle class="ha-route-dot" cx="298" cy="128" r="3.4"/>
          <circle class="ha-route-dot" cx="688" cy="72" r="3.4"/>
        </svg>
      </div>
    </header>
    <section class="home-teaser" data-home-teaser aria-label="玩法导览">
      <div class="home-teaser-chips">
        <span class="teaser-chip"><b>四业经营</b>每季 5 点族力</span>
        <span class="teaser-chip"><b>计时择路</b>归零只列达标出路</span>
        <span class="teaser-chip"><b>史实为骨</b>卷轴逐条注明出处</span>
        <span class="teaser-chip"><b>七期舆图</b>写实山河 · 可缩可拖</span>
      </div>
    </section>
    <p class="home-page-footnote">共一百一十四姓谱牒俱备：自艾至邹，按拼音列谱，凡一百一十四卷，卷卷有正史书证与幕次史事｜可于右上「择姓」页择姓展卷</p>
  </div>`;
  }

  // 史实卡按当前所选姓氏档案的幕数落字（十九幕即「十九幕」，不写死五幕）
  const countLabel = actCountLabel(acts.length);
  const features = HOME_FEATURES.map((raw) => {
    const f =
      raw.key === "shishi" && countLabel
        ? { ...raw, title: `史实为骨 · ${countLabel}锚定正史` }
        : raw;
    return `<article class="feature-card" data-feature="${esc(f.key)}">
      <span class="feature-glyph" aria-hidden="true">${esc(f.glyph)}</span>
      <div class="feature-body"><h3>${esc(f.title)}<span class="feature-tag">${esc(f.tag)}</span></h3><p>${esc(f.desc)}</p></div>
    </article>`;
  }).join("");

  const steps = HOME_STEPS.map(
    (s) => `<li class="howto-step" data-step-item="1"><span class="howto-num" aria-hidden="true">${esc(s.num)}</span><div><h3>${esc(s.title)}</h3><p>${esc(s.desc)}</p></div></li>`
  ).join("");

  const surnamePage = clampSurnamePage(info.surnamePage);
  const surnameCards = surnamePageItems(surnamePage)
    .map((s) => surnameCardHtml(s, pick.id))
    .join("");
  const pickLine =
    pick.status === "open"
      ? `已择 <b>${esc(pick.surname)}姓</b> · ${esc(pick.xianwang)}${esc(pick.tanghao)}：幕次史实与典籍出处齐备，可即展卷。`
      : `已择 <b>${esc(pick.surname)}姓</b> · ${esc(pick.xianwang)}${esc(pick.tanghao)}：谱牒尚在编纂；可另择已开放之姓展卷，此择已记于此机。`;

  // 第二页：攻略（游戏特点 + 四步玩法；幕次年表归择姓页）
  if (page === 1) {
    return `
  <div class="home-scroll home-page is-page-2" data-home-page="1" data-home-page-active="1">
    ${pagerHtml(1)}
    <section class="home-block" data-home-features aria-label="游戏特点">
      <div class="home-block-head"><h2>游戏特点</h2><span>经营 · 时限 · 史实 · 出处 · 风声 · 舆图</span></div>
      <div class="home-features-grid">${features}</div>
    </section>

    <section class="home-block" data-home-steps aria-label="攻略">
      <div class="home-block-head"><h2>攻略</h2><span>分族力 · 推一季 · 择一路 · 观一史</span></div>
      <ol class="howto-steps">${steps}</ol>
    </section>

    <footer class="home-foot">
      <div class="home-foot-seal" aria-hidden="true">寻</div>
      <div class="home-foot-text">
        <p class="home-foot-title">攻略 · 四步执谱</p>
        <p class="home-foot-note">分族力、推一季、择一路、观一史；史实为骨，经营为用，每幕卷轴明示史实边界，虚构推演不混作史料。</p>
      </div>
      ${homeCtasHtml(info, "home-ctas-foot")}
    </footer>
  </div>`;
  }

  // 第三页：择姓（一百一十四姓列谱 + 随所选姓氏更新的幕次年表）
  const pickFootTitle =
    pick.status === "open"
      ? `择姓 · ${pick.surname}姓${meta.title || `${pick.tanghao}${actCountLabel(acts.length) || "谱牒"}`}`
      : `择姓 · ${pick.surname}姓${pick.tanghao}谱牒`;
  const pickFootNote =
    pick.status === "open"
      ? "已择此姓：幕次史实、系年与出处齐备，展卷入谱即可自幕一启程。"
      : `${pick.surname}姓谱牒编纂中：此择已记于此机，可另择已开放之姓展卷。`;
  return `
  <div class="home-scroll home-page is-page-3" data-home-page="2" data-home-page-active="1">
    ${pagerHtml(2)}
    <section class="home-block home-surname-block" data-home-surnames aria-label="选择姓氏">
      <div class="home-block-head"><h2>择姓 · 谁家谱牒</h2><span>一百一十四姓按拼音列谱 · 每页八姓，滚轮切换</span></div>
      <div class="surname-grid" role="group" aria-label="可选姓氏" data-surname-page="${surnamePage}" data-surname-page-count="${SURNAME_PAGE_COUNT}">${surnameCards}</div>
      <div class="surname-pager" data-surname-pager>
        <button type="button" class="surname-pager-btn" data-surname-page-go="prev" aria-label="上一页姓氏"${surnamePage === 0 ? " disabled" : ""}>‹ 上一页</button>
        <span class="surname-pager-info" data-surname-pager-info aria-live="polite">第 ${surnamePage + 1} / ${SURNAME_PAGE_COUNT} 页 · 鼠标滚轮切换</span>
        <button type="button" class="surname-pager-btn" data-surname-page-go="next" aria-label="下一页姓氏"${surnamePage === SURNAME_PAGE_COUNT - 1 ? " disabled" : ""}>下一页 ›</button>
      </div>
      <div class="surname-pick-bar" data-surname-pick-bar data-surname-current="${esc(pick.id)}">
        <span class="surname-pick-seal" data-tone="${pick.tone}" aria-hidden="true">${esc(pick.surname)}</span>
        <p class="surname-pick-text" data-surname-pick-text aria-live="polite">${pickLine}</p>
      </div>
    </section>

    ${homeTimelineHtml(pack, pick)}

    <footer class="home-foot">
      <div class="home-foot-seal" aria-hidden="true">寻</div>
      <div class="home-foot-text">
        <p class="home-foot-title" data-surname-foot-title>${esc(pickFootTitle)}</p>
        <p class="home-foot-note" data-surname-foot-note>${esc(pickFootNote)}</p>
      </div>
      ${homeCtasHtml(info, "home-ctas-foot")}
    </footer>
  </div>`;
}

function homeInfo() {
  const { run, storage } = S;
  const packId = S.surnamePick;
  let saved = null;
  try {
    saved = storage ? storage.loadProgress(packId) : null;
  } catch (e) {
    saved = null;
  }
  const hasSave = Boolean(saved && saved.data && !saved.error);
  let logs = 0;
  try {
    logs = storage ? storage.loadPlayLog().length : 0;
  } catch (e) {
    logs = 0;
  }
  let actLine = "";
  let continueLabel = "续上次前缘";
  if (hasSave && run && run.pack && run.pack.meta.id === packId) {
    const cn = cnNum(run.actIdx + 1);
    const doneLabel = actCountLabel((run.pack.acts || []).length) || "全幕";
    if (run.finished) {
      actLine = run.outcome === "success" ? `旧册已终 · ${doneLabel}通关 · 可回看终局` : `旧册止于幕${cn} · 本支除名`;
      continueLabel = run.outcome === "success" ? "回看终局" : "回看除名卷轴";
    } else {
      actLine = `旧册在案 · ${run.act.title} · 第 ${Math.min(run.seasonIndex + 1, run.act.cd)} / ${run.act.cd} 季`;
      continueLabel = `续谱 · 回幕${cn}`;
    }
  }
  return {
    hasSave,
    actLine,
    continueLabel,
    armed: S.homeArmed,
    logs,
    page: S.homePage,
    surnamePick: S.surnamePick,
    surnamePage: S.surnamePage,
  };
}

function renderHome() {
  const { els } = S;
  const pack = S.packs.get(S.surnamePick) || S.pack;
  if (!els || !els.home || !pack) return;
  const info = homeInfo();
  els.home.innerHTML = homeInnerHtml(pack, info);
  els.home.dataset.home = "1";
  els.home.dataset.save = info.hasSave ? "1" : "0";
  els.home.dataset.armed = info.armed ? "1" : "0";
  els.home.dataset.page = String(info.page);
  els.home.dataset.surname = info.surnamePick;
  els.home.dataset.surnamePage = String(info.surnamePage);
  if (S.screen === "home") document.title = HOME_PAGE_TITLES[info.page] || HOME_TITLE;
}

function turnSurnamePage(delta) {
  if (S.screen !== "home" || S.homePage !== 2) return;
  const next = surnameStepPage(S.surnamePage, delta);
  if (next === S.surnamePage) return;
  S.surnamePage = next;
  renderHome();
}

function onSurnameWheel(ev) {
  if (S.screen !== "home" || S.homePage !== 2) return;
  const block = ev.target && ev.target.closest ? ev.target.closest("[data-home-surnames]") : null;
  if (!block) return;
  const dy = Number(ev.deltaY) || 0;
  if (!dy) return;
  ev.preventDefault();
  S.surnameWheelAcc += dy;
  if (Math.abs(S.surnameWheelAcc) < 24) return;
  const dir = S.surnameWheelAcc > 0 ? 1 : -1;
  S.surnameWheelAcc = 0;
  const now = Date.now();
  if (now - S.surnameWheelAt < 180) return;
  S.surnameWheelAt = now;
  turnSurnamePage(dir);
}

function onHomePage(page) {
  const next = page === 2 ? 2 : page === 1 ? 1 : 0;
  if (S.homePage === next) return;
  S.homePage = next;
  if (next === 2) {
    S.surnamePage = surnamePageFor(S.surnamePick);
    S.surnameWheelAcc = 0;
  }
  renderHome();
  if (S.els.home) S.els.home.scrollTop = 0;
  const tab = S.els.home && S.els.home.querySelector(`.home-pager-btn[data-home-page-go="${next}"]`);
  if (tab) {
    try {
      tab.focus({ preventScroll: true });
    } catch (e) {
      /* noop */
    }
  }
}

/** 切换当前参数包并恢复该姓存档（若有）。齐备 S.pack 与 S.run 的不变量。 */
function switchActivePack(id) {
  const pack = S.packs.get(id);
  if (!pack) return null;
  if (!S.pack || S.pack.meta.id !== id || !S.run || S.run.pack.meta.id !== id) {
    S.pack = pack;
    S.run = new Run(pack);
    S.atlas = null;
    S.atlasPeriod = "";
    S.logRecorded = false;
    S.lastNotes = [];
    S.lastLabel = "";
    S.overlay = null;
    S.mapSig = "";
    S.mapPeriod = "";
    S.tab = "neidi";
    if (S.storage) {
      try {
        const res = S.storage.loadProgress(id);
        if (res.data) {
          S.run.restore(res.data);
          S.logRecorded = S.run.finished;
          if (S.run.phase === "scroll") S.overlay = { type: "scroll" };
          else if (S.run.phase === "choosing") S.tab = "zuyi";
          else if (S.run.phase === "ended") {
            if (S.run.outcome === "success") S.overlay = { type: "ending" };
            else {
              S.tab = "biannian";
              S.overlay = { type: "failed" };
            }
          }
        }
      } catch (e) {
        S.storage.clearProgress(id);
        toast(`${e instanceof GameError ? e.message : "存档不兼容"}，已安全重置`, "warn");
      }
    }
  }
  return pack;
}

function onPickSurname(id) {
  if (!SURNAMES.some((s) => s.id === id)) return;
  const pick = findSurname(id);
  const keepTop = S.els && S.els.home ? S.els.home.scrollTop : 0;
  S.surnamePick = id;
  S.surnamePage = surnamePageFor(id);
  writeSurnamePick(id);
  const pack = switchActivePack(id);
  renderHome();
  // 择姓即更新本页幕次年表与页脚：保留滚动位置，并把焦点交还新选中的姓卡
  if (S.els && S.els.home) {
    S.els.home.scrollTop = keepTop;
    const card = S.els.home.querySelector(`[data-surname-pick="${id}"]`);
    if (card) {
      try {
        card.focus({ preventScroll: true });
      } catch (e) {
        /* noop */
      }
    }
  }
  if (pick.status === "open" && pack) toast(`已择 ${pick.surname}姓 · 《${pack.meta.title}》现可展卷`, "good");
  else if (pick.status === "open") toast(`${pick.surname}姓谱牒暂不可读，请稍后重试`, "warn");
  else toast(`${pick.surname}姓谱牒尚在编纂：已记下此择，可另择已开放之姓展卷`, "good");
}


function pad2(n) {
  return String(n).padStart(2, "0");
}
function formatTime(ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function leanText(lean) {
  return LEAN_LABELS[lean] || leanLabel(lean) || "未定";
}
function outcomeLabel(o) {
  return o === "success" ? "通关" : o === "failed" ? "本支除名" : "未竟";
}

function skeleton() {
  const tabs = TABS.map(
    (t) =>
      `<button type="button" class="dock-btn" role="tab" data-dock-tab="${t.id}" title="${esc(t.title)}" aria-selected="${t.id === S.tab}"><span class="dock-glyph" aria-hidden="true">${t.glyph}</span><span class="dock-label">${t.label}</span></button>`
  ).join("");
  return `
  <section class="home" data-home="1"></section>
  <header class="hud" data-hud></header>
  <div class="storage-warn" data-storage-warn hidden role="status"></div>
  <main class="stage">
    <div class="map-pane" data-map-pane></div>
    <aside class="panel" data-panel aria-label="内政 · 族议 · 考据 · 编年"></aside>
  </main>
  <nav class="dock" data-dock role="tablist" aria-label="功能栏">${tabs}</nav>
  <button type="button" class="seal-btn" data-seal-btn aria-label="回合推演"><span>回合</span><span>推演</span></button>
  <div class="toast-layer" data-toast role="status" aria-live="polite"></div>
  <div data-overlay-root></div>`;
}

function boot() {
  const app = document.getElementById("app");
  if (!app) return;
  if (location.protocol === "file:") {
    app.innerHTML = `<div class="boot"><div class="boot-card"><div class="boot-seal">陈</div><h1>请以本地 HTTP 服务展卷</h1><p>浏览器不允许 <code>file://</code> 下加载 ES Module。请在项目根目录执行：</p><p><code>python -m http.server 6060 --bind 127.0.0.1</code></p><p>然后访问 <code>http://127.0.0.1:6060/</code>（站点根即游戏根，入口 <code>index.html</code>）。</p></div></div>`;
    return;
  }
  app.innerHTML = skeleton();
  const q = (sel) => app.querySelector(sel);
  S.els = {
    app,
    home: q("[data-home]"),
    hud: q("[data-hud]"),
    warn: q("[data-storage-warn]"),
    mapPane: q("[data-map-pane]"),
    panel: q("[data-panel]"),
    dock: q("[data-dock]"),
    seal: q("[data-seal-btn]"),
    toast: q("[data-toast]"),
    overlayRoot: q("[data-overlay-root]"),
  };
  app.addEventListener("click", onClick);
  app.addEventListener("wheel", onSurnameWheel, { passive: false });
  S.screen = "home";
  app.dataset.screen = "home";
  if (typeof ResizeObserver !== "undefined") {
    try {
      const ro = new ResizeObserver(() => {
        if (S.screen !== "game") return;
        const nodes = mapViewportEls();
        if (!nodes) return;
        if (nodes.vp.clientWidth >= 40 && nodes.vp.clientHeight >= 40) measureMapView(false);
      });
      ro.observe(S.els.mapPane);
      S.mapView.ro = ro;
    } catch (e) {
      /* noop */
    }
  }
  bootAsync().catch((e) => {
    const msg = e instanceof GameError ? e.message : e && e.message ? e.message : String(e);
    app.innerHTML = `<div class="boot"><div class="boot-card"><div class="boot-seal">误</div><h1>展卷受阻</h1><p>${esc(msg)}</p><p>请确认已启动本地 HTTP 服务并刷新重试。</p></div></div>`;
  });
}

async function bootAsync() {
  S.storage = createBrowserStorage();
  S.surnamePick = readSurnamePick();
  S.homePage = 0;
  // 同源预加载八姓参数包：任一姓缺失不阻断其余；陈姓不可读则抛错由 boot() 展示
  const loaded = await Promise.all(
    SURNAMES.map(async (s) => {
      try {
        return [s.id, await loadPack(packUrlFor(s.id))];
      } catch (e) {
        if (s.id === "chen") throw e;
        return [s.id, null];
      }
    })
  );
  S.packs = new Map(loaded.filter(([, p]) => p));
  const pack = S.packs.get(S.surnamePick) || S.packs.get("chen");
  if (!pack) throw new GameError("E-001", "参数包缺失，请确认 data/surnames 目录完整");
  S.surnamePick = pack.meta.id;
  S.pack = pack;
  S.run = new Run(pack);

  const saved = S.storage.loadProgress(pack.meta.id);
  let restored = false;
  if (saved.error) {
    toast(`旧存档不可用（${saved.error.code}），已安全重置`, "warn");
  } else if (saved.data) {
    try {
      S.run.restore(saved.data);
      restored = true;
      S.logRecorded = S.run.finished;
    } catch (e) {
      S.storage.clearProgress(pack.meta.id);
      toast(`${e instanceof GameError ? e.message : "存档不兼容"}，已安全重置`, "warn");
    }
  }

  await ensureAtlas();

  if (restored) {
    if (S.run.phase === "scroll") S.overlay = { type: "scroll" };
    else if (S.run.phase === "choosing") S.tab = "zuyi";
    else if (S.run.phase === "ended") {
      if (S.run.outcome === "success") S.overlay = { type: "ending" };
      else {
        S.tab = "biannian";
        S.overlay = { type: "failed" };
      }
    }
  } else if (S.run.phase === "planning") {
    // 首次进入默认落于内政；窄屏保留舆图可见的上半幅
    S.tab = "neidi";
  }
  renderHome();
  renderAll();
  preloadWorldMaps();
}

async function ensureAtlas() {
  const period = S.run.act.period;
  if (S.atlas && S.atlasPeriod === period) return;
  try {
    S.atlas = await loadAtlas(period, ASSET_BASE);
    S.atlasPeriod = period;
  } catch (e) {
    S.atlas = null;
  }
}

// ————————————————— 渲染 —————————————————
function renderAll() {
  const { run, pack, els } = S;
  if (!run || !els) return;
  els.app.dataset.screen = S.screen;
  els.app.dataset.tab = S.tab;
  els.app.dataset.phase = run.phase;
  els.app.dataset.outcome = run.outcome || "";
  els.hud.innerHTML = hudHtml();
  renderMapPane();
  if (S.screen === "game") mountMapView();
  renderPanel();
  renderDock();
  renderSeal();
  renderOverlay();
  renderWarn();
  document.title =
    S.screen === "home" ? HOME_TITLE : `${run.act.title} · ${pack.meta.surname}姓 — 寻姓：九州迁徙录`;
}

function renderWarn() {
  const w = S.storage && S.storage.warning;
  S.els.warn.hidden = !(S.storage && S.storage.degraded);
  S.els.warn.textContent = w || "";
}

// 由当前幕纪年（如「宋太宗淳化元年」）取朝代简称单字；无法识别时回退参数包朝代范围
const DYNASTY_WORDS = [
  "后梁", "后唐", "后晋", "后汉", "后周", "北宋", "南宋", "西晋", "东晋", "西汉", "东汉",
  "两晋", "北魏", "东魏", "西魏", "北齐", "北周", "前秦", "后秦", "南唐", "北汉",
  "上古", "夏", "商", "周", "秦", "汉", "晋", "宋", "齐", "梁", "陈", "隋", "唐",
  "魏", "蜀", "吴", "辽", "金", "元", "明", "清",
];
function dynastyShort(era, fallbackEra) {
  const pick = (s) => {
    const str = String(s || "").trim();
    for (const w of DYNASTY_WORDS) if (str.startsWith(w)) return w.slice(-1);
    return "";
  };
  return pick(era) || pick(fallbackEra) || "宋";
}

function hudHtml() {
  const { pack, run } = S;
  const st = run.state;
  const clue = clueFor(st.susp, pack.suspicion_clues);
  const pills = RES_KEYS.map(
    (k) =>
      `<span class="res-pill" data-res="${k}" title="${FIELD_LABELS[k]} · ${st[k]}"><span class="res-glyph" aria-hidden="true">${RES_GLYPH[k]}</span><span class="res-label">${FIELD_LABELS[k]}</span><b class="res-val">${st[k]}</b></span>`
  ).join("");
  const sealChar = dynastyShort(run.act && run.act.era, pack.meta.era);
  return `
    <div class="hud-id">
      <button type="button" class="dynasty-seal" data-go-home="1" title="返回卷首（首页）" aria-label="返回卷首">${esc(sealChar)}</button>
      <div class="era-block">
        <p class="era-name">${esc(pack.meta.surname)}姓 · ${esc(pack.meta.place)} · ${esc(pack.meta.era)}</p>
        <h1 class="era-year">${esc(actYearLabel(pack, run.actIdx))}</h1>
      </div>
    </div>
    <div class="hud-res" data-hud-res>${pills}</div>
    <div class="hud-right">
      <span class="clue-pill" title="朝廷风声：推演期间只闻线索，幕末钩沉揭示"><b>${esc(clue.label)}</b><span>${esc(clue.text)}</span></span>
      ${renderCountdown(run.left, run.act.cd, run.actIdx)}
    </div>`;
}

function renderMapPane() {
  const { run, pack, els } = S;
  const period = mapPeriodFor(pack, run.actIdx);
  const sig = [
    run.actIdx,
    period,
    run.phase,
    run.unlocked,
    run.eligible.map((r) => r.id).join(","),
    run.chosen ? run.chosen.id : "",
    run.routeIds.join(","),
    RES_KEYS.map((k) => run.state[k]).join(","),
  ].join("|");
  if (sig === S.mapSig) return;
  const prevPeriod = S.mapPeriod || "";
  const eraChanged = Boolean(prevPeriod && prevPeriod !== period);
  S.mapSig = sig;
  S.mapPeriod = period;
  S.lastLabelSig = "";
  const capText = mapCaption(pack, run, run.actIdx);
  els.mapPane.innerHTML =
    renderMap(run.state, run.actIdx, { pack, run, assetBase: ASSET_BASE, period, prevPeriod, view: S.mapView }) +
    `<div class="map-caption" data-map-caption title="${esc(capText)}">${esc(capText)}</div>`;
  refreshMapLabels();
  hydrateMapBase();
  if (eraChanged) {
    const pm = MAP_PERIODS[period];
    toast(`年代更迭 · 舆图已自动切换为${pm ? pm.name : period}时期`, "good");
  }
}

// ————————————————— 底图矢量化：内联无字底图，深放大仍为矢量 —————————————————
// 底图先以 <image> 直出（首屏快、file:// 亦可用），随后取回同一份 _clean.svg 就地换成同坐标系的
// 内联矢量图层：放大到「山川」档时山形水势不再被位图拉伸糊掉，也便于按档位调节地形浓淡。
const baseVecCache = new Map();
const baseVecJobs = new Map();

function hydrateMapBase() {
  const nodes = mapViewportEls();
  if (!nodes) return;
  const img = nodes.world.querySelector('image[data-clean="1"]');
  if (!img) return;
  const href = img.getAttribute("href") || img.getAttribute("xlink:href");
  if (!href) return;
  const cached = baseVecCache.get(href);
  if (cached) {
    img.replaceWith(cached);
    return;
  }
  if (baseVecJobs.has(href) || typeof fetch !== "function" || typeof DOMParser === "undefined") return;
  const job = fetch(href)
    .then((res) => (res.ok ? res.text() : Promise.reject(new Error(String(res.status)))))
    .then((text) => {
      const doc = new DOMParser().parseFromString(text, "image/svg+xml");
      const root = doc && doc.documentElement;
      if (!root || String(root.nodeName).toLowerCase() !== "svg") throw new Error("底图解析失败");
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "map-base-vector");
      g.setAttribute("data-map-vector", "1");
      g.setAttribute("data-world-period", img.getAttribute("data-world-period") || "");
      while (root.firstChild) g.appendChild(root.firstChild);
      baseVecCache.set(href, g);
      return g;
    })
    .catch(() => null)
    .finally(() => baseVecJobs.delete(href));
  baseVecJobs.set(href, job);
  job.then((g) => {
    if (!g) return;
    const cur = nodes.world.querySelector('image[data-clean="1"]');
    if (cur && (cur.getAttribute("href") || "") === href) cur.replaceWith(g);
  });
}

/** 预载本册各幕将用到的时期底图，年代切换时即时换图 */
function preloadWorldMaps() {
  if (typeof Image === "undefined" || !S.pack) return;
  const ids = new Set();
  for (let i = 0; i < S.pack.acts.length; i++) ids.add(mapPeriodFor(S.pack, i));
  for (const id of ids) {
    try {
      const img = new Image();
      img.src = cleanMapHref(id, ASSET_BASE);
    } catch (e) {
      /* 预载失败不影响主流程 */
    }
  }
}

// ————————————————— 舆图视口：平铺整幅 · 分级缩放 · 拖动 · 复位 —————————————————

function mapViewportEls() {
  if (!S.els || !S.els.mapPane) return null;
  const vp = S.els.mapPane.querySelector("[data-map-viewport]");
  const world = S.els.mapPane.querySelector("[data-map-world]");
  if (!vp || !world) return null;
  return { vp, world };
}

function applyMapView() {
  const nodes = mapViewportEls();
  if (!nodes) return;
  const { vp, world } = nodes;
  const v = S.mapView;
  if (!(v.fit > 0) || !v.pw || !v.ph) return;
  world.style.transform = `translate(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px) scale(${v.k.toFixed(4)})`;
  const pct = Math.round((v.k / v.fit) * 100);
  vp.dataset.zoom = (v.k / v.fit).toFixed(2);
  vp.dataset.zoomPct = String(pct);
  vp.dataset.panX = String(Math.round(v.x));
  vp.dataset.panY = String(Math.round(v.y));
  const scene = S.els.mapPane.querySelector("[data-map]");
  if (scene) {
    scene.dataset.zoom = (v.k / v.fit).toFixed(2);
    scene.dataset.panX = String(Math.round(v.x));
    scene.dataset.panY = String(Math.round(v.y));
  }
  // 分级显示：档位随缩放切换（全域→州域→府路→城邑→山川），样式与注记密度随档位调整
  const lod = mapLodFor(v.k / v.fit);
  v.lod = lod.level;
  vp.dataset.lod = String(lod.level);
  vp.dataset.lodName = lod.name;
  if (scene) {
    scene.dataset.lod = String(lod.level);
    scene.dataset.lodName = lod.name;
  }
  refreshMapLabels();
}

/**
 * 实时刷新屏幕标签层：字号屏幕恒定（由 labelItemsMarkup 以 scale(1/k) 抵消），
 * 缩放跨档时自动增减重要城市，每次缩放后重新做屏幕碰撞避让；签名不变则不触碰 DOM 保证拖动流畅。
 */
function refreshMapLabels() {
  const nodes = mapViewportEls();
  if (!nodes || !S.pack || !S.run) return;
  const layer = nodes.world.querySelector('[data-layer="map-labels"]');
  if (!layer) return;
  const v = S.mapView;
  const pw = v.pw || nodes.vp.clientWidth || 1280;
  const ph = v.ph || nodes.vp.clientHeight || 600;
  const fit = v.fit || fitMapScale(pw, ph) || 0.5;
  const k = v.k > 0 ? v.k : fit;
  for (const el of nodes.world.querySelectorAll("[data-comp-scale]")) {
    el.setAttribute("transform", `scale(${(1 / k).toFixed(6)})`);
  }
  refreshMapStops(k);
  const view = { k, x: Number.isFinite(v.x) ? v.x : 0, y: Number.isFinite(v.y) ? v.y : 0, pw, ph, fit };
  const capEl = nodes.world.parentElement && nodes.world.parentElement.querySelector("[data-map-caption]");
  if (capEl && getComputedStyle(capEl).display !== "none") {
    const cr = capEl.getBoundingClientRect();
    const vr = nodes.vp.getBoundingClientRect();
    if (cr.width > 0 && cr.height > 0) {
      view.captionBox = { x0: cr.left - vr.left, y0: cr.top - vr.top, x1: cr.right - vr.left, y1: cr.bottom - vr.top };
    }
  }
  const items = computeMapLabelsFor(S.pack, S.run.actIdx, S.mapPeriod || mapPeriodFor(S.pack, S.run.actIdx), view, S.run);
  const sig = `${k.toFixed(4)}|` + items.map((it) => `${it.id}:${it.ox.toFixed(0)},${it.oy.toFixed(0)}`).join(";");
  if (sig === S.lastLabelSig) return;
  S.lastLabelSig = sig;
  layer.innerHTML = labelItemsMarkup(items, k);
  layer.dataset.labelCount = String(items.length);
}

/**
 * 站圈随缩放重算：编号圈屏幕尺寸恒定，同城群的散开距离也按屏幕像素计算，
 * 故缩放跨档时在原图层内就地重绘（只在 k 变化超过 6% 时动手）。
 */
let lastStopsK = 0;
function refreshMapStops(k) {
  const nodes = mapViewportEls();
  if (!nodes || !S.pack || !S.run) return;
  const layer = nodes.world.querySelector('[data-layer="hud-stops"]');
  if (!layer) return;
  if (lastStopsK > 0 && Math.abs(k - lastStopsK) / lastStopsK < 0.06) return;
  lastStopsK = k;
  const parts = migrationStopParts(S.run.actIdx, S.run, S.pack, k);
  layer.innerHTML = parts ? parts.inner : "";
  layer.dataset.stopCount = String(parts ? parts.count : 0);
  layer.dataset.pendingCount = String(parts ? parts.pending : 0);
  layer.dataset.stopsK = k.toFixed(4);
}

function measureMapView(reset = false) {
  const nodes = mapViewportEls();
  if (!nodes) return false;
  const { vp } = nodes;
  const pw = vp.clientWidth;
  const ph = vp.clientHeight;
  if (pw < 40 || ph < 40) return false;
  const fit = fitMapScale(pw, ph);
  if (!fit) return false;
  const v = S.mapView;
  const prev = { pw: v.pw, ph: v.ph, k: v.k, x: v.x, y: v.y, fit: v.fit };
  const first = !prev.fit || !prev.pw || !prev.ph || !(prev.k > 0);
  v.pw = pw;
  v.ph = ph;
  v.fit = fit;
  let nv;
  if (first || reset) {
    // 初始与复位：满幅铺展（cover），横向溢出靠右、纵向溢出靠底（本贯与南海附图尽入视野）
    nv = clampMapView({ k: fit, x: NaN, y: NaN }, pw, ph, fit, fit * MAP_MAX_REL);
  } else {
    const prevDefault = clampMapView({ k: prev.fit, x: NaN, y: NaN }, prev.pw, prev.ph, prev.fit, prev.fit * MAP_MAX_REL);
    const atDefault =
      Math.abs(prev.k - prevDefault.k) < 0.002 && Math.abs(prev.x - prevDefault.x) <= 1.5 && Math.abs(prev.y - prevDefault.y) <= 1.5;
    if (atDefault) {
      // 未缩放过：视口变化（如切到全幅舆图页签）后仍按满幅铺满并对齐
      nv = clampMapView({ k: fit, x: NaN, y: NaN }, pw, ph, fit, fit * MAP_MAX_REL);
    } else {
      const rel = Math.min(MAP_MAX_REL, Math.max(1, prev.k / prev.fit));
      const k = fit * rel;
      const cxw = (prev.pw / 2 - prev.x) / prev.k;
      const cyw = (prev.ph / 2 - prev.y) / prev.k;
      nv = clampMapView({ k, x: pw / 2 - cxw * k, y: ph / 2 - cyw * k }, pw, ph, fit, fit * MAP_MAX_REL);
    }
  }
  v.k = nv.k;
  v.x = nv.x;
  v.y = nv.y;
  applyMapView();
  return true;
}

function zoomMapBy(factor, cx, cy) {
  const v = S.mapView;
  if (!(v.fit > 0) || !v.pw || !v.ph) return;
  const nv = zoomMapViewAt(
    { k: v.k, x: v.x, y: v.y },
    v.pw,
    v.ph,
    v.fit,
    v.fit * MAP_MAX_REL,
    factor,
    cx === undefined ? v.pw / 2 : cx,
    cy === undefined ? v.ph / 2 : cy
  );
  v.k = nv.k;
  v.x = nv.x;
  v.y = nv.y;
  applyMapView();
}

/** 分级缩放：一次跃进一个档位边界（双击／键盘 +−），与常见地图的分级读图节奏一致 */
function zoomToLod(dir, cx, cy) {
  const v = S.mapView;
  if (!(v.fit > 0) || !v.pw || !v.ph) return;
  const rel = v.k / v.fit;
  const bounds = MAP_LODS.map((l) => l.minRel);
  const target =
    dir > 0
      ? bounds.find((b) => b > rel + 0.02) ?? MAP_MAX_REL
      : [...bounds].reverse().find((b) => b < rel - 0.02) ?? 1;
  if (Math.abs(target - rel) < 0.005) return;
  zoomMapBy(target / rel, cx, cy);
}

function panMapBy(dx, dy) {  const v = S.mapView;
  if (!(v.fit > 0) || !v.pw || !v.ph) return;
  const nv = clampMapView({ k: v.k, x: v.x + dx, y: v.y + dy }, v.pw, v.ph, v.fit, v.fit * MAP_MAX_REL);
  v.k = nv.k;
  v.x = nv.x;
  v.y = nv.y;
  applyMapView();
}

function resetMapView() {
  measureMapView(true);
}

function mountMapView() {
  const nodes = mapViewportEls();
  if (!nodes) return;
  const { vp } = nodes;
  if (vp.dataset.bound === "1") {
    applyMapView();
    return;
  }
  if (vp.clientWidth < 40 || vp.clientHeight < 40) return; // 卷首隐藏态不测量，待进入游戏再量
  vp.dataset.bound = "1";
  measureMapView(false);
  const world = nodes.world;
  const pointers = new Map();
  let drag = null;
  let pinch = null;

  vp.addEventListener("pointerdown", (ev) => {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    if (ev.target && ev.target.closest && ev.target.closest("button")) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    try {
      vp.setPointerCapture(ev.pointerId);
    } catch (e) {
      /* noop */
    }
    if (pointers.size === 1) {
      drag = { id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, ox: S.mapView.x, oy: S.mapView.y };
      vp.dataset.grab = "1";
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      pinch = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1 };
      drag = null;
      delete vp.dataset.grab;
    }
    ev.preventDefault();
  });

  vp.addEventListener("pointermove", (ev) => {
    if (!pointers.has(ev.pointerId)) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2 && pinch) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      const rect = vp.getBoundingClientRect();
      const cx = (pts[0].x + pts[1].x) / 2 - rect.left;
      const cy = (pts[0].y + pts[1].y) / 2 - rect.top;
      const ratio = dist / pinch.dist;
      if (Math.abs(ratio - 1) > 0.004) {
        zoomMapBy(ratio, cx, cy);
        pinch.dist = dist;
      }
      return;
    }
    if (drag && drag.id === ev.pointerId) {
      const dx = ev.clientX - drag.sx;
      const dy = ev.clientY - drag.sy;
      const v = S.mapView;
      const nv = clampMapView({ k: v.k, x: drag.ox + dx, y: drag.oy + dy }, v.pw, v.ph, v.fit, v.fit * MAP_MAX_REL);
      v.k = nv.k;
      v.x = nv.x;
      v.y = nv.y;
      applyMapView();
    }
  });

  const endPointer = (ev) => {
    const had = pointers.delete(ev.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag && drag.id === ev.pointerId) drag = null;
    if (had && pointers.size === 0) delete vp.dataset.grab;
  };
  vp.addEventListener("pointerup", endPointer);
  vp.addEventListener("pointercancel", endPointer);
  vp.addEventListener("lostpointercapture", endPointer);

  vp.addEventListener(
    "wheel",
    (ev) => {
      ev.preventDefault();
      const rect = vp.getBoundingClientRect();
      const factor = ev.deltaY < 0 ? 1.16 : 1 / 1.16;
      zoomMapBy(factor, ev.clientX - rect.left, ev.clientY - rect.top);
    },
    { passive: false }
  );

  vp.addEventListener("dblclick", (ev) => {
    if (ev.target && ev.target.closest && ev.target.closest("button")) return;
    const rect = vp.getBoundingClientRect();
    zoomToLod(1, ev.clientX - rect.left, ev.clientY - rect.top);
  });

  vp.addEventListener("keydown", (ev) => {
    const k = ev.key;
    if (k === "+" || k === "=") {
      zoomToLod(1);
      ev.preventDefault();
    } else if (k === "-" || k === "_") {
      zoomToLod(-1);
      ev.preventDefault();
    } else if (k === "0") {
      resetMapView();
      ev.preventDefault();
    } else if (k === "ArrowLeft") {
      panMapBy(56, 0);
      ev.preventDefault();
    } else if (k === "ArrowRight") {
      panMapBy(-56, 0);
      ev.preventDefault();
    } else if (k === "ArrowUp") {
      panMapBy(0, 56);
      ev.preventDefault();
    } else if (k === "ArrowDown") {
      panMapBy(0, -56);
      ev.preventDefault();
    }
  });
  void world;
}

function renderPanel() {
  const { els } = S;
  if (!els.panel) return;
  const top = els.panel.scrollTop;
  let html = "";
  if (S.tab === "neidi") html = neidiHtml();
  else if (S.tab === "zuyi") html = zuyiHtml();
  else if (S.tab === "kaoju") html = kaojuHtml();
  else if (S.tab === "biannian") html = biannianHtml();
  els.panel.innerHTML = `<div class="panel-inner">${html}</div>`;
  els.panel.scrollTop = top;
}

function panelHead(title, sub) {
  return `<header class="panel-head"><h2 class="panel-title">${esc(title)}</h2><span class="panel-sub">${esc(sub)}</span></header>`;
}

function notesHtml(notes, withClue = true) {
  const list = filterNotes(notes).map(
    (line) => `<p class="note-line">${esc(line)}</p>`
  );
  if (withClue) {
    const clue = clueFor(S.run.state.susp, S.pack.suspicion_clues);
    list.push(`<p class="note-line">朝廷风声：${esc(clue.label)}（只闻线索，幕末钩沉揭示）</p>`);
  }
  return list.join("");
}

function neidiHtml() {
  const { pack, run } = S;
  const act = run.act;
  const st = run.state;
  const sub = `${act.title} · 第 ${Math.min(run.seasonIndex + 1, act.cd)} / ${act.cd} 季`;
  const head = panelHead("内政 · 四业族力", sub);

  if (run.phase === "choosing") {
    return (
      head +
      `<div class="empty-note">倒计时已归零，本幕进入<strong>择路</strong>。请移步「族议」，在已达门槛的出路中择定本支去向；若全不达标，则史册将以「本支除名」收卷。</div>
       <div class="panel-actions"><button type="button" class="btn btn-primary btn-block" data-dock-tab="zuyi">前往族议 · 择定出路</button></div>`
    );
  }
  if (run.phase === "scroll") {
    const label = run.chosen ? "展开史实钩沉卷轴" : "展开史实钩沉卷轴（本支除名）";
    return (
      head +
      `<div class="empty-note">本幕推演已毕，案牍封存。请展卷细读${esc(act.title)}的史实原文、出处表与史实边界。</div>
       <div class="panel-actions"><button type="button" class="btn btn-primary btn-block" data-open-scroll="1">${label}</button></div>`
    );
  }
  if (run.phase === "ended") {
    return (
      head +
      `<div class="empty-note">此局已终：<strong>${esc(outcomeLabel(run.outcome))}</strong>。可自幕一重整旗鼓，或到「编年」复盘历季抉择。</div>
       <div class="panel-actions"><button type="button" class="btn btn-primary" data-restart-run="1">再启一局</button><button type="button" class="btn btn-ghost" data-dock-tab="biannian">查看编年</button></div>`
    );
  }

  const budget = pack.budget || 5;
  const maxPer = pack.max_per_action || 3;
  const draft = run.allocDraft || { t: 0, b: 0, o: 0, w: 0 };
  const used = sumAlloc(draft);
  const seasonEvent = act.season_events[run.seasonIndex] || "";

  const dots = Array.from({ length: budget }, (_, i) => `<i class="budget-dot ${i < used ? "is-used" : ""}"></i>`).join("");
  const rows = ACTION_ORDER.map((key) => {
    const meta = (pack.actions || []).find((a) => a.key === key) || { key, name: key, field: key };
    const d = Number.isInteger(draft[key]) ? draft[key] : 0;
    const field = meta.field;
    const plusDisabled = d >= maxPer || used >= budget;
    const minusDisabled = d <= 0;
    return `
      <div class="alloc-row ${d >= maxPer ? "is-capped" : ""}" data-alloc="${key}" data-field="${esc(field)}" data-value="${d}">
        <span class="alloc-glyph" aria-hidden="true">${esc(meta.glyph || meta.short || meta.name)}</span>
        <div class="alloc-info">
          <div class="alloc-name">${esc(meta.name)}<em>${esc(FIELD_LABELS[field] || field)} <b data-field-now="${esc(field)}">${st[field]}</b></em></div>
          <p class="alloc-desc">${esc(meta.desc || "")}</p>
        </div>
        <div class="alloc-stepper">
          <button type="button" class="step-btn" data-step="${key}" data-delta="-1" aria-label="${esc(meta.name)} 减一点" ${minusDisabled ? "disabled" : ""}>−</button>
          <b class="step-val" data-draft="${key}">${d}</b>
          <button type="button" class="step-btn" data-step="${key}" data-delta="1" aria-label="${esc(meta.name)} 加一点" ${plusDisabled ? "disabled" : ""}>＋</button>
        </div>
      </div>`;
  }).join("");

  let preview;
  if (used === budget) {
    try {
      const { next, notes } = step(st, draft, run.seasonIndex, act);
      const chips = RES_KEYS.map((k) => {
        const delta = next[k] - st[k];
        const cls = delta > 0 ? "note-up" : delta < 0 ? "note-down" : "";
        const sign = delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : "±0";
        return `<span class="preview-chip ${cls}" data-preview-field="${k}">${FIELD_LABELS[k]} ${st[k]} → <b>${next[k]}</b>（${sign}）</span>`;
      }).join("");
      preview = `<div class="draft-preview" data-preview="1"><h4>季末预估 · 若如此分配</h4><div class="preview-grid">${chips}</div>${notesHtml(notes)}</div>`;
    } catch (e) {
      preview = `<div class="draft-preview" data-preview="error"><h4>季末预估</h4><p class="note-line">${esc(e instanceof GameError ? e.message : "分配非法")}</p></div>`;
    }
  } else {
    const left = budget - used;
    preview = `<div class="draft-preview" data-preview="incomplete"><h4>季末预估</h4><p class="note-line">${left > 0 ? `尚余 ${left} 点族力未分配，满 ${budget} 点后即可预估岁事。` : "分配超出上限，请回调。"}</p></div>`;
  }

  const last =
    S.lastNotes.length > 0
      ? `<details class="last-notes" data-last-notes open><summary>上季岁事 · ${esc(S.lastLabel)}</summary>${notesHtml(S.lastNotes)}</details>`
      : "";

  return (
    head +
    `<p class="season-event" data-season-event><b>本季</b>${esc(seasonEvent)}</p>` +
    `<div class="budget-row"><span>每季族力 ${used} / ${budget}</span><span class="budget-dots" aria-hidden="true">${dots}</span><b class="budget-left" data-budget-left>余 ${Math.max(0, budget - used)}</b></div>` +
    `<div class="alloc-list" data-alloc-list>${rows}</div>` +
    preview +
    last +
    `<p class="panel-hint">每项至多 ${maxPer} 点、四项合计恰为 ${budget} 点。点右下朱红「回合推演」大印结算本季，倒计时归零时按门槛定出路。</p>`
  );
}

function effectChips(effect) {
  const keys = Object.keys(effect || {}).filter((k) => k !== "susp" && effect[k]);
  if (!keys.length) return `<span class="effect-chip">不改数值 · 只定族运倾向</span>`;
  return keys
    .map((k) => {
      const v = effect[k];
      const cls = v > 0 ? "up" : "down";
      const sign = v > 0 ? `+${v}` : `${v}`;
      return `<span class="effect-chip ${cls}" data-effect="${esc(k)}">${esc(FIELD_LABELS[k] || k)} ${sign}</span>`;
    })
    .join("");
}

function routeHead(route) {
  return `<div class="route-head"><span class="route-name">${esc(route.name)}</span><span class="route-lean">族运倾向 · ${esc(leanText(route.lean))}</span></div>`;
}

function zuyiHtml() {
  const { pack, run } = S;
  const act = run.act;
  const st = run.state;
  const clue = clueFor(st.susp, pack.suspicion_clues);
  const phaseLabel = run.phase === "choosing" ? "择路" : run.phase === "planning" ? "筹谋" : run.phase === "scroll" ? "案牍" : "已终";
  let html = panelHead("族议 · 幕末出路", `${act.title} · ${phaseLabel}`);

  html += `<div class="clue-card" data-clue><span class="clue-seal" aria-hidden="true">风</span><div class="clue-body"><div class="clue-label">朝廷风声 · ${esc(clue.label)}</div><p class="clue-text">${esc(clue.text)}</p></div></div>`;

  if (run.phase === "choosing") {
    const eligible = evaluateGates(st, act);
    html += `<h3 class="section-title">已达门槛的出路 <small>共 ${eligible.length} 条 · 只显达标者</small></h3>`;
    html += `<div class="route-list" data-route-list>`;
    if (!eligible.length) {
      html += `<div class="empty-note">本幕无路可走：田、商、官、武皆未及门槛，史册将以「本支除名」收卷。</div>`;
    } else {
      for (const r of eligible) {
        html += `
        <div class="route-card is-eligible" data-route-card="${esc(r.id)}" data-route-id="${esc(r.id)}">
          ${routeHead(r)}
          <p class="route-min">门槛：<b>${esc(r.min_text || "")}</b></p>
          <p class="route-outcome">${esc(r.outcome)}</p>
          <div class="route-foot"><span class="route-effect">${effectChips(r.effect)}</span><button type="button" class="btn btn-primary" data-route-pick="${esc(r.id)}">择此路</button></div>
        </div>`;
      }
    }
    html += `</div><p class="panel-hint">择定一条即应用其族运倾向与效果，并展开本幕「史实钩沉」卷轴。</p>`;
  } else if (run.phase === "scroll" || run.phase === "ended") {
    if (run.chosen) {
      const r = run.chosen;
      html += `<h3 class="section-title">本幕所择出路</h3>
      <div class="route-list"><div class="route-card is-eligible is-chosen" data-route-card="${esc(r.id)}" data-route-id="${esc(r.id)}" data-chosen="1">
        ${routeHead(r)}
        <p class="route-min">门槛：<b>${esc(r.min_text || "")}</b></p>
        <p class="route-outcome">${esc(r.outcome)}</p>
        <div class="route-foot"><span class="route-effect">${effectChips(r.effect)}</span>${run.phase === "scroll" ? `<button type="button" class="btn btn-primary" data-open-scroll="1">展开史实钩沉</button>` : ""}</div>
      </div></div>`;
    } else {
      html += `<h3 class="section-title">本幕结局</h3>
      <div class="route-list"><div class="route-card" data-failed="1" style="border-color: var(--cinnabar)">
        <div class="route-head"><span class="route-name">${esc((act.failure && act.failure.title) || "本支除名")}</span><span class="route-lean">无路达标</span></div>
        <p class="route-outcome">${esc((act.failure && act.failure.outcome) || "")}</p>
        ${run.phase === "scroll" ? `<div class="route-foot"><span></span><button type="button" class="btn btn-primary" data-open-scroll="1">展开史实钩沉</button></div>` : ""}
      </div></div>`;
    }
  } else {
    // planning
    html += `<h3 class="section-title">本幕可能出路 <small>倒计时归零时只显示达标者</small></h3>
    <div class="route-list" data-route-plan>`;
    for (const r of act.routes || []) {
      html += `
      <div class="route-card" data-route-plan-card="${esc(r.id)}">
        ${routeHead(r)}
        <p class="route-min">门槛：<b>${esc(r.min_text || "")}</b></p>
      </div>`;
    }
    html += `</div><p class="panel-hint">三条出路各需不同的四业积累；若归零时全不达标，本支将从义门总谱中除名。</p>`;
  }

  // 幕中人物
  const figs = (act.figures || []).slice(0, 4);
  html += `<h3 class="section-title">幕中人物 <small>依时期图集 · 可翻面</small></h3><div class="figures-strip" data-figures>`;
  for (const id of figs) {
    const view = S.figView[id] === "back" ? "back" : "front";
    html += `<div class="figure-slot">${renderFigure(S.atlas, act.period, id, view)}<button type="button" class="figure-flip" data-figure-flip="${esc(id)}">${view === "front" ? "背面" : "正面"}</button></div>`;
  }
  html += `</div>`;
  return html;
}

function kaojuHtml() {
  const { pack, run } = S;
  const head = panelHead("考据 · 史料累积", `已阅 ${run.unlocked} / ${pack.acts.length} 幕`);
  let html = head + renderCodex(pack.acts, run.unlocked);
  if (run.unlocked > 0) {
    html += renderBibliography(pack.acts, run.unlocked);
  } else {
    html += `<p class="panel-hint">完成一幕结算并展开「史实钩沉」后，此处才会累积该幕的原文书证与出处表；未解锁幕次不提前剧透。</p>`;
  }
  return html;
}

function allocSummary(alloc) {
  const label = { t: "屯田", b: "经商", o: "从政", w: "从军" };
  return ACTION_ORDER.filter((k) => alloc && alloc[k]).map((k) => `${label[k]} ${alloc[k]}`).join(" · ") || "未出力";
}

function routeNameById(routeId) {
  for (let i = 0; i < S.pack.acts.length; i++) {
    const r = findRoute(S.pack.acts[i], routeId);
    if (r) return { actIdx: i, route: r };
  }
  return null;
}

function biannianHtml() {
  const { pack, run, storage, els } = S;
  const head = panelHead("编年", `历 ${run.seasonLog.length} 季 · 已阅 ${run.unlocked} / ${pack.acts.length} 幕`);
  let html = head;

  // 本局所择路线
  html += `<h3 class="section-title">本局路线 <small>已择 ${run.routeIds.length} 条</small></h3>`;
  html += `<div class="log-list" data-route-history>`;
  if (!run.routeIds.length) {
    html += `<div class="empty-note">尚未择路。每幕倒计时归零后，择定的出路会记于此。</div>`;
  } else {
    run.routeIds.forEach((id, i) => {
      const found = routeNameById(id);
      html += `<div class="log-item"><div class="log-head"><b>幕${i + 1} · ${esc(found ? found.route.name : id)}</b><span>${esc(found ? leanText(found.route.lean) : "")}</span></div></div>`;
    });
  }
  html += `</div>`;

  // 本局春秋
  html += `<h3 class="section-title">本局春秋 <small>${run.seasonLog.length} 季</small></h3>`;
  html += `<div class="log-list" data-season-log>`;
  if (!run.seasonLog.length) {
    html += `<div class="empty-note">还没有推演记录。分配族力后点「回合推演」，每一季的岁事都会记在这里。</div>`;
  } else {
    for (let i = run.seasonLog.length - 1; i >= 0; i--) {
      const e = run.seasonLog[i];
      html += `<div class="log-item" data-log-act="${e.actIdx}" data-log-season="${e.seasonIndex}">
        <div class="log-head"><b>幕${e.actIdx + 1} · 第 ${e.seasonIndex + 1} 季</b><span>${esc(allocSummary(e.alloc))}</span></div>
        <div class="log-notes">${filterNotes(e.notes).map((l) => esc(l)).join("<br>")}</div>
      </div>`;
    }
  }
  html += `</div>`;

  // 试玩记录
  const logs = storage.loadPlayLog().slice().reverse();
  html += `<h3 class="section-title">试玩记录 <small>${logs.length} / ${MAX_LOG_ENTRIES} 条</small></h3>`;
  html += `<div class="log-list" data-playlog-list data-playlog-count="${logs.length}">`;
  if (!logs.length) {
    html += `<div class="empty-note">尚未有终局记录。通关或本支除名后，本局分配、路线与结局会自动记下，供复盘比对。</div>`;
  } else {
    logs.forEach((entry) => {
      const cls = entry.outcome === "success" ? "is-success" : entry.outcome === "failed" ? "is-failed" : "";
      const routes = (entry.routes || [])
        .map((id) => {
          const f = routeNameById(id);
          return f ? f.route.name : id;
        })
        .join(" → ");
      html += `<div class="log-item ${cls}" data-playlog-entry data-outcome="${esc(entry.outcome || "")}">
        <div class="log-head"><b>${esc(outcomeLabel(entry.outcome))} · ${esc(entry.surname || "")}姓</b><span>${esc(formatTime(entry.ts))}</span></div>
        <div class="log-notes">止于幕 ${entry.actsReached || 1} · ${esc(routes || "未择路")}${entry.ending && entry.ending.title ? ` · ${esc(entry.ending.title)}` : ""}</div>
      </div>`;
    });
  }
  html += `</div>`;

  html += `<div class="panel-actions">
    <button type="button" class="btn btn-ghost" data-go-home="1">返回卷首</button>
    <button type="button" class="btn btn-ghost" data-clear-log="1">${S.clearArmed ? "再点一次确认清空记录" : "清空试玩记录"}</button>
    <button type="button" class="btn btn-ghost" data-restart-run="1">重开本局</button>
  </div>`;
  return html;
}

function renderDock() {
  const { els, run } = S;
  for (const btn of els.dock.querySelectorAll("[data-dock-tab]")) {
    const id = btn.dataset.dockTab;
    const active = id === S.tab && !S.overlay;
    btn.setAttribute("aria-selected", active ? "true" : "false");
    if (id === "zuyi" && run.phase === "choosing") btn.dataset.attn = "1";
    else delete btn.dataset.attn;
  }
}

function renderSeal() {
  const { run, pack, els } = S;
  const seal = els.seal;
  const ended = run.phase === "ended";
  const ready = run.phase === "planning" && sumAlloc(run.allocDraft) === (pack.budget || 5);
  seal.dataset.sealState = ended ? "ended" : run.phase;
  seal.classList.toggle("is-ready", ready);
  if (ended) {
    seal.innerHTML = `<span>再启</span><span>一局</span>`;
    seal.setAttribute("aria-label", "再启一局");
  } else {
    seal.innerHTML = `<span>回合</span><span>推演</span>`;
    seal.setAttribute("aria-label", "回合推演");
  }
}

function scrollActionLabel() {
  const { run } = S;
  if (!run.chosen) return "收卷 · 重整旗鼓";
  return run.isLastAct ? "收卷 · 观终局" : "收卷 · 入下一幕";
}

function renderOverlay() {
  const { els, run, pack } = S;
  const root = els.overlayRoot;
  if (!S.overlay) {
    root.innerHTML = "";
    return;
  }
  // 卷轴展开时收起残存的浮层提示，避免遮挡阅读
  if (els.toast) els.toast.innerHTML = "";
  let inner = "";
  if (S.overlay.type === "scroll") {
    inner = `${renderHistory(run.act, run.chosen, run.state, { clues: pack.suspicion_clues })}
      <div class="overlay-actions">
        <button type="button" class="btn btn-primary" data-overlay-action="conclude">${scrollActionLabel()}</button>
      </div>`;
  } else if (S.overlay.type === "ending") {
    inner = `${renderEnding(pack, run)}
      <div class="overlay-actions">
        <button type="button" class="btn btn-primary" data-overlay-action="restart">再启一局</button>
        <button type="button" class="btn" data-overlay-action="to-biannian">复盘编年</button>
      </div>`;
  } else if (S.overlay.type === "failed") {
    const act = run.act;
    inner = `
      <div class="end-card is-failure" data-end="failed">
        <div class="scroll-seal">除名</div>
        <h2 class="end-title">本支除名 · 谱系中绝</h2>
        <p class="end-text">${esc((act.failure && act.failure.outcome) || "")}</p>
        <p class="end-meta">止于 ${esc(act.title)} · 历 ${run.seasonLog.length} 季 · 已择出路 ${run.routeIds.length} 条</p>
      </div>
      <div class="overlay-actions">
        <button type="button" class="btn btn-primary" data-overlay-action="restart">重整旗鼓</button>
        <button type="button" class="btn" data-overlay-action="to-biannian">复盘编年</button>
      </div>`;
  }
  root.innerHTML = `<div class="overlay" data-overlay="${S.overlay.type}" role="dialog" aria-modal="true" aria-label="${S.overlay.type === "scroll" ? "史实钩沉卷轴" : "终局"}"><div class="overlay-card">${inner}</div></div>`;
}

function focusOverlay() {
  const btn = S.els && S.els.overlayRoot && S.els.overlayRoot.querySelector("[data-overlay-action]");
  if (btn) {
    try {
      btn.focus({ preventScroll: true });
    } catch (e) {
      /* noop */
    }
  }
}

// ————————————————— 交互 —————————————————
let toastSeq = 0;
function toast(text, kind = "") {
  if (!S.els || !S.els.toast) return;
  const el = document.createElement("div");
  el.className = `toast ${kind === "warn" ? "is-warn" : kind === "good" ? "is-good" : ""}`;
  el.dataset.toastId = String(++toastSeq);
  el.textContent = text;
  S.els.toast.appendChild(el);
  while (S.els.toast.children.length > 3) S.els.toast.removeChild(S.els.toast.firstChild);
  window.setTimeout(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 3600);
}

function save() {
  if (!S.storage || !S.run) return;
  const res = S.storage.saveProgress(S.run.snapshot(), S.run.pack.meta.id);
  renderWarn();
  if (!res.ok) toast("存档写入失败，已降级内存态，本局关闭页面后不保留（E-006）", "warn");
}

// ——— 卷首首页与游戏视图切换 ———
function enterGame(fromSave) {
  if (!S.els || !S.run) return;
  S.screen = "game";
  S.homeArmed = false;
  if (S.homeTimer) {
    window.clearTimeout(S.homeTimer);
    S.homeTimer = null;
  }
  if (S.els.toast) S.els.toast.innerHTML = "";
  const finish = () => {
    if (S.screen !== "game") return;
    renderAll();
    if (S.overlay) focusOverlay();
  };
  renderAll();
  ensureAtlas().then(finish, finish);
  if (fromSave) {
    toast(S.run.finished ? "旧册已终：可回看终局，或另起一册" : "已续前缘 · 进度已恢复", "good");
  } else {
    toast("展卷入谱：自幕一启程，每季 5 点族力，倒计时归零即择路", "good");
  }
}

function goHome() {
  if (!S.els || !S.els.home) return;
  S.screen = "home";
  S.homeArmed = false;
  S.homePage = 0;
  if (S.homeTimer) {
    window.clearTimeout(S.homeTimer);
    S.homeTimer = null;
  }
  if (S.els.toast) S.els.toast.innerHTML = "";
  renderHome();
  renderAll();
  document.title = HOME_TITLE;
  S.els.home.scrollTop = 0;
}

function onHomeAction(action) {
  if (action === "enter") {
    S.homeArmed = false;
    enterGame(false);
    return;
  }
  if (action === "continue") {
    S.homeArmed = false;
    enterGame(true);
    return;
  }
  if (action === "restart") {
    if (!S.homeArmed) {
      S.homeArmed = true;
      renderHome();
      if (S.homeTimer) window.clearTimeout(S.homeTimer);
      S.homeTimer = window.setTimeout(() => {
        S.homeArmed = false;
        if (S.screen === "home") renderHome();
      }, 3500);
      return;
    }
    S.homeArmed = false;
    if (S.homeTimer) window.clearTimeout(S.homeTimer);
    resetRunState();
    enterGame(false);
    toast("已另起一册：旧册舍去，自幕一启程", "good");
  }
}

function switchTab(id) {
  if (!TABS.some((t) => t.id === id)) return;
  S.tab = id;
  if (id !== "biannian") {
    S.clearArmed = false;
  }
  renderAll();
}

function adjustDraft(key, delta) {
  const { pack, run } = S;
  if (run.phase !== "planning") return;
  if (!ACTION_ORDER.includes(key)) return;
  const max = pack.max_per_action || 3;
  const budget = pack.budget || 5;
  const cur = run.allocDraft[key] || 0;
  const used = sumAlloc(run.allocDraft);
  const next = cur + delta;
  const meta = (pack.actions || []).find((a) => a.key === key);
  const name = meta ? meta.name : key;
  if (next < 0) return;
  if (next > max) {
    toast(`${name}每季至多 ${max} 点`, "warn");
    return;
  }
  if (delta > 0 && used >= budget) {
    toast(`每季族力仅 ${budget} 点，余量已尽，可先回调他项`, "warn");
    return;
  }
  run.allocDraft[key] = next;
  renderPanel();
  renderSeal();
}

function onSeal() {
  const { run, pack } = S;
  if (!run) return;
  if (run.phase === "ended") {
    restartRun();
    return;
  }
  if (run.phase === "choosing") {
    S.overlay = null;
    S.tab = "zuyi";
    renderAll();
    toast("倒计时已归零：请在族议中择定本幕出路", "good");
    return;
  }
  if (run.phase === "scroll") {
    S.overlay = { type: "scroll" };
    renderOverlay();
    focusOverlay();
    return;
  }
  // planning
  const draft = run.allocDraft || { t: 0, b: 0, o: 0, w: 0 };
  const alloc = { t: draft.t || 0, b: draft.b || 0, o: draft.o || 0, w: draft.w || 0 };
  try {
    validateAlloc(alloc, pack.budget || 5, pack.max_per_action || 3);
  } catch (e) {
    toast(e instanceof GameError ? e.message : String(e), "warn");
    return;
  }
  const prevActIdx = run.actIdx;
  const prevSeason = run.seasonIndex;
  let res;
  try {
    res = run.advance(alloc);
  } catch (e) {
    toast(e instanceof GameError ? e.message : e && e.message ? e.message : String(e), "warn");
    return;
  }
  S.lastNotes = filterNotes(res.notes).slice(1);
  S.lastLabel = `幕${prevActIdx + 1} 第${prevSeason + 1} 季`;
  run.allocDraft = { t: 0, b: 0, o: 0, w: 0 };
  save();

  if (run.phase === "choosing") {
    S.overlay = null;
    S.tab = "zuyi";
    renderAll();
    toast("倒计时归零：本幕出路已现，请在族议择路", "good");
  } else if (run.phase === "scroll") {
    S.overlay = { type: "scroll" };
    renderAll();
    focusOverlay();
  } else {
    renderAll();
    toast(`第 ${run.seasonIndex} / ${run.act.cd} 季已推演 · 倒计时余 ${run.left} 季`, "good");
  }
}

function onPickRoute(routeId) {
  const { run } = S;
  try {
    run.choose(routeId);
  } catch (e) {
    toast(e instanceof GameError ? e.message : String(e), "warn");
    return;
  }
  S.overlay = { type: "scroll" };
  S.mapSig = "";
  save();
  renderAll();
  focusOverlay();
}

function onConclude() {
  const { run, storage } = S;
  if (run.phase !== "scroll") {
    S.overlay = null;
    renderAll();
    return;
  }
  const finishedActIdx = run.actIdx;
  let res;
  try {
    res = run.concludeScroll();
  } catch (e) {
    toast(e instanceof GameError ? e.message : String(e), "warn");
    return;
  }
  S.overlay = null;
  if (run.finished) {
    if (!S.logRecorded) {
      try {
        const r = storage.appendPlayLog(run.playLogEntry());
        if (r && r.ok === false) renderWarn();
      } catch (e) {
        /* 记录失败不阻断 */
      }
      S.logRecorded = true;
    }
    save();
    if (run.outcome === "success") {
      S.overlay = { type: "ending" };
    } else {
      S.overlay = { type: "failed" };
      S.tab = "biannian";
    }
    renderAll();
    focusOverlay();
    return;
  }
  S.lastNotes = [];
  S.mapSig = "";
  S.tab = "neidi";
  save();
  const nextIdx = run.actIdx;
  toast(`幕${nextIdx + 1}已启（${run.act.title}）· 世易损耗：田、商、官、武、丁各 −1`, "good");
  if (S.atlasPeriod !== run.act.period) {
    ensureAtlas().then(() => renderPanel());
  }
  renderAll();
}

function resetRunState() {
  const { run, storage } = S;
  run.reset();
  S.logRecorded = false;
  S.lastNotes = [];
  S.lastLabel = "";
  S.overlay = null;
  S.tab = "neidi";
  S.figView = {};
  S.clearArmed = false;
  S.homeArmed = false;
  S.mapSig = "";
  S.mapPeriod = "";
  storage.clearProgress(run.pack.meta.id);
  save();
}

function restartRun() {
  resetRunState();
  renderAll();
  toast("已自幕一重整旗鼓：族运复归初值", "good");
}

function clearPlayLog() {
  const { storage, els } = S;
  if (!S.clearArmed) {
    S.clearArmed = true;
    renderPanel();
    if (S.clearTimer) window.clearTimeout(S.clearTimer);
    S.clearTimer = window.setTimeout(() => {
      S.clearArmed = false;
      if (S.tab === "biannian") renderPanel();
    }, 3500);
    return;
  }
  S.clearArmed = false;
  if (S.clearTimer) window.clearTimeout(S.clearTimer);
  storage.clearPlayLog();
  renderPanel();
  toast("试玩记录已清空", "good");
}

function onClick(ev) {
  const t = ev.target && ev.target.closest ? ev.target.closest(
    "[data-home-action],[data-home-page-go],[data-surname-page-go],[data-surname-pick],[data-go-home],[data-dock-tab],[data-step],[data-seal-btn],[data-route-pick],[data-overlay-action],[data-figure-flip],[data-open-scroll],[data-restart-run],[data-clear-log]"
  ) : null;
  if (!t) return;
  if (t.hasAttribute("data-home-action")) {
    onHomeAction(t.dataset.homeAction);
    return;
  }
  if (t.hasAttribute("data-home-page-go")) {
    onHomePage(Number(t.dataset.homePageGo));
    return;
  }
  if (t.hasAttribute("data-surname-page-go")) {
    S.surnameWheelAcc = 0;
    turnSurnamePage(t.dataset.surnamePageGo === "prev" ? -1 : 1);
    return;
  }
  if (t.hasAttribute("data-surname-pick")) {
    onPickSurname(t.dataset.surnamePick);
    return;
  }
  if (t.hasAttribute("data-go-home")) {
    goHome();
    return;
  }
  if (t.hasAttribute("data-dock-tab") && !t.hasAttribute("data-step") && t.closest(".dock, .panel")) {
    if (t.closest(".panel") || t.closest(".dock")) {
      switchTab(t.dataset.dockTab);
      return;
    }
  }
  if (t.hasAttribute("data-seal-btn")) {
    onSeal();
    return;
  }
  if (t.hasAttribute("data-step")) {
    adjustDraft(t.dataset.step, Number(t.dataset.delta));
    return;
  }
  if (t.hasAttribute("data-route-pick")) {
    onPickRoute(t.dataset.routePick);
    return;
  }
  if (t.hasAttribute("data-overlay-action")) {
    const action = t.dataset.overlayAction;
    if (action === "conclude") onConclude();
    else if (action === "restart") restartRun();
    else if (action === "to-biannian") {
      S.overlay = null;
      S.tab = "biannian";
      renderAll();
    }
    return;
  }
  if (t.hasAttribute("data-figure-flip")) {
    const id = t.dataset.figureFlip;
    S.figView[id] = S.figView[id] === "back" ? "front" : "back";
    renderPanel();
    return;
  }
  if (t.hasAttribute("data-open-scroll")) {
    S.overlay = { type: "scroll" };
    renderOverlay();
    focusOverlay();
    return;
  }
  if (t.hasAttribute("data-restart-run")) {
    restartRun();
    return;
  }
  if (t.hasAttribute("data-clear-log")) {
    clearPlayLog();
    return;
  }
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
}
