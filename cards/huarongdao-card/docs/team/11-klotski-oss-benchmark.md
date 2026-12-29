# 11 · Klotski / 华容道开源选型与阵型数据核查（专项调研）

> 背景：第二款兴趣卡由「数字拼图 15-puzzle」**变更为经典华容道 Klotski（4 列 × 5 行；曹操 2×2、横关羽 2×1、四竖将 1×2、四兵 1×1）**。本文为 HTML 预览闸门阶段的**只读开源调研**，不写业务代码；`src/`、`opencard/` 未做任何修改，旧 `src/lib/puzzle/` 文件按主控要求保留。
> 核查日期：**2026-12-29（UTC+8）**。GitHub 字段为 API 返回的 UTC 时间；star/issues 为查询时快照。GitHub core REST 当时共享 IP 限流（`remaining=0`），元数据改用 **Search API（`q=repo:owner/name`、`search/issues`）+ raw 文件 + npm/GitLab registry** 交叉核实，口径与 10 号文档一致。
> 许可证口径：`None` = GitHub 未检测到 LICENSE 文件，默认「保留所有权利」，**不可复制代码**；MIT/BSD-2-Clause 可在保留声明前提下借鉴。

---

## 1. 结论摘要（先看这里）

1. **最优路线：离线预计算关卡与提示表 + 轻量自研纯 TS 运行时 + 形状规范化状态编码**；不直接引入 npm 包、不复制无 license 仓库代码。经典 4×5 阵型集合固定、最优解已被多个独立实现交叉验证（横刀立马 **81 步**为 combined-move 口径），适合在开发机离线跑求解器生成 `levels.ts`/提示表固化进包，端上只做移动判定、渲染与按表提示。
2. **求解器算法成熟且轻量**：单格移动用 BFS 即可覆盖横刀立马级局面（穷举可达配置约 **25,955** 个，Python 实现约 9 秒跑完）；若按经典「同一棋子连续滑动（可拐弯）计 1 步」的 combined-move 口径，应使用 **0-1 BFS / Dijkstra + Bucket Queue**（同块连续移动代价 0、换块代价 1），并把「上一次移动的块」纳入状态键。
3. **状态规范化按形状/类型去重**：四兵（1×1）互换、四竖将（1×2）互换在棋盘上完全等价，编码时用格子类型字符（或按 shape 映射的 Zobrist 类型）即可天然合并；**按块实例/名字去重只会让状态数膨胀（约多乘 \(4!\times4!\) 排列因子），不改变最优步数结果**；但错误合并不同形状（横/竖将、曹操与普通块）会得到错误解。镜像去重仅在左右对称的出口布局下安全。
4. **端约束决定交互与求解边界**：OpenCard 卡面仅 `onClick`、禁拖拽/手势/滚动、无 Web Worker 保证、零存储，**卡面不放求解器**（固定迷你局 + 唯一 CTA）；落地页 Taro 可跑纯 TS，但构建链禁装包，且同步求解必须有超时/分片/预计算降级。参考项目的 pointer 拖拽、方向键、浏览器存储写法**均不能照搬**。
5. **阵型命名与坐标存在版本差异，禁止凭名字直接抄坐标**：开源数据里是「并分三路」（非「兵分三路」）、「兵临曹营」（未找到「兵临城下」）、「五将逼宫」（未找到「五虎拦路」），「层层设防」有 I/II 两个不同坐标变体；坐标顺序也有 `[row,col]` 与 `[col,row]` 两套。任务书点名但未在已核实开源数据中出现的阵名，需主控向策划核对后再固化。

### 1.1 候选总表（8 个 GitHub + 1 个 GitLab）

