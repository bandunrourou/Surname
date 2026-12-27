# 寻姓：九州迁徙录

> 一姓一谱，七期舆图；史实为骨，典籍为证。

《寻姓：九州迁徙录》（Surname）是一款**古风水墨大地图策略经营 / 历史抉择**游戏。玩家择姓展卷，在真实历史节点到来前分配「四业」族力，于倒计时归零后择路，走向本支的存亡与迁徙；每一幕结算以「史实钩沉」呈现白话史实、原文书证与分级出处。

**当前状态**：陈姓「义门五幕」主线闭环完成（周—宋，前 1046—1062，凡二千一百零八年），另有一百一十三姓参数包可展卷复用（共一百一十四姓、一千七百零一条路线）——朱姓「沛国七幕」跨东汉光和元年至明永乐十九年凡一千二百四十三年；陈王李张刘黄林郑八姓已完成「早期祖源幕」重构，各以前置的商周（刘姓为夏代）祖源幕开卷，跨度 1607—3035 年、仍为五幕；余姓各五幕、跨度多逾一千五百年。`node --test` 53 用例全过，三类 Python 校验（合规 121 组 / 人物 0 错 0 警 / 逐包出处校验 79 包全过）全通过，朱姓平衡回归 21/21 路线可达，其余诸姓各 15/15 路线可达。

---

## 核心特性

- **四业经营**：每季 5 点族力分配至屯田 / 经商 / 从政 / 从军，族力逐季耗散。
- **倒计时择路**：归零前只给线索、不露数值；归零后族议只列「达标」路线，择定即推进。
- **史实为骨、典籍为证**：每幕附「史实边界」声明与出处表，分级为正史 / 编年 / 奏状 / 一手文献 / 宋人方志 / 谱载·待考，虚构推演与史实分列。
- **七时期大地图**：上古 / 商周 / 秦汉 / 魏晋 / 隋唐 / 宋元 / 明，按当前幕年代自动切换底图、断代地名与时期铭牌。
- **清简舆图**：游戏内底图只留海陆轮廓、城邑、河湖（含运河）、山脉与岛屿；无经纬网、帆船海波、云树田畴与驿道。
- **五档分级缩放 / 分级显示**：全域 → 州域 → 府路 → 城邑 → 山川（`1 / 1.45 / 2.2 / 3.2 / 4.4`，最长 5.5 倍），逐档加注州府、县邑、寺观与山川之名；城邑文字字号恒定并按档位避让，深放大时底图内联为矢量不糊。
- **迁徙线＋编号站圈**：只画一条完整迁徙线，自本姓祖源地接起（陈宛丘、黄潢川、李陇西、林固始、刘沛、王琅琊、张太原、郑荥阳）——先世一段赭金细虚线，本支随后转朱砂实线；所历城市用空心朱砂小圈按先后编号（①②③…），祖源圈加赭金虚环，同城群自动散开并以细线指回城池，图面不压注记。舆图左上幕注为三段式「迁徙线：祖源地→今在地 ｜ 今在X ｜ 幕N · 幕名」，只写已发生的路段，尚未走到的目的地仅以青绿虚线留在图上。
- **2.5D 历史人物与建筑**：142 位角色立绘（前后双视图）、分期建筑与器物图集。
- **一百一十四姓参数包驱动**：换姓即换谱，零机制改动复用同一套推演引擎（幕次由参数包自定，五幕至七幕皆可）。
- **纯静态、零构建、零第三方依赖**：原生 ES Module + 浏览器运行，无后端、无数据库、无外部网络。

---

## 快速开始

前置：现代浏览器（Chromium / Firefox / Safari / Edge）；托管静态文件需 **Python 3**（游戏运行本身不需要 Python 或 Node）。

**方式一（Windows 一键）**：双击根目录 **`启动游戏.bat`**，脚本探测 Python 3 后执行
`python -m http.server 6060 --bind 127.0.0.1` 并打开 `http://127.0.0.1:6060/`。

