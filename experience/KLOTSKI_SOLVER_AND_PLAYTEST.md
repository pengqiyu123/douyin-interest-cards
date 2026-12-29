# 经典华容道 BFS 求解、离线提示查表与 12 关全三星实测复盘

> 项目：`/home/user/Doubao/projects/huarongdao-card`（抖音兴趣卡「经典华容道」，`cardType=post`，卡面 OpenCard + 落地页 WebView 一体交付）。
> 整理日期：2026-12-30。本文所有步数、状态数、点击数、耗时、选择器与代码行为均来自仓库内真实文件（路径见文末索引）；沙箱未实跑的部分在第 9 节如实标注，不做推测性补全。

---

## 0. 结论速览

1. **求解全部离线化**：`docs/klotski-ref/klotski_solver.py`（纯标准库）对 4×5 经典十子棋盘做精确 BFS 与多源逆向 BFS，产出 12 关最少步证据与 **46,085 条**全局最优提示策略；端上（落地页 WebView）**零搜索、零 Worker、零 npm 包**，首次点提示时懒加载解码 K1C1 压缩表（`src/game/klotski-hints.data.ts`，226,202 字节），之后 O(1) 查表。
2. **步数口径先统一再谈成绩**：游戏采用民间经典「**一子一动**」——同一块棋在其余棋子不动时沿空位连续滑动（可连滑 1–2 格、可拐弯）落子计 **1 步**；横刀立马 **81 步**（与 `klotski.online` 81 个移动 token、Hi8 说明一致）。对照口径：直滑不拐弯 90 步、每次只挪 1 格 116 格步，三者不可混用。
3. **12 关最少步 13→81 严格递增**：13/32/32/34/39/47/56/60/62/70/72/81（合计 598 步），沙箱 `browser run` 逐关真实点击全部 `pass:true`、HUD 步数与最少步一致、**12 关均拿到三星**、`errorConsoleCount:0`；逐关真实点击合计 **880 次**、累计记录耗时 **2474.54 秒**（含批次重试与等待，非纯操作时长）。
4. **横刀立马（L12）名局直通**：选关弹层中 L1–L11 顺序解锁，L12 带「名局直通」金标常驻开放，卡面唯一 CTA 直接带 `level=12` 深链；深链只决定本次开局，不写解锁进度。
5. **振动是落地页设备偏好**：默认开、顶栏胶囊开关、`klotski_save_v1` 持久化，重置进度保留振动偏好；卡面小档不放振动开关、不震动。
6. **测试分两层**：Node 22 原生 type-stripping 离线断言（双端引擎字节相等、46,085 条解码抽样、12 关点击状态机、乱走脱困、拖动纯函数、成就、静态红线）+ 沙箱 CDP 真实点击回归（12 关通关、存档/重置/悔棋/320 窄屏/CTA 回执/CDP 超时恢复）。

---

## 1. 棋盘模型与计步、胜利口径

### 1.1 固定十子阵型（严格排除变体）

4 列 × 5 行，底部中央为「华容道口」（第 4–5 行、第 2–3 列）。棋子固定顺序（`docs/klotski-ref/klotski_solver.py`）：

| idx | 棋子 | 尺寸 | 数量 | 备注 |
| --- | --- | --- | --- | --- |
| 0 | 曹操 | 2×2 | 1 | 唯一，胜利判定主体 |
| 1 | 关羽 | 2×1 横牌 | 1 | 唯一横将 |
| 2–5 | 张飞/赵云/马超/黄忠 | 1×2 竖牌 | 4 | 同形状等价，名牌跟随实例 |
| 6–9 | 四兵 | 1×1 | 4 | 同形状等价 |

明确不采用网络流传的「三横将」等变体（冻结契约见 `pintu-card/docs/docs/team/13-klotski-redo-and-contract.md` 第 1 条）。

### 1.2 三种步数口径（防止「81 还是 85」的测试断言打架）

`README.md`「横刀立马三种步数口径离线实测」：

| 口径 | L12 步数 | 含义 |
| --- | --- | --- |
| **一子一动（本游戏采用）** | **81** | 一枚棋可沿空位连续滑动多格/拐弯，落一次计 1 步；BFS 找到解时展开 23,960 个规范化状态、耗时约 1.1s，完整连通分量 25,955 状态 |
| 直滑不拐弯（1–2 格） | 90 | 只允许直线连滑，不允许拐弯 |
| 每次只挪 1 格 | 116 | 传统格步口径（Hi8 页面同样写 116） |

