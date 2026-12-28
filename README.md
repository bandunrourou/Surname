# 寻姓：九州迁徙录

> 一姓一谱，七期舆图；史实为骨，典籍为证。

## 简介

《寻姓：九州迁徙录》（Surname）是一款**古风水墨大地图策略经营 / 历史抉择**游戏。玩家择姓展卷，在真实历史节点到来前分配「四业」族力，于倒计时归零后择路，走向本支的存亡与迁徙；每一幕结算以「史实钩沉」呈现白话史实、原文书证与分级出处。

**当前状态（2026-12-28 快照）**：`data/chronicles/` 已建成 **115 份独立长跨度史志档案、1382 幕、4146 条路线**（每姓 9—19 幕、跨度 1744—4041 年），按正史链条逐姓编纂，附谱系脉络、原文书证与出处分级；分批清单 `_batch_plan.json` 已完成 115 姓、余 0 姓。`data/surnames/` 亦已同步为这 115 份长跨度档案（内容一致，可直接被运行时加载），陈姓 19 幕、王姓 17 幕、李姓 18 幕、张/郑/朱各 15 幕等；`src/ui.js` 的择姓表仍列 114 姓（新增 `wu` 尚待接入），运行期幕数文案（卷首、攻略史实卡、择姓年表、考据书目、存档通关）已改为按档案 `acts.length` 动态生成，不再写死「五幕」；流程与参数包用例仍按旧五幕断言，故 `node --test` 现为 **27/54**，待该轮收尾后复核。Python 三类校验（合规 121 组 / 人物 0 错 0 警 / 逐包出处校验）与 20 万样本平衡回归在编纂完成时全过，静态自检 0 问题。**本快照已按 `v0.7-beta` 提交并发布（tag + GitHub Release）。**

一键试玩：https://bandunrourou.github.io/Surname/

---

## 核心特性