**方式二（手动）**：在**项目根目录**执行

```bash
python -m http.server 6060 --bind 127.0.0.1
# 浏览器访问 http://127.0.0.1:6060/
```

> ⚠️ 两条硬性要求
> 1. **必须 HTTP 访问**，不能直接双击根目录 `index.html`（`file://` 下浏览器禁止加载 ES Module）。
> 2. **必须托管项目根目录**——页面以 `./assets/` 引用七时期底图、断代地名与人物图集，站点根即游戏根。

同一服务下的离线预览页：

- 七时期大地图总图（带注记）：`/assets/maps/preview.html`
- 人物图鉴：`/assets/periods/characters_preview.html`
- 2.5D 建筑与示意舆图：`/assets/preview.html`

---

## 部署

源码即产物，可直接部署到任意静态托管（Nginx、对象存储 / CDN、GitHub Pages 等）：

- **站点根 = 项目根**，入口即根目录 `index.html`（GitHub Pages 选 `main` 分支 `/ (root)` 后，仓库地址即游戏地址）。
- `index.html`、`src/`、`styles/`、`data/`、`assets/` 同级放在根目录，全部走 `./` 相对路径，可挂在任意子路径下。
- MIME：`.js → text/javascript`、`.svg → image/svg+xml`、`.json → application/json`。
- 无后端、无鉴权、无数据库；存档只写浏览器 `localStorage`（不可用时自动降级为内存态）。

### GitHub Pages

仓库 `bandunrourou/Surname` 已按「根目录发布」整理：`Settings → Pages → Source: GitHub Actions`（仓库内 `.github/workflows/pages.yml` 负责打包根目录并发布；若改回分支模式则选 `main` / `(root)`，`.nojekyll` 已就位以免带下划线的资产被 Jekyll 过滤）。访问

```
https://bandunrourou.github.io/Surname/
```

即直接开卷（根目录 `index.html` 为入口）。之后每次 `git push` 到 `main`，工作流约 1 分钟内自动重建。

---

## 目录结构

```
寻姓：九州迁徙录/
├─ index.html                 # 单页入口（站点根 = 游戏根，GitHub Pages 直接用仓库地址进入）
├─ .nojekyll                  # 关闭 GitHub Pages 的 Jekyll 处理，按原样发布
├─ package.json               # 仅声明 "type": "module"
├─ styles/theme.css           # 全局样式（六色板、双视口响应式）
├─ src/                       # 运行时（12 个模块，约 4.8 千行）
│  ├─ ui.js                   # 界面层：卷首/HUD/内政/族议/考据/编年/卷轴/存档/事件委托
│  ├─ map.js                  # 舆图：投影/缩放平移/分级显示/迁徙线与站圈/标签避让/人物立绘
│  ├─ engine.js               # 状态机与季度推演（纯函数）
│  ├─ run.js                  # 回合流程控制器 Run（阶段机/快照/恢复）
│  ├─ gates.js                # 条件 DSL 与门槛/路线判定（纯函数）
│  ├─ history.js              # 史实钩沉/书目/考据/终局渲染
│  ├─ pack.js                 # 参数包加载与 schema 校验
│  ├─ storage.js              # localStorage 存档（内存降级）
│  ├─ errors.js               # 统一错误码 E-001~E-006
│  ├─ terrain_labels.js       # 山川河湖分级注记（构建产物）
│  ├─ era_places.js           # 断代地名（构建产物）
│  └─ world_cities.js         # 域外古城（构建产物）
├─ data/surnames/             # 一百一十四姓参数包 chen、wang、li、zhang、liu、huang、lin、zheng、zhu、wu2、wu31、wu32、wu1、wu4、sa、yan、shao、chai、cao、zhao、ma、hou、niu、mou、mu、ximen、zhuge、ouyang、feng、wei、wei2、han、yang、liu2、ai，及 xu sun hu guo he luo gao liang xie song tang xu2 deng peng zeng xiao tian dong pan yuan cai yu jiang ye yu2 du su cheng ding lv lu ren yao shen zhong jiang2 cui tan fan lu2 wang2 liao shi jin wei3 jia xia fu fang bai zou xiong meng qin qiu jiang3 yin xue yan2 duan lei long li2 shi2 tao he2 mao hao gu gong wan qin2 yan3 qian dai mo kong xiang chang 等
├─ assets/                    # 程序生成资产（72 个文件，运行期以 ./assets/ 引用）
│  ├─ manifest.json / theme.json / icons.svg / preview.html
│  ├─ maps/                   # 七时期 *_clean.svg、*_world.svg、*_world.json、
│  │                          #   geo_data.json、real_geo.json、era_places.json、preview.html
│  └─ periods/<period>/       # map.svg、buildings.svg、characters.svg+json、
│                             #   palette.json、tasks.json
├─ docs/SDD.md                # 开发规范：需求编号、权威公式、参数表、校验红线
├─ 启动游戏.bat               # 本地启动器（python -m http.server 6060，入口 /）
├─ README.md
├─ tools/                     # 离线生成与校验（游戏运行不需要）
│  ├─ generate_world_maps.py / generate_characters.py / char_art.py / generate_pseudo3d.py
│  ├─ build_base_geo.py / build_era_places.py / build_terrain_labels.py
│  ├─ check_sources.py / check_compliance.py / check_characters.py
│  ├─ balance.mjs / build_packs.mjs
│  └─ packs/*.mjs             # 王李张刘黄林郑朱 编纂稿
└─ tests/                     # node:test（5 文件，约 2.2 千行）
   └─ engine / gates / flow / pack / ui .test.mjs
```