胜利判定：曹操左上角到达 `(row=3, col=1)`（占据第 4、5 行第 2、3 列）立即判胜，触发下移出口动画与「曹操脱困」弹窗，无需再点「出关」按钮。引擎真实实现（`src/game/engine.ts`）：

```ts
const EXIT_ROW = 3
const EXIT_COL = 1
// isWin(pieces)：找到 id==='cao' 且 r===EXIT_ROW && c===EXIT_COL
```

### 1.3 星级公式（真实阈值）

`computeStars(level, moves)`：`moves <= level.three` 三星，`<= level.two` 两星，其余一星；12 关 `three` 全部等于 `minSteps`，`two` 为 `ceil(1.3 × minSteps)`（从 `src/game/levels.ts` 逐关核对：17/42/42/45/51/62/73/78/81/91/94/106）。因此**以最少步通关即三星**，提示与悔棋不扣星（结算只看最终步数），但成就系统会记录 `undosUsed`（如 `no-undo` 奖章要求零悔棋）。

---

## 2. 离线 BFS 求解器设计（`klotski_solver.py`）

### 2.1 状态规范化：按形状等价，不按名字

四竖将互换、四兵互换，曹操与关羽唯一。`normalize(pos)` 返回 `(c, g, sorted_vs, sorted_ss)` 作为哈希键，并展开成 10 个规范位置的 `canon_pos`：

```python
def normalize(pos):
    c = pos[0]; g = pos[1]
    vs = tuple(sorted(pos[2:6]))
    ss = tuple(sorted(pos[6:10]))
    return (c, g, vs, ss), (c, g) + vs + ss
```

这一步是精确性的关键：参考库 `klotski.js` 用「块下标 i + 上次移动方向 + 镜像 hash」做键并提前剪枝，在「并分三路」「四面楚歌」上比纯位置规范化 BFS 多算 1 步（73 vs 72、57 vs 56，见 `11-klotski-oss-benchmark.md` 第 4.1/4.2 节）。本项目一律以纯位置规范化 BFS + 逐步重放模拟为准。

### 2.2 合法移动生成：一次滑动 = 一个可达落点

`reachable_destinations(pos, idx)` 用占用表 `build_occ` + BFS 在空格内扩展当前棋子的**所有可一次滑到的落点**（可连滑、可拐弯），这正是「一子一动」的邻居定义；`neighbors_canon` 对 10 枚棋分别求落点、移动、规范化，产出 `(nxt_canon, from_rc, to_rc, piece_class)`。

### 2.3 单关最短解 BFS

`bfs_solve(init_pos)` 从初局正向 BFS，首次到达胜利状态即停，返回 `minSteps=len(path)`、`visitedStates`、`elapsedMs` 与可重放路径。`level-verification.json` 记录的真实离线耗时（云主机 Python，非移动端）：

| 关 | 名称 | 最少步 | BFS 访问状态 | BFS 耗时 ms | 完整可达状态 |
| --- | --- | ---: | ---: | ---: | ---: |
| L01 | 小试牛刀 | 13 | 644 | 23.6 | 25,955 |
| L02 | 捷足先登 | 32 | 2,030 | 77.9 | 25,955 |
| L03 | 兵分三路 | 32 | 2,985 | 122.1 | 25,955 |
| L04 | 兵临曹营 | 34 | 2,030 | 86.3 | 25,955 |
| L05 | 一路顺风 | 39 | 2,090 | 83.4 | 25,955 |
| L06 | 雨声淅沥 | 47 | 2,170 | 86.3 | 25,955 |
| L07 | 四面楚歌 | 56 | 13,721 | 599.7 | 25,955 |
| L08 | 齐头并进 | 60 | 23,599 | 1,090.9 | 25,955 |
| L09 | 围而不歼 | 62 | 2,170 | 86.3 | 25,955 |
| L10 | 指挥若定 | 70 | 22,766 | 1,012.0 | 25,955 |
| L11 | 将拥曹营 | 72 | 23,631 | 1,055.6 | 25,955 |
| L12 | 横刀立马 | 81 | 23,960 | 1,090.4 | 25,955 |

### 2.4 多源逆向 BFS：一次建表，全状态提示