| # | 仓库 | Star/Fork/Issues | 语言 | License | 最近 push（UTC） | 定位 | 结论 |
|---|---|---:|---|---|---|---|---|
| K1 | [jeantimex/klotski](https://github.com/jeantimex/klotski) | 51/14/16（开放 issue 2） | JavaScript | **MIT** | 2026-07-10 | JS 求解引擎 + 40 经典阵数据 + Zobrist/0-1 BFS | **首选参考（数据+算法）**，不整包引 |
| K2 | [EdwardMo31/klotski](https://github.com/EdwardMo31/klotski) | 0/0/0 | HTML/JS | **MIT** | 2026-06-13 | 单文件 19 关网页版 + 内嵌 BFS + 拖拽 | 坐标/交互对照，不抄交互与存储 |
| K3 | [aschmied/klotski-solver](https://github.com/aschmied/klotski-solver) | 15/6/0 | Python | **BSD-2-Clause** | 2019-10-06 | BFS 穷举，25,955 可达状态 | 状态空间/计步口径佐证 |
| K4 | [packjpg/solveKlotski](https://github.com/packjpg/solveKlotski) | 9/0/0 | C++ | **BSD-2-Clause**（README 另称任意使用） | 2016-01-20 | 可视化逐步求解（PGM 输出） | 仅思路参考 |
| K5 | [echoparallax/SbpUtilities](https://github.com/echoparallax/SbpUtilities) | 7/1/0 | C# | **无** | 2020-06-15 | 滑块谜题求解/生成/搜索工具集 | 无 license，不复制 |
| K6 | [av1m/sliding-block-puzzles](https://github.com/av1m/sliding-block-puzzles) | 4/2/2 | Python | **MIT** | 2024-04-17 | **实为数字推盘 8/15-puzzle**（A*/IDA*/曼哈顿） | 仅搜索算法背景，非 Klotski |
| K7 | [BL4Z23/SlideBench](https://github.com/BL4Z23/SlideBench) | 3/0/0 | Python | **无** | 2026-11-14 | Unblock Me 6×6 单向块，BFS/A*/IDA* vs ML | 编码/基准参考，不复制 |
| K8 | [inanakmugan/gate-rush](https://github.com/inanakmugan/gate-rush) | 2/0/0 | C# | **无** | 2026-12-24 | Unity WebGL，无引擎规则核心 + 每关校验 + 4100+ 测试 | 工程测试思路参考 |
| G1 | [gitlab.com/cgrand221/klotski](https://gitlab.com/cgrand221/klotski) | 1★/0 fork | TypeScript | **无 LICENSE 文件** | 2026-12-09（最近提交） | TS+Web Worker 精确求解、0-1 BFS、40 阵 JSON、提示 | 工程范式参考，不复制代码 |

> npm 补充：[`klotski`](https://www.npmjs.com/package/klotski)@4.0.0（2026-07-09 发布，周下载约 158，**MIT**，对应 K1），`main: src/klotski.js`、无类型声明、运行时依赖 `inquirer@^7`（CLI 交互库，端上无用且增包体）。可作离线求解脚本对照，**不建议进 Taro/OpenCard 包**。

---

## 2. 重点仓库核查

### K1 · jeantimex/klotski（JavaScript，MIT，51★）

- 元数据：https://github.com/jeantimex/klotski ；创建 2017-08-08，最近 `pushed_at` **2026-07-10T…Z**（npm 4.0.0 于 2026-07-09 发布，属近期维护），约 1.7 MB，默认分支 `master`；GitHub Search Issues 口径开放 issue 2 个：**#34「The optimal solution is not always provided」（2020-11-07）**、**#33「The board box is drawn incorrectly. (bug in dist/index.js)」（2020-11-07）**，均为旧 issue，引用其结论时需注明时间。
- 算法（README + `src/klotski.js` 核实）：
  - **BFS** 枚举所有块的合法移动并去重；**Zobrist hashing** 把盘面哈希更新降到 O(1)（`getZobristHashUpdate`），哈希按格子的**形状类型**取值（`getType(types, shape)` 以 `"rows-cols"` 为 key，同形状块同类型），天然完成形状规范化；
  - **镜像状态去重**（`getMirrorZobristHash`，左右翻转哈希 O(1) 计算）；
  - 新版按经典计步采用 **Dijkstra + Bucket Queue（Dial 实现）** 处理 0/1 边权：换块代价 1、继续移动同一块代价 0；状态键 = 盘面哈希 **+ 上一次移动块索引**（`State Key = Board Hash + Last Moved Block Index`），因为下一步代价依赖「是否同一块连续移动」；
  - README 给出 40 个经典阵的 benchmark（Node v20.18.0 / macOS，单机数据）：横刀立马 **81 moves / 51.3ms**、指挥若定 70、将拥曹营 72、齐头并进 60、并分三路 73、层层设防 I 102（55.3ms）/ II 120（72.5ms）、兵临曹营 34、五将逼宫 36、峰回路转 138、走投无路 no solution。
- 数据：`src/hrd-games.json`（**raw URL 已实测 200**：`https://raw.githubusercontent.com/jeantimex/klotski/master/src/hrd-games.json`，40 项，字段 `name/blocks`，块为 `{shape:[rows,cols], position:[row,col]}`，顶层另有 `boardSize:[5,4]`、`escapePoint:[3,1]` 的用法示例）。
- 适配性：MIT 允许借鉴与复制（需保留版权声明）；但其为 Node/浏览器 CommonJS 工程、含 CLI 依赖与历史 issue，**不整包引入**；数据与算法思路可作为离线预计算的首要对照。

### K2 · EdwardMo31/klotski（单文件 HTML，MIT，0★）

- 元数据：https://github.com/EdwardMo31/klotski ；2026-06-13 创建并推送（同日，之后无更新），23 KB，`index.html` 27 KB，MIT；程序员客栈 2026-10 有项目介绍（称 19 关、BFS 演示、提示/撤销/计时），但 GitHub 实际 star 为 0，热度以 API 为准。
- 实现要点（已读全文）：
  - 19 关内嵌 `LEVELS`，坐标为 `pieces:[["C",c,r], ...]`，即 **`[col,row]` 顺序**（与 K1 的 `[row,col]` 相反）；类型 `C=2×2 曹操、H=2×1 横关羽、V=1×2 竖将、S=1×1 兵`；`EXIT={col:1,row:3}`（曹操左上角到 (1,3) 即占底部中央两格）。
  - 求解器 `encodeGrid` 把 20 格编码成类型字符字符串（**同类型块不区分 id，即形状规范化**），BFS 枚举每块四方向 × 连续滑动距离，`meta` Map 存父状态重建路径；提示取解的第一步；胜利判定为底部两格均为 `C`。
  - 交互为 **pointer 拖拽 + 方向键**，并使用浏览器本地存储保存最佳/主题——**与本工程 post 仅 onClick、卡面零存储、落地页仅 Taro 存储的红线冲突，不可照搬**；其价值在关卡坐标与零依赖 BFS 范例。

### K3 · aschmied/klotski-solver（Python，BSD-2，15★）

- 元数据：https://github.com/aschmied/klotski-solver ；2016-10-15 创建，最近推送 2019-10-06，BSD-2-Clause，0 open issue。
- 关键事实（README 核实）：BFS 穷举其 Pioneer 1 变体，**检查 25,955 个可达配置**（总配置 65,880，其中 39,925 不可达），964 个唯一解，最短 **85 步**、最长 125 步；明确指出其计步为「同一方向移动两格算两步」，而维基口径的 81 步把同方向两格计为 1 步，且开局变体不同——**计步口径差异的直接证据**。
- 规范化论述：10 个块粗估 \(10!\)，但「四个相同小方块、四个相同竖矩形」应去掉两个 \(4!\) 排列因子——即按形状等价去重的朴素表述。

### K4–K8（简表）

- **K4 packjpg/solveKlotski**（C++，BSD-2，9★，2016）：https://github.com/packjpg/solveKlotski ；视觉化输出 PGM 步骤图，关卡写在 `puzzles.h`；README 正文声明可任意使用，许可证以 API 的 BSD-2 为准。
- **K5 echoparallax/SbpUtilities**（C#，**无 license**，7★，2020-06）：https://github.com/echoparallax/SbpUtilities ；滑动块谜题求解/生成/检索工具集；无 LICENSE，**只可阅读思路**。
- **K6 av1m/sliding-block-puzzles**（Python，MIT，4★，2024-04）：https://github.com/av1m/sliding-block-puzzles ；**注意它是数字推盘（`--tiles 1 3 2 4...`、曼哈顿/线性冲突启发式），不是多形状 Klotski**，仅可作 A*/IDA*/双向搜索的算法背景。
- **K7 BL4Z23/SlideBench**（Python，**无 license**，3★，2026-11-14）：https://github.com/BL4Z23/SlideBench ；Unblock Me 6×6 单向长条块基准（16,799 真实关卡，BFS/A*/IDA* 对比学习模型）；其编码经验可借鉴：**棋子无 ID，固定长度的连续同值格即可切分块**，棋盘压成 36 字符串；同块滑动任意距离计 1 步。
- **K8 inanakmugan/gate-rush**（C#，**无 license**，2★，2026-12-24）：https://github.com/inanakmugan/gate-rush ；Unity 6 WebGL，无引擎依赖的规则核心 + 每关求解校验 + 4100+ 测试，工程结构（规则/求解/关卡校验分离）可参考，代码不可复制。

### G1 · GitLab cgrand221/klotski（TypeScript，无 license，1★）

- URL：https://gitlab.com/cgrand221/klotski ；2026-09-24 创建，最近提交 **2026-12-09**（`hotfix/1.0.3`），公开仓库但**无 LICENSE 文件（API license=None）**，只能借鉴思路。
- 工程要点（已读 `www/src/` 与 `www/static/`）：TypeScript + Parcel + **Web Worker 求解** + Jest；`GameExplorer.ts` 实现 **0-1 BFS**：`step = lastPieceMove === piece ? 0 : 1`，状态哈希临时纳入 `lastPieceMove`，`visited: Map<string,Game>` 配合距离改进与 lazy 队列条目，父指针重建解路径；`SolverHint.ts` 从解的父移动取 `pieceIndex/deltaX/deltaY`；README 称玩家跟随解时复用完整路径、偏离后才重算，并有死局显式处理与关卡最小步数自动校验。
- 数据：`www/static/hrd-games.json`（40 阵，与 K1 同构，额外带 `minimumMoves`，横刀立马 81）与 `levels.json`（教程关，块数/布局不同）。

---

## 3. 经典阵型原始坐标摘录（供主控交叉核对）

> 来源 A：K1 `src/hrd-games.json`（raw 已实测 200）：`https://raw.githubusercontent.com/jeantimex/klotski/master/src/hrd-games.json`
> 约定：`position=[row,col]`（0 基，行 0–4、列 0–3）；`shape=[rows,cols]`；**blocks[0] 为曹操 2×2**；`escapePoint=[3,1]`（曹操左上角目标位，占 row3–4、col1–2 底部中央出口）。

**横刀立马（K1 标注 81 步）**

```json
[
 {"shape":[2,2],"position":[0,1]},
 {"shape":[2,1],"position":[0,0]}, {"shape":[2,1],"position":[0,3]},
 {"shape":[2,1],"position":[2,0]}, {"shape":[2,1],"position":[2,3]},
 {"shape":[1,2],"position":[2,1]},
 {"shape":[1,1],"position":[3,1]}, {"shape":[1,1],"position":[3,2]},
 {"shape":[1,1],"position":[4,0]}, {"shape":[1,1],"position":[4,3]}
]
```

**齐头并进（K1 benchmark 60 步）**

```json
[
 {"shape":[2,2],"position":[0,1]},
 {"shape":[2,1],"position":[0,0]}, {"shape":[2,1],"position":[0,3]},
 {"shape":[2,1],"position":[3,0]}, {"shape":[2,1],"position":[3,3]},
 {"shape":[1,2],"position":[3,1]},
 {"shape":[1,1],"position":[2,0]}, {"shape":[1,1],"position":[2,1]},
 {"shape":[1,1],"position":[2,2]}, {"shape":[1,1],"position":[2,3]}
]
```

**并分三路（K1 原名，benchmark 73 步；注意不是「兵分三路」）**

```json
[
 {"shape":[2,2],"position":[0,1]},
 {"shape":[2,1],"position":[1,0]}, {"shape":[2,1],"position":[1,3]},
 {"shape":[2,1],"position":[3,0]}, {"shape":[2,1],"position":[3,3]},
 {"shape":[1,2],"position":[2,1]},
 {"shape":[1,1],"position":[0,0]}, {"shape":[1,1],"position":[0,3]},
 {"shape":[1,1],"position":[3,1]}, {"shape":[1,1],"position":[3,2]}
]
```

**层层设防（K1 有两个变体，对应 README 102 / 120 步）**

```json
// 变体 I（#18）
[
 {"shape":[2,2],"position":[0,1]},
 {"shape":[2,1],"position":[0,0]}, {"shape":[2,1],"position":[0,3]},
 {"shape":[1,2],"position":[2,1]}, {"shape":[1,2],"position":[3,1]}, {"shape":[1,2],"position":[4,1]},
 {"shape":[1,1],"position":[2,0]}, {"shape":[1,1],"position":[2,3]},
 {"shape":[1,1],"position":[3,0]}, {"shape":[1,1],"position":[3,3]}
]
// 变体 II（#19）：四个竖将位置改为 [1,0]/[1,3]/[3,0]/[3,3]，四兵改为 [0,0]/[0,3]/[3,0]/[3,3] 中对应位（以源 JSON 为准）
```

**兵临曹营（K1 benchmark 34 步；开源数据中未找到「兵临城下」同名阵）**

```json
[
 {"shape":[2,2],"position":[0,1]},
 {"shape":[2,1],"position":[2,0]}, {"shape":[2,1],"position":[2,3]},
 {"shape":[2,1],"position":[3,1]}, {"shape":[2,1],"position":[3,2]},
 {"shape":[1,2],"position":[2,1]},
 {"shape":[1,1],"position":[0,0]}, {"shape":[1,1],"position":[0,3]},
 {"shape":[1,1],"position":[1,0]}, {"shape":[1,1],"position":[1,3]}
]
```

**五将逼宫（K1 benchmark 36 步；未找到「五虎拦路」同名阵，近义名仅供核对）**

```json
[
 {"shape":[2,2],"position":[1,1]},
 {"shape":[2,1],"position":[1,0]}, {"shape":[2,1],"position":[1,3]},
 {"shape":[1,2],"position":[0,0]}, {"shape":[1,2],"position":[0,2]}, {"shape":[1,2],"position":[3,1]},
 {"shape":[1,1],"position":[3,0]}, {"shape":[1,1],"position":[3,3]},
 {"shape":[1,1],"position":[4,0]}, {"shape":[1,1],"position":[4,3]}
]
```

> 来源 B：K2 `index.html` 内 `LEVELS`（`https://raw.githubusercontent.com/EdwardMo31/klotski/main/index.html`），约定 `pieces:[type,col,row]`，例如其「横刀立马」为 `[["C",1,0],["V",0,0],["V",3,0],["V",0,2],["V",3,2],["H",1,2],["S",1,3],["S",2,3],["S",0,4],["S",3,4]]`——**与来源 A 是同一经典阵但坐标顺序相反**，转换时必须写测试锁定。K2 另有「兵分三路」（坐标与 K1「并分三路」不同，属另一版本布局）、「层层设防」「齐头并进」「兵临曹营」。
>
> **命名核查结论**：本次在 GitHub 仓库、npm、GitLab 与公开网页中**未检索到「兵临城下」「五虎拦路」两个经典阵型名的可靠坐标来源**（通用搜索命中的是小说章节等无关内容）。已核实的近义/易混名：`兵临曹营`（K1/K2）、`五将逼宫`（K1）、`并分三路`（K1/G1）vs `兵分三路`（K2）。**不得编造坐标**；建议主控让策划提供目标阵型图，或明确采用 K1 的 40 阵命名体系并在 frozen 数据中做名称映射。

---

## 4. 求解器关键技术与「去重粒度」辨析

### 4.1 状态规范化：按形状 vs 按名字

- **安全等价（应合并）**：同形状、同尺寸的块互换不改变任何后续合法移动集合与胜利条件——四兵（1×1）彼此等价，四竖将（1×2）彼此等价；曹操（2×2）与横关羽（2×1）唯一。
  - K1 用 `shape` 映射类型后做 Zobrist（`getType` + 按格类型异或）；K2 用 20 格类型字符串（`C/H/V/S/.`）作为 state key；K7 用「无 ID + 固定长度连续格」编码。三者都是**按形状/类型去重**。
  - 公开技术文章（alaraph.com，2021-09《Solving the Klotski puzzle in Scala》）给出同样做法：等价块在 `hashCode` 中去掉符号（symbol），特殊块（曹操）保留，从而把搜索限制在等价类上。
- **按名字/实例去重（冗余但不出错）**：若 state key 含每个块的 id（如「兵 A 在…、兵 B 在…」），等价局面会被重复探索，状态数约放大 \(4!\times4!\)（四兵 × 四竖将的排列因子，K3 README 的估算口径），耗时/内存显著增加；**只要搜索与剪枝正确，最优步数结果不变**——去重粒度影响的是性能与能否在预算内跑完，不是答案。
- **错误合并（会出错）**：把不同形状合并（如把 1×2 竖将与 2×1 横将视为同类型、或把曹操并入普通块）会改变碰撞与移动规则，可能产生错误最短解；规范化必须以「占用格子形状」为依据。
- **镜像去重（可选、有条件）**：K1 对左右镜像状态单独算 hash 去重；仅当棋盘、出口与目标关于竖直中轴对称时才安全（经典 4×5 底部中央出口满足），且 0/1 BFS 中「上一块」身份在镜像后需一致处理。

### 4.2 计步口径（直接影响「81 还是 85」的测试断言）

- **combined-move（经典口径，81 步）**：同一棋子一次操作中连续滑动（可跨格、可拐弯）计 1 步；K1 用 0/1 边权 Dijkstra/Bucket Queue、G1 用 0-1 BFS（同块连续代价 0、换块 1）、K2 与 K7 也按一次滑动计 1（K2 仅同方向连续合并，换向会另计，**细节比 G1/K1 更严格，需在 PRD 冻结**）。
- **single-cell（单格口径，85 步）**：每移动一格计 1 步，K3 穷举得最短 85 步；两者开局变体也不同，不能直接对比。
- 建议本工程明确采用经典 combined-move，并在关卡数据中同时保存 `optimalMoves`（K1/G1 已给：横刀立马 81、齐头并进 60、兵临曹营 34、层层设防 I/II 102/120、峰回路转 138、走投无路无解），避免 CLI/测试用错口径。

### 4.3 状态空间与性能量级

- K3 穷举：横刀立马类初始局**可达 25,955 个配置**（与公开网页 philomath.cn「横刀立马可达 25,955 种局面」互证，属网页声称+开源实现双重来源）；全空间 65,880（其变体口径，含不可达）。
- K1 README 单机 benchmark：40 阵求解多在 **1–90 ms**（Node v20.18 / macOS，仅作量级参考，手机/低端机需留 10–50 倍余量）；最难峰回路转 138 步、走投无路无解。
- 工程风险：同步求解在手机 WebView 可能阻塞点击与计时；G1 用 Web Worker 隔离并在玩家跟随解时复用路径、偏离才重算；**OpenCard Lynx 不保证 Worker，卡面禁止放求解器**。

### 4.4 胜利判定与出口

- 统一口径：曹操 2×2 左上角到达 `escapePoint=[3,1]`（row 3、col 1，占 row3–4 × col1–2，即底部中央缺口）；K1 数据、K2 `EXIT={col:1,row:3}`、G1 一致。渲染上出口缺口位于底边框中央两格宽。

---

## 5. 对本工程的适配建议（Taro / Lynx + OpenCard）

### 5.1 推荐方案：离线预计算 + 轻量自研运行时（明确最优）

1. **数据固化（开发期离线，不进运行时求解）**：以 K1 的 MIT 40 阵 JSON 为主要数据来源（保留 LICENSE 与来源声明），按策划确认的命名/坐标体系转换成 `src/lib/klotski/levels.ts`；每个关卡固化 `initial`（块数组，统一 `[row,col]` 与 `shape` 约定）、`optimalMoves`、可选 `solution`（离线求解器生成的 combined-move 序列，含每步 `pieceIndex/方向/距离`）。**禁止运行时随机生成经典关卡**，与数字华容道 frozen-levels 同一原则。
2. **运行时纯 TS 模块**：`types/engine`（矩形碰撞、合法移动、胜利判定、20 格类型编码）+ `hint`（优先读预计算解序列的下一步；玩家偏离时的策略见 5.3）+ `achievements/storage`（沿用既有冻结契约）；只使用可擦除 TS 语法，Node 可直接跑单测。
3. **卡面（OpenCard）**：固定一个代表性迷你局（建议横刀立马或更简单的入门阵），纯 `useState` 内存态、仅 `onClick` 选块+点目标位/方向按钮移动、步数与重开、零存储、零求解器、唯一落地页 CTA；CSS 遵守 Lynx 限制（纯 class、px、禁伪元素/媒体查询/`min()` 等，沿用 10 号文档与第一款过审写法）。
4. **落地页（Taro）**：4×5 棋盘用 View CSS Grid/绝对定位 + 显式 px 尺寸（按 `getWindowInfo()` 计算，窄屏收缩）；点击交互为主（点选棋子后高亮可移动方向/目标格，或点相邻空格滑动），**不使用 pointer/touch 拖拽、不使用键盘**，避免 Lynx/WebView 兼容与 post 禁令风险；移动用 CSS transform/opacity 过渡且不做动画锁。
5. **存储**：卡面完全不使用存储；落地页仅 `Taro.getStorageSync/setStorageSync` 包 try/catch + 模块内存降级（任务书红线，业务代码不得出现浏览器原生存储 API 字样；K2 的浏览器存储写法仅作反面参考）。

### 5.2 为什么不直接引入第三方包

- **npm `klotski`@4.0.0（MIT）**：依赖 `inquirer`（CLI 库，端上无用）、无类型声明、CommonJS 主入口、历史 issue 涉及最优性与渲染 bug、4.0.0 刚发布；可在**离线脚本**中 `npm i` 对照生成解，但不进端包、不进 OpenCard。
- **K1/K2（MIT）、K3/K4（BSD）**：可在保留 LICENSE 声明前提下借鉴/抽取代码；但 K1 是完整引擎（Zobrist/镜像/Dijkstra/CLI），对「预计算+轻量运行时」是过度设计，K2 含拖拽与浏览器存储需大改。
- **K5/K7/K8/G1 无 license**：只可阅读思路，**不得复制代码或数据文件**（G1 的 JSON 与 K1 同构，数据事实可交叉核对，正式固化优先用 MIT 的 K1 源并署名）。
- **GPL/AGPL 风险**：本批未发现 GPL 华容道仓库，但后续检索若遇到 GPL-3.0/AGPL 项目，一律不复制进交付物（沿用 10 号文档裁决）。

### 5.3 提示与偏离处理（避坑）

- 首选：**预计算解序列提示**——按当前局面匹配预计算路径前缀（或离线为每关生成完整解），提示下一步块与方向；玩家严格跟随即可在 `optimalMoves` 内通关，星章按步数阈值（阈值需策划另定，不能照搬数字华容道 N 倍规则）。
- 玩家偏离后：① 简单稳妥方案——提示「建议撤销/重开」，不做端上实时求解；② 若要实时提示，端上跑**带节点上限与超时的 BFS/0-1 BFS**（25,955 状态量级，先在目标机型实测耗时，超时即降级为撤销建议），**不得阻塞 UI**；Taro 小程序 Worker 支持需主控另行核实，不默认依赖。
- **不要把数字华容道的 S 归约栈直接套用到 Klotski**：S 栈依赖「单空格、牌值唯一、每次移动可逆且栈顶即逆操作」；Klotski 多尺寸块、可连续滑动与多空格，归约关系不成立。

### 5.4 避坑清单（给主控与后续程序员）

1. 坐标顺序：K1/G1 是 `[row,col]` 且 `shape=[rows,cols]`（`[1,2]` 横块、`[2,1]` 竖块）；K2 是 `[col,row]` 的 `[type,c,r]`；转换必须有单测。
2. 命名版本：`并分三路` vs `兵分三路`、`兵临曹营` vs 任务书 `兵临城下`、`五将逼宫` vs `五虎拦路`、`层层设防` I/II 两坐标；先冻结命名映射再写数据。
3. 计步口径：经典 81 步是 combined-move；单格口径为 85；UI 文案、星章、测试断言必须同一口径。
4. 状态规范化：按形状/类型合并等价块；不要把块实例 id 放进 state key 造成状态爆炸，也不要错误合并不同形状。
5. 0/1 BFS 状态键需含「上一次移动块」，否则同块连续移动的 0 代价会被错误剪枝（G1/K1 均明确）。
6. 镜像去重只在左右对称布局安全；出口判定固定为曹操左上角落到 `[3,1]`。
7. 同步求解阻塞：卡面不放求解器；落地页实时求解必须有上限/超时/降级；不依赖未核实的 Worker。
8. 交互红线：仅 `onClick`，禁拖拽/手势/键盘/ScrollView；CSS 只用 Lynx 支持的属性与 px 单位。
9. 许可证：无 LICENSE 仓库（K5/K7/K8/G1 等）不复制代码；MIT/BSD 抽取片段须保留声明；阵型数据正式入库建议保留 K1 来源与 LICENSE 文本。
10. 本调研未运行任何工程 CLI、未安装工程依赖、未修改 `src/`、`opencard/`、`package.json`、`scripts/`、`.dycard/`、`feed/`；仅在 `/tmp` 下载公开资料用于核查。

---

## 6. 来源清单（本次实际访问）

- K1 https://github.com/jeantimex/klotski ；README https://raw.githubusercontent.com/jeantimex/klotski/master/README.md ；阵型 https://raw.githubusercontent.com/jeantimex/klotski/master/src/hrd-games.json ；源码 `src/klotski.js`（npm tarball `https://registry.npmjs.org/klotski/-/klotski-4.0.0.tgz` 解包核查）；npm https://www.npmjs.com/package/klotski
- K2 https://github.com/EdwardMo31/klotski ；单文件 https://raw.githubusercontent.com/EdwardMo31/klotski/main/index.html
- K3 https://github.com/aschmied/klotski-solver ；README https://raw.githubusercontent.com/aschmied/klotski-solver/master/README.md
- K4 https://github.com/packjpg/solveKlotski ；README https://raw.githubusercontent.com/packjpg/solveKlotski/master/README.md
- K5 https://github.com/echoparallax/SbpUtilities
- K6 https://github.com/av1m/sliding-block-puzzles ；README https://raw.githubusercontent.com/av1m/sliding-block-puzzles/master/README.md
- K7 https://github.com/BL4Z23/SlideBench ；README https://raw.githubusercontent.com/BL4Z23/SlideBench/master/README.md
- K8 https://github.com/inanakmugan/gate-rush
- G1 https://gitlab.com/cgrand221/klotski ；`www/static/hrd-games.json`、`www/src/model/GameExplorer.ts`、`www/src/SolverHint.ts`（GitLab raw `/-/raw/main/...` 实测可读）
- 算法背景（二手）：https://alaraph.com/2021/09/10/solving-the-klotski-puzzle-in-scala/ ；https://philomath.cn/huarong/ ；微信开放社区华容道介绍 https://developers.weixin.qq.com/community/develop/article/doc/000cce6355c0f87b541dabdec51013
- 核查接口：GitHub Search API `search/repositories?q=repo:<owner>/<repo>`、`search/issues?q=repo:jeantimex/klotski+is:issue+is:open`；npm registry `https://registry.npmjs.org/klotski/latest` 与 `https://api.npmjs.org/downloads/point/last-week/klotski`；GitLab API `/projects/cgrand221%2Fklotski` 与 `/repository/commits`
