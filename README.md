# 寻姓：九州迁徙录

> 一姓一谱，七期舆图；史实为骨，典籍为证。

《寻姓：九州迁徙录》（Xunxing: Jiuzhou Migration Records）是一款**古风水墨大地图策略经营 / 历史抉择**游戏。玩家择姓展卷，在真实历史节点到来前分配「四业」族力、于倒计时归零后择路，走向本支的存亡与迁徙；每一幕结算均以「史实钩沉」呈现白话史实、原文书证与分级出处。

本仓库为**验证版 P0 闭环**：以「陈姓 · 义门五幕」为主线，另有王、李、张、刘、黄、林、郑七姓参数包可展卷复用。

---

## 核心特性

- **四业经营**：每季 5 点族力分配至屯田 / 经商 / 从政 / 从军，族力维护逐季耗散。
- **倒计时择路**：归零前只给线索、不露数值；归零后族议中仅呈现「达标」路线，择定即推进。
- **史实为骨、典籍为证**：每幕附「史实边界」声明与出处表，出处分级为 正史 / 编年 / 奏状 / 一手文献 / 宋人方志 / 谱载·待考，虚构推演与史实分列。
- **七时期真实地理大地图**：上古 / 商周 / 秦汉 / 魏晋 / 隋唐 / 宋元 / 明，按当前幕年代自动切换底图、断代地名与时期铭牌。
- **2.5D 历史人物与建筑**：142 位角色立绘（前后双视图）、分期建筑与器物，随剧情出场。
- **八姓参数包驱动**：换姓即换谱，零机制改动复用同一套推演引擎。
- **纯静态、零构建、零第三方依赖**：原生 ES Module + 浏览器运行，无后端、无数据库、无外部网络。

---

## 快速开始

### 前置条件
- 一台现代浏览器（Chromium / Firefox / Safari / Edge）。
- 启动静态服务需要 **Python 3**（仅用于托管文件；游戏运行本身不需要 Python 或 Node）。

### 方式一：一键启动（Windows）
双击项目根目录的 **`启动游戏.bat`**：脚本会自动探测 Python 3，在项目根目录启动
`python -m http.server 6060 --bind 127.0.0.1`，并打开 `http://127.0.0.1:6060/web/`。
关闭弹出的 “Xunxing Local Server” 窗口即可停止服务。

### 方式二：手动启动
在**项目根目录**执行：

```bash
python -m http.server 6060 --bind 127.0.0.1
# 浏览器访问 http://127.0.0.1:6060/web/
```

> ⚠️ 两条硬性要求：
> 1. **必须通过 HTTP 访问，不能直接双击 `web/index.html`（`file://`）**——页面使用原生 ES Module，浏览器禁止本地文件加载模块。
> 2. **必须托管「项目根目录」，而不是 `web/`**——页面通过 `../assets/` 引用七时期地图、断代地名与人物图集。

### 其他预览页（同一服务）
- 七时期大地图预览：`http://127.0.0.1:6060/assets/maps/preview.html`
- 人物图鉴：`http://127.0.0.1:6060/assets/periods/characters_preview.html`
- 2.5D 建筑总览：`http://127.0.0.1:6060/assets/preview.html`

---

## 部署

本项目无需构建，源码即产物，可部署到**任意静态托管**（Nginx、对象存储 / OSS、CDN、GitHub Pages 等）：

- **站点根 = 项目根**，对外入口为 `/web/`（即 `/web/index.html`）。
- **保持 `web/` 与 `assets/` 同级相对结构**，其余相对路径（`./src`、`./styles`、`../assets`）无需改动，可部署于任意子路径。
- 需返回正确 MIME：`.js → text/javascript`、`.svg → image/svg+xml`、`.json → application/json`。
- 无后端 / 鉴权 / 数据库；存档写入浏览器 `localStorage`（仅存在用户本地，不落服务器；不可用时自动降级为内存态）。

---

## 目录结构