`multi_source_policy(goal_states, universe)` 从 universe 内**全部 5,825 个胜利状态**同时出发，沿无向可逆边做 BFS，得到每个状态到通关的精确剩余步数 `dist` 与一步最优移动 `next_mv`（边可逆：`cur -> nxt` 的移动是棋子从 `frm` 到 `to`，则 `nxt -> cur` 的最优下一步是同一枚棋从 `to` 滑回 `frm`）。

全局规模（`level-verification.json` 顶层字段，真实核对）：

- `universeStates = 51,910`：两个互不连通分量，各 **25,955** 个规范化可达状态（12 关初局都落在同一分量，故每关 `fullReachableStates=25955`）；
- `goalStatesInU = 5,825`：universe 内胜利状态数；
- `policyEntries = 46,085`：非终局策略条目（51,910 − 5,825 = 46,085，口径自洽）；
- `policyPackedChars = 645,189`、`policyBuildMs = 2500.5`：打包字符数与全量建表耗时（约 2.5 秒，离线）。

`generate_levels.py` 从候选阵型池筛选 12 个标准十子阵型（严格排除三横将变体），逐关正向 BFS 求最少步与最短解，再跑多源策略表并做 `policyRemainingStepsVerified` 与 `solutionReplayLegal` 两项校验——12 关全部 `true`。复跑：`python3 docs/klotski-ref/generate_levels.py`（依赖同目录 `klotski_solver.py`，约 25 秒）。

---

## 3. 提示表压缩与端上 O(1) 查表

### 3.1 离线紧凑文本格式

`klotski-hints-packed.txt` 共 **46,085 行**，每行 15 字符：

```
key(10 字符) + ':' + from(1) + to(1) + dist(2 位 hex)
```

- `key`：`ALPHA20 = '0123456789abcdefghij'` 编码 `[曹操, 关羽, 排序后4竖将, 排序后4兵]` 的 `r*4+c`（每格 0–19 对应一个字符，10 个位置定长 10 字符）；
- `from/to`：0–19 格号字符，运行时用 `Math.floor(x/4), x%4` 还原行列，再按 `from` 坐标找到当前棋盘上的具体棋子（四将名牌跟随棋子实例自然移动，不需要把「张飞」绑定到固定 idx）；
- `dist`：该状态到胜利的最少剩余步数（2 位十六进制，最大 93）。

### 3.2 端上 K1C1 压缩 + 零依赖解码器

正式 bundle 不直接携带 737KB 文本，而是经 `encode_hints_k1c1.py` 压缩为 `src/game/klotski-hints.data.ts` 中的 `HINTS_B64`（文件 226,202 字节）。`src/game/hints-codec.ts` 是与编码脚本严格对应的纯 TS 解码器：

- 外层 magic `K1C1`（4B）+ uint32 LE bodyLen + LZ77 位流；body 为 uint32 count + 每条 `[p u8][(10-p) ASCII suffix][from][to][dist]`，相邻 key 用公共前缀 `p` 压缩；
- LZ77 MSB 优先：flag 0 = literal(8bit)，flag 1 = match（offset-1 占 12bit、length-3 占 4bit）；
- 内置 Base64 与 LZ77 实现，**不用 atob / DOM / Node API**，仅依赖 `Map/Uint8Array/DataView/Int8Array`，语法只含可擦除类型，兼容 Node 22 type-stripping 与 Taro WebView 编译。

### 3.3 懒加载与运行时服务

`src/game/hints-service.ts` 用模块级 Promise 缓存，首次点提示或空闲预热时动态 `import('./klotski-hints.data')`，解码失败清空缓存允许重试，不弹错阻断游戏：

```ts
let cache: Promise<Map<string, HintMove>> | null = null
export function loadHints(): Promise<Map<string, HintMove>> {
  if (cache) return cache
  cache = import('./klotski-hints.data')
    .then((mod) => decodeHintsK1C1(mod.HINTS_B64))
    .catch((err) => { cache = null; throw err })
  return cache
}
```

落地页在挂载 2 秒后空闲预热（`setTimeout(..., 2000)`，失败仅 `console.warn`）；首次点提示时若表未就绪，按钮进入 loading 态。解码后每次提示与「剩余 N 步」显示都是 **Map O(1) 查表**，不走网络、不用 Worker。

### 3.4 为什么玩家乱走后提示依然有效