`<period>`：`shanggu` 上古、`shangzhou` 商周、`qinhan` 秦汉、`weijin` 魏晋、`suitang` 隋唐、`songyuan` 宋元、`ming` 明。

---

## 资产职责边界（改动前必读）

大地图资产分三类，**删改前请先确认没有下游读取**：

| 资产 | 角色 | 读取方 |
|---|---|---|
| `maps/<p>_clean.svg` | **游戏内唯一底图**（无字，运行时内联为矢量） | `map.js` `cleanMapHref()` → `hydrateMapBase()` |
| `maps/<p>_world.svg` | 带注记的参考总图，**运行时不加载** | `assets/maps/preview.html`、`tests/ui.test.mjs`、`check_compliance.py` |
| `maps/<p>_world.json` | 同期实体目录（坐标、图层、出处） | `tests/ui.test.mjs`、`check_compliance.py`；`generate_world_maps.py` 产出 |
| `maps/geo_data.json` | 投影参数与地理共享底库 | `map.js`（常量同源）、`build_terrain_labels.py`、`build_era_places.py` |
| `maps/real_geo.json` | Natural Earth 1:50m 裁剪简化结果 | `generate_world_maps.py`；`build_base_geo.py` 产出 |
| `maps/era_places.json` | 121 处断代地名权威库 | `build_era_places.py` → `src/era_places.js` |
| `theme.json` | 六色板权威定义 | `generate_world_maps.py`、`generate_pseudo3d.py`、`char_art.py`、`check_compliance.py`、`check_characters.py` |
| `manifest.json` | 资产总目录（时期 / 世界图 / 人物） | `generate_characters.py`、`generate_pseudo3d.py`、`check_characters.py` |
| `periods/<p>/characters.svg` + `.json` | 人物图集与图集元数据 | 运行时 `map.js` `loadAtlas()` |
| `periods/<p>/map.svg`、`buildings.svg` | 2.5D 示意舆图与建筑图集 | `assets/preview.html`（预览页） |
| `periods/<p>/palette.json`、`characters.json` | 分期色板与人物元数据 | `check_compliance.py` / 运行时裁切 |
| `periods/<p>/tasks.json` | 五幕任务模板设计稿 | 无代码读取；SDD §10.6 列为必需资产，供编纂校对 |
| `icons.svg` | 全局四业 / 宗族图标样张 | 无代码读取；manifest 登记的设计参考 |