```
寻姓：九州迁徙录/
├─ 启动游戏.bat              # 一键本地启动器（python -m http.server 6060）
├─ README.md
├─ docs/
│  └─ SDD.md                 # 开发规范：权威公式、参数表、校验红线
├─ web/                      # 前端（纯静态，站点入口在 /web/）
│  ├─ index.html             # 单页入口（原生 ES Module）
│  ├─ package.json           # 仅声明 "type": "module"
│  ├─ styles/theme.css       # 全局样式（六色板、双视口响应式）
│  ├─ src/                   # 运行时代码
│  │  ├─ ui.js               # 界面层：卷首/HUD/内政/族议/考据/编年/卷轴/存档接入/事件委托
│  │  ├─ map.js              # 舆图：经纬投影/缩放平移/迁徙线/标签避让/人物立绘
│  │  ├─ engine.js           # 状态机与季度推演（纯函数）
│  │  ├─ run.js              # 回合流程控制器 Run（阶段机/快照/恢复）
│  │  ├─ gates.js            # 条件 DSL 与门槛/路线判定（纯函数）
│  │  ├─ history.js          # 史实钩沉/书目/考据/终局渲染
│  │  ├─ pack.js             # 参数包加载与 schema 校验
│  │  ├─ storage.js          # localStorage 存档（内存降级）
│  │  ├─ errors.js           # 统一错误码 E-001~E-006
│  │  ├─ era_places.js       # 断代地名数据（构建产物）
│  │  └─ world_cities.js     # 域外古城数据（构建产物）
│  └─ data/surnames/         # 八姓参数包：chen/li/wang/zhang/liu/huang/lin/zheng.json
├─ assets/                   # 程序生成资产（地图/人物/建筑/色板）
│  ├─ manifest.json / theme.json / icons.svg / preview.html
│  ├─ maps/                  # 七时期大地图：*_world.svg、*_clean.svg、*_world.json、
│  │                         #   geo_data.json、real_geo.json、era_places.json、preview.html
│  └─ periods/<period>/      # 各时期 map.svg、buildings.svg、characters.svg+json、
│                            #   palette.json、tasks.json
├─ tools/                    # 离线生成与校验（游戏运行不需要）
│  ├─ generate_world_maps.py / generate_characters.py / char_art.py / generate_pseudo3d.py
│  ├─ build_base_geo.py / build_era_places.py
│  ├─ check_sources.py / check_compliance.py / check_characters.py
│  ├─ balance.mjs / build_packs.mjs
│  └─ packs/*.mjs            # 王李张刘黄林郑 编纂稿
└─ tests/                    # node:test 测试
   ├─ engine.test.mjs / gates.test.mjs / flow.test.mjs / pack.test.mjs / ui.test.mjs
```

`<period>` 取值：`shanggu`（上古）、`shangzhou`（商周）、`qinhan`（秦汉）、`weijin`（魏晋）、`suitang`（隋唐）、`songyuan`（宋元）、`ming`（明）。

---

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | 原生 ES Module，无框架、无构建；DOM + 内联 SVG 字符串渲染；`localStorage` 存档 |
| 数据 | 八姓 JSON 参数包 + 手写 schema 校验 + 声明式条件 DSL（仅 `all/any/gte/lte/eq` + 字段白名单） |
| 资产 | Python 脚本离线生成的 SVG / JSON（七时期地图、人物图集、建筑） |
| 工具链 | Python（仅标准库）生成 + 校验；Node（内置模块）回归与编纂 |
| 测试 | `node:test` + `node:assert`；Python 校验脚本 |

游戏运行时**不依赖 Node 或 Python**，仅需浏览器；服务端只需任意静态文件托管。

---

## 玩法概要

择姓 → 展卷（进入幕一）→ 每季分配四业族力 → 推演一季（数值按公式结算并耗散）→ 倒计时归零 → 族议择路 → 史实钩沉（本支结局 + 史实 + 书证 + 出处）→ 幕间世易 → 五幕终局或「本支除名」。刷新后统一回卷首，经「续谱」恢复原幕次与进度。

---

## 数据与资产管线

> 资产与参数包已随仓库提供；仅在需要重建内容时执行。

```bash
# 生成资产（Python，仅标准库）
python tools/generate_world_maps.py    # 七时期真实历史大地图
python tools/generate_characters.py    # 七时期人物精灵表与 roster
python tools/generate_pseudo3d.py      # 七时期 2.5D 建筑与示意舆图
python tools/build_base_geo.py         # 裁剪简化 Natural Earth 公开领域底图
python tools/build_era_places.py       # 编撰断代地名与域外古城

# 编纂八姓参数包：tools/packs/*.mjs → web/data/surnames/*.json
node tools/build_packs.mjs
```

---

## 测试与校验

```bash
# 单元 / 流程 / 界面纯函数测试（node:test，无需第三方框架）
node --test tests/*.test.mjs

# 平衡回归：路线可达率与各幕失败率
node tools/balance.mjs --samples 200000

# 内容与合规校验
python tools/check_sources.py      # 史料年份/书证/出处分级/史实边界
python tools/check_compliance.py   # 无支付外链、地图无边界图层、六色板约束
python tools/check_characters.py   # 人物图集 XML/六色/前后视图一致性
```

---

## 合规与史实边界

- **地图**：不绘行政边界、国界、历史疆界与争议地区界线；地图 SVG 带 `data-compliance="no-borders"` 及声明 `desc`。
- **内容**：无支付 / 内购 / 外部网络 / WebSocket / XHR，仅本地同源加载；样式仅用六色板及其透明度派生。
- **史实**：史实与虚构推演分列，「史实边界」声明与出处分级常驻；谱载·待考内容明确标注，不伪造未校验的史事与系年。

---

## 浏览器要求

ES Modules、`fetch`、`DOMParser`、`localStorage`、Pointer Events、`ResizeObserver`；不依赖 Canvas / WebGL / Service Worker。现代桌面与移动端 Chromium / Firefox / Safari 均可运行（桌面 1280×720 与移动 390×844 两套布局已验证）。

---

## 文档

- [`docs/SDD.md`](docs/SDD.md)：开发规范（需求编号、权威推演公式、参数表、校验红线、资产规范）。

---

## 致谢

七时期底图基于 [Natural Earth](https://www.naturalearthdata.com/) 1:50m 公开领域数据裁剪生成；各幕史实书证与出处详见游戏内「史实钩沉」卷轴与出处表。