所有合法移动都不会离开该关所在的连通分量（每分量 25,955 态），而策略表覆盖分量内全部非终局状态，因此**任意乱走后的当前局面都能查到精确最优下一步**，不存在「按初始序列提示、走错一步就失效」的问题。实测见第 6.3 节 L12 乱走 5 步脱困。

---

## 4. 12 关沙箱全三星实测（真实回执）

数据文件：`docs/playtest/12-levels-summary.json`（逐关记录，全部 `pass:true`）。

| 关 | 名称 | 最少步=三星 | 两星阈值 | 沙箱 HUD 步数 | 真实点击 | 首批通过批次数 | 恢复次数 | 记录耗时 s |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| L01 | 小试牛刀 | 13 | 17 | 13 | 18 | 2 | 0 | 35.55 |
| L02 | 捷足先登 | 32 | 42 | 32 | 49 | 5 | 0 | 92.57 |
| L03 | 兵分三路 | 32 | 42 | 32 | 49 | 3 | 2 | 133.25 |
| L04 | 兵临曹营 | 34 | 45 | 34 | 51 | 2 | 5 | 181.10 |
| L05 | 一路顺风 | 39 | 51 | 39 | 52 | 5 | 0 | 89.51 |
| L06 | 雨声淅沥 | 47 | 62 | 47 | 64 | 6 | 0 | 184.20 |
| L07 | 四面楚歌 | 56 | 73 | 56 | 82 | 10 | 0 | 288.62 |
| L08 | 齐头并进 | 60 | 78 | 60 | 91 | — | 0 | 270.18 |
| L09 | 围而不歼 | 62 | 81 | 62 | 85 | 8 | 0 | 228.67 |
| L10 | 指挥若定 | 70 | 91 | 70 | 106 | 10 | 1 | 313.27 |
| L11 | 将拥曹营 | 72 | 94 | 72 | 109 | 10 | 0 | 274.13 |
| L12 | 横刀立马 | 81 | 106 | 81 | 124 | 12 | 2 | 383.49 |
| **合计** | — | **598** | — | — | **880** | — | **10** | **2474.54** |

核对说明（避免误读）：

1. **880 是沙箱真实点击数**（逐关 `totalClicks` 相加）；离线状态机评审基准为 **884 次**（`platform-adaptation-review.md` 与 `run-tests.mjs` 注释：L12=124，其中 38 次直滑 + 43 次两击）。两者差异来自生产 `tapPiece/tapLanding` 规则、批次重试与统计口径，引用时不要混为一个数字。
2. `sec` 是该关沙箱执行墙钟时间（含 CDP 往返、批次等待、失败恢复与截图），**不是玩家用时**，不能作为难度或性能结论。
3. L08 汇总没有 `batchesOkFirstPass` 字段，但有 `note:"re-verified after transient read-text null"` 且 `pass:true`；`recovers` 合计 10 次（L03=2、L04=5、L10=1、L12=2，其余 0），JSON 未保存每次恢复的命令明细。
4. 每关胜利弹层三个按钮实测高度均为 **45px**（`#pc-btn-next/#pc-btn-again/#pc-btn-close-win`，L12 无 next），`errorConsoleCount:0`、`errorLogsSample:[]`，并留存 `level-XX-win.png` 截图。
5. 沙箱 CLI 只派发 CDP 鼠标事件，**触摸滑动路径未在沙箱自动化**；落地页拖动吸附由纯函数 `resolveDragTarget` Node 单测覆盖，真机手势另验（见第 9 节）。

### 4.1 离线点击序列如何生成（杜绝序列与代码漂移）

`.tmp/klotski-tests/run-tests.mjs`（Node 22 原生 type-stripping，不入库）直接 import 线上同源的 `src/game/engine.ts`、`levels.ts`、`hints-codec.ts` 与 `klotski-hints.data.ts`，对每关循环：

1. `getHintForPieces(hints, state.pieces)` 取最优提示；
2. `tapPiece(state, hint.pieceId)`：若 `landed` 为真（直滑，一次点击完成），生成 1 条 `act click --target id:pc-piece-{id} --expect text:步数 N`；
3. 否则先点棋子选中，再 `tapLanding(state, tr, tc)` 点落点，生成 2 条点击（`pc-piece-{id}` + `pc-land-{r}-{c}`）；
4. 断言通关步数 `=== level.minSteps`、总点击 ≤162、`isWin`，并把步骤写入 `clicks-LXX.json` 供 `browser run --steps` 分批执行。