---

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | 原生 ES Module，无框架、无构建；DOM + 内联 SVG 字符串渲染；`localStorage` 存档 |
| 数据 | 一百一十四姓 JSON 参数包 + 手写 schema 校验 + 声明式条件 DSL（`all/any/gte/lte/eq` + 字段白名单） |
| 资产 | Python（仅标准库）离线生成的 SVG / JSON |
| 工具链 | Python 生成与校验；Node 内置模块做回归与参数包编纂 |
| 测试 | `node:test` + `node:assert`（53 用例）；Python 三类校验脚本 |

---

## 玩法概要

择姓 → 展卷（幕一）→ 每季分配四业族力 → 推演一季（公式结算并耗散）→ 倒计时归零 → 族议择路 → 史实钩沉（结局 + 史实 + 书证 + 出处）→ 幕间世易 → 按本姓幕次终局（一百一十四姓中朱姓七幕，余姓五幕）或「本支除名」。刷新后统一回卷首，经「续谱」恢复原幕次与进度。

---

## 数据与资产管线

资产与参数包已随仓库提供，仅在需要重建内容时执行：

```bash
# 生成资产（Python，仅标准库）
python tools/generate_world_maps.py    # 七时期大地图（_world.svg / _clean.svg / _world.json）
python tools/generate_characters.py    # 七时期人物精灵表与 roster
python tools/generate_pseudo3d.py      # 七时期 2.5D 建筑与示意舆图
python tools/build_base_geo.py         # 裁剪简化 Natural Earth 公开领域底图
python tools/build_era_places.py       # 编撰断代地名与域外古城
python tools/build_terrain_labels.py   # 汇总山川河湖分级注记 → src/terrain_labels.js

# 编纂一百一十四姓参数包：tools/packs/*.mjs → data/surnames/*.json
node tools/build_packs.mjs
```

> `data/surnames/*.json` 由 `tools/packs/*.mjs` 生成（陈姓除外），**勿手改 JSON**，否则下次重跑会被覆盖。

---

## 测试与校验

```bash
node --test tests/*.test.mjs          # 53 用例全过（引擎/条件/流程/参数包/舆图与界面）
node tools/balance.mjs --samples 200000  # 平衡回归：路线可达率与失败率（朱姓 21/21，其余诸姓各 15/15 可达，各幕失败率在 [2%,30%] 内）
python tools/check_sources.py         # 史料年份 / 书证 / 出处分级 / 史实边界（默认陈姓 5 幕；--pack data/surnames/<id>.json 可逐包校验，七幕包与五幕包通用）
python tools/check_compliance.py      # 无支付外链、地图无边界图层、六色板约束（16 组全过）
python tools/check_characters.py      # 人物图集 XML / 六色 / 前后视图一致性（0 错 0 警）
```

---

## 维护记录

**2026-12-27 · 八姓前置早期祖源幕，史事跨度逾一千五百年（R-043）**

陈、王、李、张、刘、黄、林、郑八姓各前置一幕先秦（刘姓为夏代）祖源幕，原幕一顺延为幕二、原幕二删除，幕数仍为五幕：陈 前 1046 宛丘受封（2108 年，周—宋）、王 前 550 太子晋谏（1679 年）、李 前 571 苦县立言（1797 年）、张 前 328 咸阳连横（1607 年）、刘 约前 1800 豢龙受氏（3035 年）、黄 前 648 黄国不祀（2310 年）、林 前 1046 长林受姓（2610 年）、郑 前 806 桓公受封（2468 年）。`PLACE_COORDS` 与断代地名同期新增 宛丘、苦县、鲁山、长林、华县、咸阳、潢川等站，故幕一即载商周写实底图与「先世祖源」站圈，迁至幕二起换宋元／秦汉等相应底图；年表头支持公元前年份（如「周—宋 前1046—1062」）。测试 53/53、合规 121 组、人物 0 错 0 警、八包出处各 5 幕全过、八包平衡各 15/15 可达。

