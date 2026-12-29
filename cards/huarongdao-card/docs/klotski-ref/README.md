# Klotski 离线 BFS 与关卡证据说明

本目录全部为**离线预研脚本与数据证据**（不在业务 bundle 内直接执行 BFS）。

## 文件清单
- `klotski_solver.py`：4×5 经典华容道纯标准库 BFS 引擎（同形状规范化：4 个 1×2 竖将等价、4 个 1×1 兵等价；曹操 2×2、关羽 2×1 唯一）。
  - 支持「一子一动」（单棋沿空位连续滑动，可连滑多格/拐弯，落子一次计 1 步）与单格步对照。
- `generate_levels.py`：从候选阵型池筛选 12 个**标准十子**经典阵型（严格排除三横将等变体），正向 BFS 求最少步与一条最短解，多源逆向 BFS 求全局最优提示策略表。
- `klotski-levels.json`：12 关完整证据（`id/level/name/grid/pieces(含姓名坐标)/minSteps/starThresholds/bfsVisitedUntilGoal/bfsElapsedMs/fullReachableStates/source/solution`）。
- `klotski-hints-packed.txt`：全局提示表（46,085 行，每行 15 字符：`key(10) + ':' + from(1) + to(1) + dist(2位hex)`），与正式/预览共用的紧凑编码规范见 `docs/team/13-klotski-redo-and-contract.md`。
- `level-verification.json`：并集状态规模（51,910，两个各 25,955 的独立连通分量）、胜利状态数（5,825）、策略表一致性校验结果。

## 横刀立马三种步数口径离线实测（防止把数字张冠李戴）
- **一子一动（连滑可拐弯）= 81 步**（找到解时已搜索规范化状态 23,960，搜索耗时约 1.1s，完整连通分量 25,955 状态）——本游戏采用口径，与民间「81 步」、`klotski.online` 返回的 81 个移动 token 及 Hi8 说明完全一致。
- **直滑不拐弯（1–2 格）= 90 步**。
- **每次只挪 1 格 = 116 格步**（Hi8 页面也明确写 116）。

## 交叉验证中发现的参考库问题（详见 `docs/team/11-klotski-oss-benchmark.md` 及主控核查）
- npm `klotski@4.0.0` 的 `src/hrd-games.json` 40 个预设里只有 **15 个**是标准「1 关羽横块 + 4 竖将」十子配置，其余 25 个是 2–3 个横块或 5 横块等变体（例如其「层层设防 102」「峰回路转 138」都含 3 条横将）；且存在两个同名「守口如瓶」「层层设防」不同坐标。
- 参考库 `klotski.js` 用「块下标 `i` + 上次移动方向 + 镜像 hash」做状态键并提前剪枝，在「并分三路」与「四面楚歌」上比纯位置规范化精确 BFS 多算 1 步（73 vs 72、57 vs 56）——因此本项目提示与最少步数一律以纯位置规范化精确 BFS + 逐步重放模拟校验为准，不照搬其 `step` 结果。
- 开源公开数据中未核实到可靠出处的标准十子「兵临城下 / 五虎拦路」坐标，**未编造**；选用同经典有明确出处的「兵临曹营（34 步）」等阵型。

复跑命令：`python3 docs/klotski-ref/generate_levels.py`（依赖同目录 `klotski_solver.py`，约 25 秒）。