该脚本第 1 组断言还校验 `src/game/engine.ts` 与 `opencard/src/engine.ts` **逐字节相等**、`levels.ts` 双端相等，避免卡面与落地页规则分叉。

---

## 5. 关卡解锁与「横刀立马名局直通」设计取舍

### 5.1 解锁链与真实代码

落地页存档 `klotski_save_v1` 的 `unlocked` 只记录 **1–11**（L12 不写入），判定与结算在 `src/pages/index/index.tsx`：

```ts
// 进入关卡前：query 合法且（L12 恒开 或 不超过已解锁）
function resolveInitialLevel(options, save) {
  const raw = options?.level
  if (isValidLevelParam(raw)) {           // /^(?:[1-9]|1[0-2])$/
    const n = Number(raw)
    if (n === 12 || n <= save.unlocked) return n
  }
  return save.unlocked
}

// 通关结算同一事件栈内：L1–L11 解锁下一关（封顶 11），L12 不推进 unlocked
unlocked: n <= 11
  ? Math.max(prev.unlocked, Math.min(11, n + 1))
  : prev.unlocked
```

选关弹层渲染：L01–L11 按 `n <= save.unlocked` 显示开放/锁定态，**L12 固定带「名局直通」金标常驻开放**（`isLevelOpen = (n) => n === 12 || n <= save.unlocked`，锁定卡显示「未解锁」，L12 卡显示「名局直通」）。

### 5.2 为什么这样取舍

- **名局招牌必须可直达**：横刀立马是华容道最知名阵型，也是卡面演示局与唯一 CTA 深链目标（`pages/index/index?from=card&level=12`）。若严格链式解锁，从 Feed 卡面进来的玩家会被锁在 81 步名局之外，卡面承诺无法即时兑现；故 L12 恒开。
- **深链不污染进度**：通过 query 直达 L12 只改变本次 `levelNo`，不写 `unlocked`；只有真实通关 L1–L11 才推进解锁，避免「直达未解锁关并通关后选关仍锁」的状态矛盾。
- **前 11 关提供确定性台阶**：13→72 步严格递增，保证普通玩家有完整成长曲线；L12 作为压轴与可测试锚点。
- **重置的边界**：选关弹层底部「重置进度」需二次确认（`supplementary-a.json` 实测取消保留进度、确认后回到 L1、步数 0、L5 重新锁定、L12 仍可直达）；重置调用 `resetProgressKeepVibrate(prev)` 覆盖写回默认档，**保留 `vibrateOn` 设备偏好**（不是 `removeStorageSync` 删键，避免振动偏好一起丢失）。

### 5.3 持久化实测（`supplementary-a.json`）

- 通关 L5/L11 后 reload：自动打开第 11 关（`autoOpenLevelAfterReload:11`），L5、L11 仍可达，最佳成绩「L5 39 步 / L11 72 步」回显正确；
- 振动：重置前设为「震动：关」，重置后仍为关且 `vibrateOffSurvivesCloseOpen:true`；随后恢复开，reload 后 `vibrateOnSurvivesReloadAfterRestore:true`；
- 悔棋：初始 0 步时空悔棋不增步；走 3 步后连续悔棋步数为 2/1/0/0，`pass:true`。

---

## 6. 提示脱困、窄屏布局与 CTA 沙箱实测

### 6.1 320×568 窄屏（`supplementary-b.json`，真实 rect）

- `#pc-board`：x=34、y=211.39、**252×315**；底部三键 `#pc-btn-hint/undo/restart` 各 96×37，位于 y=580.39，`boardOverlapsBottomButtons:false`；
- 振动胶囊 `#pc-btn-vibrate`：x=239、y=92、**71×30**，位于顶栏右侧不与标题重叠；
- `allInHorizontalBounds:true`，首屏完整展示标题/HUD/棋盘无横向溢出；底部三键随页面纵向滚动进入可视区（`bottomButtonsVisibleAfterScroll:true`），属滚动而非重叠遮挡。

### 6.2 提示横幅（L12 真实文本）

`landingHint.textSample` 记录：`最少 81 步`、`步数 0`、提示激活后横幅为「**提示：移动此棋，走完剩 81 步**」（同句在提示条与棋盘金点引导处各出现一次，断言 `hintBannerTextHas81:true`），底部说明「连滑一格只计一步 · 提示与悔棋不扣星」。