**2026-12-27 · 扁平化到仓库根，直发 GitHub Pages（R-038）**

原 `web/` 目录整体上移一级：`index.html`、`package.json`、`styles/`、`src/`、`data/` 与 `assets/` 同级放在仓库根，URL 由 `/web/` 变为 `/`。运行期资产基址随之从 `../assets/` 改为 `./assets/`（`ASSET_BASE`、`map.js` 三处默认参数），`tests/`、`tools/*.mjs`、`tools/*.py`（含 `check_compliance.py` 的 `WEB` 根常量与 `check_sources.py` 默认包路径）、`启动游戏.bat`、README、SDD 全部改为根相对路径；新增 `.nojekyll`。测试 53/53、合规 15 组、人物 0 错 0 警、出处 5 幕全过。

**2026-12-27 · 幕注改三段式（R-037）**

`map.js` 的 `mapCaption()` 统一输出 `迁徙线：<先世祖源→今在地> ｜ 今在X ｜ 幕N · 幕名`：只列已发生路段，未发生的目的地不再入文字（图上仍以青绿虚线提示），也不再写「已发生／未发生」与线型说明。`tests/ui.test.mjs` T-014u 改判、新增 T-014v（一百一十四姓逐幕严格比对幕注整串），`node --test` 53 用例全过。

**2026-12-27 · 全项目代码审核（R-036）**

移除（均为 0 引用 / 0 命中）：

- `src/engine.js` 的 `stateSummary()`——择姓页改造后已无调用方。
- `src/ui.js` 对 `worldMapHref` 的无效导入（运行时底图一律走 `cleanMapHref`）。
- `styles/theme.css` 失效规则：`.res-pill.is-bump` 与 `@keyframes bump`、`.route-cond`（3 行）、`.route-hint`、`.log-alloc`、`.map-bird`（将 `.map-hill-mark, .map-bird` 拆为单条）。
- `tools/__pycache__/`（94 KB 字节码缓存；`.gitignore` 已覆盖 `__pycache__/` 与 `*.pyc`）。

复核结论（保留，附理由）：

- 无死函数、无未使用导入、无孤立资产；每个 `assets/` 文件都能追到读取方（见「资产职责边界」）。
- `periods/*/tasks.json` 与 `icons.svg` 虽无代码读取，但属 SDD §10.6 登记的设计参考资产，保留。
- `.workbuddy/`（校准证据与验收截图）、`.codeartsdoer/`、`.security/` 为工具目录，已在 `.gitignore` 排除，不属产品代码。

---

## 合规与史实边界

- **地图**：不绘行政边界、国界、历史疆界与争议地区界线；地图 SVG 带 `data-compliance="no-borders"` 与声明 `desc`。
- **内容**：无支付 / 内购 / 外部网络 / WebSocket / XHR，仅本地同源加载；样式只用六色板及其透明度派生。
- **史实**：史实与虚构推演分列，「史实边界」声明常驻；谱载·待考明确标注，不伪造未校验的史事与系年。

---

## 浏览器要求

ES Modules、`fetch`、`DOMParser`、`localStorage`、Pointer Events、`ResizeObserver`；不依赖 Canvas / WebGL / Service Worker。桌面 1280×720 与移动 390×844 两套布局已验证。

---

## 文档

- [`docs/SDD.md`](docs/SDD.md)：开发规范（需求编号 R-0xx、变更记录 CR-0xx、日志 D-LOG-xx、权威公式、参数表、校验红线、资产规范）。

---

## 致谢

七时期底图基于 [Natural Earth](https://www.naturalearthdata.com/) 1:50m 公开领域数据裁剪生成；各幕史实书证与出处详见游戏内「史实钩沉」卷轴与出处表。