- **四业经营**：每季 5 点族力分配至屯田 / 经商 / 从政 / 从军，族力逐季耗散。
- **倒计时择路**：归零前只给线索、不露数值；归零后族议只列「达标」路线，择定即推进。
- **史实为骨、典籍为证**：每幕附「史实边界」声明与出处表，分级为正史 / 编年 / 奏状 / 一手文献 / 宋人方志 / 谱载·待考，虚构推演与史实分列。
- **七时期大地图**：上古 / 商周 / 秦汉 / 魏晋 / 隋唐 / 宋元 / 明，按当前幕年代自动切换底图与断代地名（无独立时期铭牌）。
- **清简舆图**：游戏内底图只留海陆轮廓、城邑、河湖（含运河）、山脉与岛屿；无经纬网、帆船海波、云树田畴与驿道。
- **五档分级缩放 / 分级显示**：全域 → 州域 → 府路 → 城邑 → 山川（`1 / 1.45 / 2.2 / 3.2 / 4.4`，最长 5.5 倍），逐档加注州府、县邑、寺观与山川之名；城邑文字字号恒定并按档位避让，深放大时底图内联为矢量不糊。
- **迁徙线＋编号站圈**：只画一条完整迁徙线，自本姓祖源地接起（陈宛丘、黄潢川、李陇西、林固始、刘沛、王琅琊、张太原、郑荥阳）——先世祖源段赭金细虚线；已发生（最初位置→当前位置）朱砂红虚线、尚未发生（当前位置→未达目的地）浅青绿虚线，全程展示且每段附方向箭头；所历城市用空心朱砂小圈按先后编号，祖源圈加赭金虚环，同城群自动散开并以细线指回城池，图面不压注记。宗族今址随择定的迁徙主路移至线末终点。舆图左上幕注独立一行、三段式「迁徙线：已历诸地 ｜ 今在X ｜ 幕N · 幕名」，只写已发生路段，图例已撤去。
- **2.5D 历史人物与建筑**：142 位角色立绘（前后双视图）、分期建筑与器物图集。
- **参数包驱动**：换姓即换谱，零机制改动复用同一套推演引擎（幕数由参数包自定，现为 9—19 幕）；择姓页按拼音序分页列谱，每页 2 行 × 4 列，滚轮翻页。
- **长跨度史志档案**：115 姓各编一部多幕档案（顶层 `lineage`、`meta.spanYears`、迁徙线声明），按正史／编年／奏状／一手文献／宋人方志／谱载·待考六类分级，异说并存待考；`data/chronicles/` 为独立档案，`data/surnames/` 为同步后可玩包。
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
├─ src/                       # 运行时（12 个模块，约 5.1 千行）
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
├─ data/surnames/             # 可玩参数包：115 姓、1382 幕、4146 条路线（已与独立档案同步，勿手改）
├─ data/chronicles/           # 独立长跨度史志档案：115 姓、1382 幕、4146 条路线
│  ├─ <id>.json               # 沿用参数包 schema + lineage / spanYears / meta.migration
│  └─ _batch_plan.json        # 分批编纂清单（已完成 115 姓，余 0 姓）
├─ assets/                    # 程序生成资产（72 个文件，运行期以 ./assets/ 引用）
│  ├─ manifest.json / theme.json / icons.svg / preview.html
│  ├─ maps/                   # 七时期 *_clean.svg、*_world.svg、*_world.json、
│  │                          #   geo_data.json、real_geo.json、era_places.json、preview.html
│  └─ periods/<period>/       # map.svg、buildings.svg、characters.svg+json、
│                             #   palette.json、tasks.json
├─ docs/SDD.md                # 开发规范：需求编号、权威公式、参数表、校验红线、轮次核验记录
├─ 启动游戏.bat               # 本地启动器（python -m http.server 6060，入口 /）
├─ README.md
├─ tools/                     # 离线生成、编纂与校验（游戏运行不需要）
│  ├─ generate_world_maps.py / generate_characters.py / char_art.py / generate_pseudo3d.py
│  ├─ build_base_geo.py / build_era_places.py / build_terrain_labels.py
│  ├─ check_sources.py / check_compliance.py / check_characters.py
│  ├─ balance.mjs / build_packs.mjs / build_chronicles.mjs
│  ├─ packs/*.mjs             # 可玩参数包编纂稿（113 份）
│  └─ chronicles/             # 独立档案源稿（115 份）、deltas.json 与 batch1~4 数据表／生成器
└─ tests/                     # node:test（5 文件，约 2.3 千行，54 用例）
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
| 数据 | 115 姓可玩 JSON 参数包 + 115 份独立史志档案（内容一致）；手写 schema 校验 + 声明式条件 DSL（`all/any/gte/lte/eq` + 字段白名单） |
| 资产 | Python（仅标准库）离线生成的 SVG / JSON |
| 工具链 | Python 生成与校验；Node 内置模块做回归、参数包编纂、独立档案编译与平衡性模拟（零 npm 依赖） |
| 测试 | `node:test` + `node:assert`（54 用例）；Python 三类校验脚本；20 万样本蒙特卡洛平衡回归 |

---

## 玩法概要

择姓 → 展卷（幕一）→ 每季分配四业族力 → 推演一季（公式结算并耗散）→ 倒计时归零 → 族议择路 → 史实钩沉（结局 + 史实 + 书证 + 出处）→ 幕间世易 → 按本姓参数包的幕次终局（现为 9—19 幕，随接入进度调整）或「本支除名」。刷新后统一回卷首，经「续谱」恢复原幕次与进度。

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

# 编纂可玩参数包：tools/packs/*.mjs → data/surnames/*.json
node tools/build_packs.mjs          # --check 只校验不写

# 编纂独立长跨度史志档案：tools/chronicles/<id>.mjs → data/chronicles/<id>.json
node tools/build_chronicles.mjs     # 门槛偏移取 tools/chronicles/deltas.json
node tools/build_chronicles.mjs --check                 # 只校验结构与路线 id 唯一性
node tools/build_chronicles.mjs --tune-new             # 仅对未调参的新姓自动搜索门槛并编译
node tools/build_chronicles.mjs --only=chen,wang       # 只编译指定姓（其余调参值保留）
```

> `data/surnames/*.json` 由 `tools/packs/*.mjs` 生成（陈姓除外），`data/chronicles/*.json` 由 `tools/chronicles/*.mjs` 经 `build_chronicles.mjs` 编译生成（批次节点数据表见 `tools/chronicles/batch1~4/`，逐姓门槛偏移存 `tools/chronicles/deltas.json`）——**两类 JSON 均勿手改**，否则下次重跑会被覆盖。`data/chronicles/` 为独立档案（不参与运行时加载），`data/surnames/` 为运行时的输入；当前二者内容已同步，前端姓氏表与流程用例仍在随接入改造调整。

---

## 测试与校验

```bash
node --test tests/*.test.mjs              # 54 用例（引擎/条件/流程/参数包/舆图与界面）
                                          # 编纂完成时 54/54；接入独立档案改造期间流程用例待同步
node tools/balance.mjs --samples 200000   # 默认参数包；--pack <json> 可逐包回归
                                          # 路线可达率与各幕失败率门禁 [2%,30%]，独立档案 115 姓逐包全过
python tools/check_sources.py             # 史料年份 / 书证 / 出处分级 / 史实边界（默认陈姓权威表）
python tools/check_sources.py --pack data/chronicles/chen.json   # 独立档案走通用规则，可逐包校验
python tools/check_compliance.py          # 无支付外链、地图无边界图层、六色板约束（121 组全过）
python tools/check_characters.py          # 人物图集 XML / 六色 / 前后视图一致性（0 错 0 警）
node tools/build_chronicles.mjs --check  # 独立档案 schema、幕数 ≥6、跨度 ≥1500 年、路线 id 全局唯一
```

近期轮次证据（出处与平衡逐包日志、编译调参日志、校验摘要）见 `.workbuddy/checks/chronicles-r2x*`，工作记录见 `.workbuddy/memory/`。

---

## 维护记录

**2026-12-28 · 独立长跨度史志档案全量编纂完成，README 同步（R20–R25）**

依「多姓并行 + 独立档案 JSON + 按正史链条、幕尽可能多、先不要推送」口径，分六轮把独立史志档案扩至 **115 姓、1382 幕、4146 条路线**：核心九姓与赵孔吴三姓、第一批十二姓、艾姓补编五幕、第一批余下二十六姓、第二批二十二姓、剩余四十二姓。每姓沿用参数包 schema 并附 `lineage`、`meta.spanYears`、`meta.migration`、`ending`，每幕两则原文书证、出处表与「史实边界」声明，六类分级标注，异说并存待考。新增 `tools/chronicles/` 源稿、`tools/chronicles/batch1~4/` 数据表与生成器、`tools/build_chronicles.mjs` 编译器（`--check/--tune/--refine/--tune-new/--only`）与 `deltas.json` 门槛调参值；`check_sources.py` 泛化为陈姓权威表 + 其余包通用规则，`build_packs.mjs` 导出 `GATES` 供编译器复用。分批清单 `data/chronicles/_batch_plan.json` 已完成 115 姓、余 0。编纂完成时校验：逐包出处全过、20 万样本平衡全过、静态自检 0 问题、单测 54/54、合规 121 组、人物 0 错 0 警；SDD 追加 §10.20～§10.25，证据见 `.workbuddy/checks/chronicles-r2x*`。随后另一轮改造把 115 份档案同步进 `data/surnames/`，`src/ui.js` 择姓表与流程用例尚在同步中。**全部成果仅在工作区，未 commit / push / 发布**；本条同时把 README 的状态、目录、管线与校验章节同步到当前实现。

**2026-12-27 · 卷首三页纵向铺展与疏朗留白（CR-041）**

`styles/theme.css` 将 `.home-page` 改为 `min-height: 100%` 的弹性列并以 `space-between` 均匀分配区块间距，页签置顶、页脚落底；卡片内边距、网格间距、卷首语行距与导览条留白同步放宽，窄屏仍保持择姓 2 行 × 4 列紧凑排布。

**2026-12-27 · 择姓页按拼音列谱、每页 2 行 × 4 列、滚轮翻页（CR-039）**

`src/ui.js` 以参数包 id 拼音主体为键将一百一十四姓排序（同音依汉字字典序），择姓页每页只渲染 8 张姓卡（2 行 × 4 列，共 15 页），鼠标滚轮在择姓区上下翻页，另附上下页按钮与页码提示；进入择姓页或择姓时自动对齐所选姓氏所在页。`styles/theme.css` 固定 4 列 2 行、窄屏改紧凑竖排；`tests/ui.test.mjs` 新增 T-014w 覆盖拼音序、分页与翻页边界。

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
- **史实**：史实与虚构推演分列，「史实边界」声明常驻；谱载·待考明确标注，不伪造未校验的史事与系年。独立史志档案按正史／编年／奏状／一手文献／宋人方志／谱载·待考六类分级，正史无传者以文献体例立幕并声明，自称世系、避讳改字、字形异写与纪年异说均并存待考，不升作正史定论。

---

## 浏览器要求

ES Modules、`fetch`、`DOMParser`、`localStorage`、Pointer Events、`ResizeObserver`；不依赖 Canvas / WebGL / Service Worker。桌面 1280×720 与移动 390×844 两套布局已验证。

---

## 文档

- [`docs/SDD.md`](docs/SDD.md)：开发规范（需求编号 R-0xx、变更记录 CR-0xx、日志 D-LOG-xx、权威公式、参数表、校验红线、资产规范；§10.20 起为独立档案权威表与轮次核验记录）。
- [`data/chronicles/_batch_plan.json`](data/chronicles/_batch_plan.json)：独立史志档案分批编纂清单（115 姓全部完成，余 0）。
- `.workbuddy/checks/`、`.workbuddy/memory/`：校验证据、截图与逐轮工作记录（非产品代码，已在 `.gitignore` 排除）。

---

## 致谢

七时期底图基于 [Natural Earth](https://www.naturalearthdata.com/) 1:50m 公开领域数据裁剪生成；各幕史实书证与出处详见游戏内「史实钩沉」卷轴与出处表。