### 6.3 L12 乱走 5 步 → 提示脱困（`hint-escape-result.json`）

为验证「乱走后提示不失效」，先确定性随机乱走恰好 5 步（未胜利且提示可达），再按提示通关：

```json
{ "wanderMoves": 5, "wanderDist": 80, "escapeHintMoves": 80,
  "banner80Verified": true, "finalMoves": 85, "expectedFinalMoves": 85,
  "sec": 94.85, "errorConsoleCount": 0, "pass": true }
```

即乱走 5 步后局面到胜利的最优剩余步数为 **80**，提示精确引导 80 步脱困，总步数 5+80=**85**（比初始 81 步多 4 步，符合乱走代价），沙箱真实点击 94.85 秒完成并截图 `l12-wander-hint-escape-win.png`。离线脚本 `run-tests.mjs` 第 4 组用种子搜索（seed 1–300）复现同一性质，并断言 `extraMoves === distAfterWander`、`solve.moves === 5 + dist`。

### 6.4 卡面 CTA 沙箱边界（不得伪造跳转成功）

`supplementary-b.json` 的 `card` 段：`#btn-enter`（文案「进入完整关卡」，`--in card`）点击回执 `ctaClickOk:true`、`ctaOutcome:"confirmed"`、退出码 0、错误控制台 0，但 `navigatedInSandbox:false`、`targetUrl/documentUrl` 为空，页面仍停留在 `aihub.douyin.com/ability/feed-card/preview` 预览壳。原因是 `navigateToMiniProgram` 在沙箱 Web 模拟器的能力边界为 `unknown`；正确口径是「点击已真实派发、0 报错，跳转待真机验收」，落地页可达性改用 `browser open --page landing`（或带 query 打开）单独验证。

---

## 7. 振动开关的设计取舍

### 7.1 实现（`src/game/vibrate.ts`）

- 封装 `Taro.vibrateShort`，`typeof` 守卫 + try/catch + **60ms 节流**（`force=true` 可绕过，用于胜利强反馈）；平台不支持/模拟器报错时仅 `console.warn('[klotski] vibrate unavailable', err)`，**不用 `console.error`**，避免沙箱把 119501 等预期错误计入 error console；
- 每次合法移动（`applyMoveResult`）在用户手势同步调用栈内按 `saveRef.current.vibrateOn` 触发一次，禁止 `touchmove` 每帧震动；胜利结算 `settleWin` 用 `vibrateShort(true)` 强震一次。

### 7.2 为什么开关只放落地页、卡面不做

1. 卡面 343×300 小档高度预算排满（棋盘 + 44px 合并行），再放振动胶囊会挤压 CTA 与棋盘；
2. 卡面是纯演示局（固定 L12 初局、`useState` 内存态、零存储），振动偏好若只在卡面切换无法持久化，反而制造「开关失效」错觉；
3. 落地页顶栏右侧已有「选关」+ `id/data-testid="btn-vibrate"` 两枚胶囊（合计 ≤140px、高 28–32px），文案固定「震动：开」/「震动：关」（全角冒号，预留 `min-width` 防切换跳动），偏好随 `klotski_save_v1` 持久化且重置保留。

平台事实：`vibrateShort` 最低基础库 1.0.0，Android 约 30ms、iOS 约 15ms，无需授权；错误码 119501（振动器不可用/模拟器不支持）、119583（无权限）。

---

## 8. 测试体系与 CDP 超时自愈

### 8.1 离线七层断言（`run-tests.mjs`，428 行）

1. **双端字节相等**：`src/game/engine.ts`、`levels.ts` 与 `opencard/src/` 同名文件逐字节一致；
2. **提示表解码**：解码 Map 大小 = 46,085；与 `klotski-hints-packed.txt` 46,085 行抽样比对 400 行（200 均匀 + 200 随机，种子 20261229）的 key/from/to/dist；
3. **12 关 UI 点击状态机**：仅用 `tapPiece/tapLanding` 模拟点击通关，断言每关步数 = `minSteps`、点击 ≤162、`isWin`，生成 `clicks-LXX.json`；
4. **L12 乱走 5 步脱困**：种子搜索找到合法乱走局，断言提示始终有效、脱困步数 = `dist`、总步数 = 5 + dist，生成 `wander-L12-then-hint.json`；
5. **拖动落点纯函数** `resolveDragTarget`：横向/纵向命中、反向返回 null、小于 0.35 格阈值返回 null；
6. **八项成就纯函数** `computeAchievements`：零悔棋三星、全三星 8 项全得、5 胜/5 关三星、全通关等关键组合；
7. **静态红线扫描**：`src/**/*.tsx` 无 `[Npx]` 任意值、`localStorage`、`Taro.getEnv`、`<ScrollView`、`document.`；`src/pages` 无 `@tarojs/components` 的 Button 导入；卡面业务文件禁词（touch/pointer/drag/Swiper/scroll/overflow/localStorage/openSchema/navigateToVideoView/preloadMiniApp 等）0 命中；`src/app.css` 顶部两行 `@import` 原样保留。

### 8.2 沙箱批量 `browser run` 技巧

- 每批 1–30 个 argv（`cli.mjs:1057-1063`），首败即停；推荐先 `browser open --scene post` 建常驻 session（手动 open 的 session 不会被 `run` 自动关闭），再按 ≤24 步/批执行 `browser run --steps`；
- 选择器 `id:` 只匹配 `[data-testid]`（`cli.mjs:160` → `preview-frame-action.mjs:256-258`），真实 `id` 属性用 `css:#id`；因此锚点双挂 `id` + `data-testid`（详见 `HTML_TO_PLATFORM_ADAPTATION.md` 第 6 节）；
- 点击前无动画等待，命中盒必须 `transition:none`，否则 `target-covered-or-outside-viewport` 会在派发前失败；
- 每关末批带 `--expect text:曹操脱困`，再 `read state` 核对 `步数 N`、星级与 console，截图留存。

### 8.3 一次真实 CDP 超时与恢复（不夸大）

`docs/playtest/playtest-log.jsonl` 记录 L01 首轮失败：第 11 步点击本身 `outcome:"confirmed"`，但等待阶段报 `code:"CDP_TIMEOUT"`、`Timed out calling Page.createIsolatedWorld; stop browser retries and retain blocked`，断言 `text:步数 8` 未通过，该轮 L01 `pass:false`、HUD 停在 8 步、总点击 18、耗时 37.61s。

处置依据浏览器 CLI 契约（`.agents/skills/douyin-interest-card-browser/references/commands.md`）：`ok=false` 先看 `nextSteps`，**`nextSteps:["open"]` 表示 session 失效需重新 `open`**；退出码 3 为环境受阻（浏览器/CDP/Dev 服务），区别于业务失败（1）与用法错误（2）。实际处置为 `browser close`（必要时 `close --clean`）后重新 `browser open --scene post` 重建 session，从失败关初始态分批重跑；最终 `12-levels-summary.json` 全部 PASS、0 error console，`recovers` 字段记录 L03/L04/L10/L12 共 10 次批次恢复。汇总 JSON **未逐次保存 close/open 命令与时间线**，本文不虚构操作明细。

---

## 9. 开源选型核查与未验证项

### 9.1 为什么不直接引第三方求解包（`11-klotski-oss-benchmark.md`）

- npm `klotski@4.0.0`（`src/hrd-games.json` 40 个预设）中只有 **15 个**是标准「1 关羽横块 + 4 竖将」十子配置，其余 25 个是 2–3 横块或 5 横块等变体（如「层层设防 102」「峰回路转 138」含 3 条横将），且存在两个同名「守口如瓶」「层层设防」不同坐标；
- 参考库 `klotski.js` 的剪枝 hash 在两关多算 1 步（73 vs 72、57 vs 56），步数与提示以自研纯位置规范化 BFS 为准；
- 公开数据中未核实到可靠出处的标准十子「兵临城下 / 五虎拦路」坐标，**未编造**，改用有明确出处的「兵临曹营（34 步）」等阵型；
- 结论（第 5.1 节）：**离线预计算 + 轻量自研运行时**最优；卡面禁止放求解器（Lynx 不保证 Worker、同步 BFS 会阻塞点击），落地页若做实时求解必须有节点/时间上限与降级，不默认依赖 Worker。

### 9.2 实测范围与未验证项（如实说明）

1. **已实跑**：12 关沙箱真实点击通关与三星、0 error console；L12 乱走 5 步脱困；悔棋、存档重载、重置二次确认与振动偏好；320×568 布局 rect；卡面 CTA 点击回执；离线 7 组断言（含 46,085 条解码抽样）。
2. **沙箱未覆盖**：① 手指触摸拖拽轨迹（CLI 仅 CDP 鼠标事件），拖动吸附仅 Node 单测；② `navigateToMiniProgram` 真机跳转与 `navigateToMiniProgramAppIdList` 白名单（沙箱能力 `unknown`，CTA 仅验证派发与 0 报错）；③ 真机 Lynx 卡面渲染、振动马达手感、中低端机提示解码耗时（评审文档记录的云主机 Node v22 数据为 7 轮中位约 **60–73ms**、首跑 81–94ms 含 JIT、纯 LZ77 解码中位约 38ms；真机中低端按 3–6 倍估约 180–440ms 仅为估算、未实测，不得写成真机数据）；④ 真机 WebView 的 `useActualTti` 消费情况未验证。
3. `12-levels-summary.json` 的 `sec` 含重试/等待，不能当作玩家通关用时；沙箱点击数 880 与离线基准 884 的口径差异已在第 4 节说明。

---

## 10. 可复用清单

**算法侧**

- [ ] 先冻结计步口径（一子一动 / 格步 / 直滑）与胜利坐标，再谈最少步与星级；
- [ ] 状态键按形状规范化（同形棋子排序），不要用实例下标 + 方向 hash 剪枝；
- [ ] 离线多源逆向 BFS 一次建全量策略表，端上只做解码 + Map 查表；表压缩用 K1C1/LZ77 等确定性格式并配同构 TS 解码器与抽样比对；
- [ ] 提示必须基于**当前局面**而非初始序列，覆盖整个可达分量，乱走才不失效；
- [ ] 每关证据落盘：`minSteps / visited / elapsed / 可达状态数 / 重放合法性 / 策略一致性`。

**产品与测试侧**

- [ ] 名局/招牌关可常驻直通，但深链不写解锁；解锁链只由真实通关推进；
- [ ] 设备偏好（振动）与进度存档分离，重置进度保留设备偏好；
- [ ] 沙箱序列由同源引擎离线生成，双端共享引擎文件并做字节相等断言；
- [ ] 每关真实点击到胜利 + HUD 步数/星级/console/截图四留证；CDP 超时按 close/open 重建 session 重跑，不盲点；
- [ ] 沙箱不能验证的能力（跳转、触摸、真机性能）明确列入真机验收，不写进「已通过」。

---

## 附：关键真实文件索引

| 用途 | 路径（相对 `/home/user/Doubao/projects/huarongdao-card/`） |
| --- | --- |
| 求解器 | `docs/klotski-ref/klotski_solver.py` |
| 关卡生成/策略表 | `docs/klotski-ref/generate_levels.py` |
| K1C1 编码脚本 | `docs/klotski-ref/encode_hints_k1c1.py` |
| 关卡证据 | `docs/klotski-ref/klotski-levels.json`、`level-verification.json` |
| 提示文本/压缩产物 | `docs/klotski-ref/klotski-hints-packed.txt`、`hints-k1c1-base64.txt` |
| 说明与口径 | `docs/klotski-ref/README.md` |
| 12 关实测汇总 | `docs/playtest/12-levels-summary.json` |
| 悔棋/存档/重置实测 | `docs/playtest/supplementary-a.json` |
| 窄屏/提示/CTA 实测 | `docs/playtest/supplementary-b.json` |
| 乱走脱困实测 | `docs/playtest/hint-escape-result.json` |
| CDP 故障日志 | `docs/playtest/playtest-log.jsonl` |
| 开源选型核查 | `docs/team/11-klotski-oss-benchmark.md` |
| 冻结契约（计步/存储/选择器） | `pintu-card/docs/docs/team/13-klotski-redo-and-contract.md`（数字拼图项目归档目录中的华容道重做契约副本；`huarongdao-card/docs/team/` 未保留该编号文件） |
| 端上引擎/关卡/解码 | `src/game/engine.ts`、`src/game/levels.ts`、`src/game/hints-codec.ts`、`src/game/hints-service.ts`、`src/game/klotski-hints.data.ts` |
| 存档/振动 | `src/game/storage.ts`、`src/game/vibrate.ts` |
| 落地页解锁/结算/选关 | `src/pages/index/index.tsx` |
| 离线测试 | `.tmp/klotski-tests/run-tests.mjs`、`gen-data.mjs`、`clicks-L*.json` |
