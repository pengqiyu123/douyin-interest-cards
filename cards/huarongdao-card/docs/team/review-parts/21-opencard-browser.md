# 21 · OpenCard 卡面形态 + 沙箱浏览器测试架构评审（只读）

> 范围：`card_7724616846107855656_ext`（`cardType=post`、`server_deploy_mode="none"`、`serviceDomain="open"`，见 `config/card-routing.json`）。本轮只做规范/源码核查、`/tmp` 离线纯逻辑验证与本评审文档；未改任何业务代码、配置、`package.json`、`scripts/`、`feed/`、`.dycard/`，未跑 pnpm/install/dev/verify/push/create，未执行 `browser open/act`。禁碰 `shuzi-huarongdao`；`shuijingqi-card` 仅只读参考。日期：2026-12-29。

## 0. 结论先行

1. **卡面可做轻量可玩棋盘，但只能点按**：`post-card-differences.md:28-36` 硬性禁止 touch/pointer/mouse/长按/拖拽/滑动/滚轮/双击及对应全局监听；卡面用 `useState` 内存态 + 邻格连通遍历（O(20)，非求解器 BFS）+ 纯 `onClick`。手指滑动双模式只允许出现在**落地页**（该禁令仅针对 post 的 OpenCard，`post-card-differences.md:46`）。
2. **两档适配首选「百分比棋子 + flex 余高棋盘 + JS 量测兜底」**：棋子外层定位盒用 `left/top/width/height` 百分比（`rendering.md:441-442` 支持 absolute），棋盘外框比例在 Lynx 能力表未确认 `aspect-ratio`/百分比 padding，建议照 `shuijingqi` 已过审做法用 `createSelectorQuery().boundingClientRect()` 量 `.widget-body` 后算 px（`widget.md:82` 明确许可，无效尺寸回退紧凑默认）；禁 `@media`（`rendering.md:51`、`widget.md:94`，lint 机械拦截）。
3. **CTA 唯一且命名建议差异化**：post 强制卡内有且仅有一个落地页跳转入口（`post-card-differences.md:48-56`），唯一合法调用是具名导入 `navigateToMiniProgram(taro,{path})`，**省略 appId**（SDK 用构建注入的 `APP_ID` 填充，`api.md`「跳转 API 语义边界」节，约 310–356 行）。宿主外壳 Button 已叫「破阵闯关」（`feed/feed-card.json`），卡内 CTA 建议改「进入完整名局」类差异化文案 + `data-testid="btn-enter"`；`docs/team/12-klotski-visual-direction.md:83-87` 曾定同名「破阵闯关」，与 `widget.md:5-6` 去重原则有张力，需主控修订，本评审不改文档。
4. **数据定论**：`deployMode=none` 下保留模板 `useLoad+useCardTaro+resolveCardData` 引导壳，把真实随包内容填入 `opencard/card-data/local-data.ts`（当前为 `null` 占位），**不得补发 `/api/dy_card/data`**（`server-artifacts.md:56`；`card-data-source.ts:4-6` 已直接 return 本地数据；`card-data.ts:96-103` `__noServer` 终态只走本地）。
5. **12 关点击序列离线验证通过**：按提示表 `(from,to)` 与「唯一直滑单击/两击落点」状态机模拟，12 关均恰好走 `minSteps` 步胜利；建议规则下总点击 **884** 次，单关最大 **L12=124** 次（38 次直滑 + 43 次两击）；若采用预览 HTML 的恒两击模型，L12=162 次（=81×2），全部关卡 ≤162。
6. **沙箱可自动化核心方案可行，但动画必须零位移过渡**：CLI 0.1.24 `run --steps` 每批 **1–30 个 argv 数组**（`cli.mjs:1057-1063`），`id:` 只匹配 `[data-testid]` 不匹配元素 `id`（`cli.mjs:160`、`preview-frame-action.mjs:256-258`）；点击前**不等待动画/稳定性**（`preview-frame-action.mjs:404-421`），`stable` 只比对文本与可视元素数量、不感知 transform 几何（`preview-session.mjs:309-312`；计数逻辑在 `inspect-preview-state.mjs:404-413`）。移动棋子的命中盒必须 `transition-duration:0ms`，动效只加在内层非命中视觉节点。
7. **沙箱内 CTA 跳转不得伪造成功**：`navigateToMiniProgram` 的 `web_simulator_support="unknown"`（`capability-index.json:44`）；`confirmed` 仅代表点击已派发（`commands.md:42`）。沙箱只核点击回执/console/route，落地页用 `open --page landing` 单独验，真机跳转与 `navigateToMiniProgramAppIdList` 留真机验收。

## 1. A · OpenCard 卡面形态裁决

### 1.1 壳层、FMP 与数据

- 必须保留模板壳层：根 `.widget-root`（100% 宽高、12px 圆角、1px 边、`overflow:hidden`，`opencard.md:247`；现样式 `opencard/src/pages/index/index.css:1-14`），唯一 FMP 标记 `__lynx_timing_flag="__lynx_timing_actual_fmp"` 挂在 `.widget-body`（模板 `index.tsx:64-80`，`opencard.md:36` 要求改前读全壳层并保留同级关系）。
- lint 命令以 `opencard.md:213` 为准：`pnpm --dir opencard run lint`（本轮禁跑，落地前必须实跑；widget-shell 机械校验底板，`opencard.md:287`）。
- 数据：`config/card-routing.json` 两域 Empty=true、`routes=[]`、`serviceDomain="open"`。`server-artifacts.md:56` 原文要求「将真实随包内容写入 `opencard/card-data/local-data.ts`，沿用 `resolveCardData()`；当 stateData 和 userInitialData 缺失或不可用时直接使用随包内容，**不得补发 `/api/dy_card/data`**」。当前 `card-data-source.ts:4-6` 的 `loadCardPayload` 已直接 `return localCardData`；`card-data.ts:96-103` 在 `__noServer` 终态以 `loadCardPayload(taro,false)` 走本地，无真实 `Network.request`。`shuijingqi` 已过审卡仍保留 `useLoad+useCardTaro+resolveCardData`（`shuijingqi-card/opencard/src/pages/index/index.tsx:203-213`），建议本卡照此保留引导壳，仅填实 `local-data.ts` 或让棋盘纯静态渲染（`cardData` 可为 null，模板已有 Empty 分支）。

### 1.2 343×436 / 343×300 两档自适应（不写 @media）

- 尺寸口径：小档 343×300、中档 370×442、大档 398×481（`widget.md:27`）；小档高度预算严格 ≤300，装不下先收辅助项（`widget.md:91`）；禁 `@media`（`rendering.md:51`，lint 拦）与屏幕高度推算（`widget.md:82`）。
- **棋子几何（纯百分比，两档通用）**：棋盘内框 `position:relative`（`rendering.md:441`），棋子外层定位盒绝对定位（`:442`，须显式 left/top）：
  - 格坐标 `(r,c)`：`left: c*25%`、`top: r*20%`、单格 `width:25%;height:20%`；曹操 `width:50%;height:40%`（r=0,c=1）、关羽 `width:50%;height:20%`、四将 `width:25%;height:40%`、兵 `25%×20%`。
  - 间隙用**内层视觉 View** 的 `margin:2-3px`（或外层 padding）表达，不要把 gap 算进百分比；`calc()` 仅允许长度属性（`rendering.md:639,671`），本方案可完全不用 calc。
  - 落点圆点同样用 `card-land-{r}-{c}` 绝对定位到对应格，尺寸取格的 28–36%，`pointer-events` 由真实 View 承接（Lynx 无伪元素，`::before/::after` 禁用，`rendering.md:558`）。
- **棋盘外框比例（需要量测兜底）**：4:5 固定比例在 `rendering.md` 能力表未确认 `aspect-ratio` 与百分比 padding  hack，不建议作为唯一方案。首选 flex 余高：`.widget-body` 纵向 flex，棋盘包裹层 `flex:1 1 0;min-height:0;display:flex;align-items:center;justify-content:center`，棋盘节点 `height:100%` + 宽度按 4:5 由 JS 量测；若量测不可用，回退紧凑固定 px（小档参考 `docs/team/12-klotski-visual-direction.md:83-88`：棋盘约 188×232、底部 44px 合并行；中档约 259×320）。
- **JS 量测许可与先例**：`widget.md:82` 允许 `useCardTaro` + `createSelectorQuery().select(...).boundingClientRect()` 量真实容器，无效尺寸用紧凑默认，且避免测量-重渲染循环。`shuijingqi` 实测即此方案：量 `.widget-body` 宽高后 `size=min(w,h-44-6)`、fallback 176px，棋盘 inline px（`shuijingqi-card/opencard/src/pages/index/index.tsx:218-249,392-397`；`DESIGN.md:64-65` 记录小档约 185px、中档 300–320px）。本卡可复用同一模式，但棋子内部仍用百分比，便于档位变化时只改棋盘外框 px。
- CSS 能力红线：`display:flex` 仅 View（`rendering.md:277`，Text 禁 flex 容器 `:55`）；`gap` 支持（`:317`）；`border-radius`（`:461`）、`linear-gradient`（`:646`）、CSS 变量（仅 `app.css` 可写 `:root`，`:550`）可用；`box-shadow` 仅标 supported（`:464`），**未细化多层/inset**，内阴影/立体边用真实 View + `border-bottom` 模拟（与 `12-klotski-visual-direction.md:39` 一致）；`writing-mode` 禁用（`:495`），四将姓名用两个 Text 上下排（`12-...md:45`）；`overflow:hidden` 仅根圆角裁切/单行省略/隐藏含 Text 子树（`:465`），禁 auto/scroll。

### 1.3 卡面交互：仅点击，一行 touch 都不碰

- 禁用事件/组件清单（`post-card-differences.md:31-33,36`，同时约束 JSX 属性、props 透传、内联样式、导入别名与全局监听）：
  - 事件：`onTouchStart/onTouchMove/onTouchEnd/onTouchCancel`、`onPointerDown/Move/Up/Cancel`、`onMouseDown/Move/Up/Wheel`、`onLongPress`、`onDoubleClick`、拖拽/滑动/滚轮事件，以及 `addEventListener('touchstart'...)` 等全局注册与事件总线；按压态不得用 touch 回调模拟。
  - 组件/样式：`Swiper/SwiperItem/Slider`、`scrollX/scrollY`、`overflow:auto/scroll`；不接管宿主滑动。
  - 合法：SDK 支持的 `onClick`/`onTap` 及 Catch 写法（`:30`）；生命周期、图片加载、失败回调不受影响（`:34`）。
- **卡面玩法（纯内存）**：固定展示「横刀立马」初局（`docs/klotski-ref/klotski-levels.json` L12 pieces，曹操 (0,1)），`useState` 存棋子坐标与选中 id；可达落点用邻格连通遍历（同 `klotski_solver.py:64-91` 的 BFS 语义，仅算当前一枚棋、O(20)，**不是**全状态求解 BFS，也不读提示表、不写 localStorage/Taro storage）。
- 建议采用与落地页一致的「唯一直滑单击」规则（两端同一纯函数，离线脚本已验证，见第 2 节）：
  - `reachableSquares(pieceId)`：其余棋子固定，当前棋左上角四邻平移、footprint 不重叠不越界，连通分量去掉起点即全部合法落点（天然含连滑、拐弯，跨格落点只算 1 步）。
  - 集合大小 **=1**：单击棋子直接滑到该格，计 1 步（不显示圆点）；**>1**：单击只选中并渲染 `card-land-{r}-{c}` 圆点，再点落点滑动计 1 步；点已选棋子取消，点另一枚切换选中。
  - 曹操左上到 `(3,1)`：显示轻量提示条 `card-win-tip`「曹操脱困！点下方按钮挑战更多名局」+ `card-btn-restart-demo`「重开演示」（**重开只重置内存局，不跳转**；业务按钮不计入 CTA 数量，`post-card-differences.md:54`）。卡面不弹模态、不加第二个跳转入口（与 `12-...md:94` 一致）。
- **落地页例外**：`post-card-differences.md:46` 明确禁令仅针对 post 的 OpenCard，落地页（root `src/pages/index/index.tsx`，当前空白模板）可做「手指触摸滑牌 + 点选落点」双模式；但沙箱 CLI 只派发 CDP 鼠标事件（`preview-frame-action.mjs:651-673`），**触摸滑动无法用 `browser run` 自动化**，只能真机/手动验；两套手势应共用同一个 `tapPiece/tapLanding` 纯移动解析函数，自动化回归覆盖点击模式即可。

### 1.4 唯一 CTA、命名与跳转参数

- 数量：卡面**有且仅有一个**落地页跳转入口，按实际跳转行为计数，Button/自绘 View/文字/图标均算；答题、重开等不跳转按钮不计（`post-card-differences.md:48-56`）。
- 跳转实现（`api.md`「跳转 API 语义边界」节，约 310–356 行）：
  - 具名导入 `import { navigateToMiniProgram } from "@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard"`，在 `useCardTaro((taro)=>{...})` callback 内调 `navigateToMiniProgram(taro,{ path:"pages/index/index" })`；不得用 root `Taro.xxx`、不得新建 utils 导航封装。
  - **通常省略 `appId`**：SDK 用构建注入的全局 `APP_ID` 填充；显式空字符串会原样转发，故不要写 `appId:""`，也不要从 `feed-card.json` 手抄 `AppID=tt70c1067cee8ceea301`（该值是宿主小程序 AppID，`CardAppID=ttb035c6882e782e5b22` 是卡 ID，二者不互替，见 `api.md` APP_ID 节）。能力原子文档 `api/navigate-to-mini-program.md` 中「appId 必填/printf 写空串」是旧通用描述，与新 `api.md` 冲突时以 `api.md` 为准。
  - `path` 可带 query：建议 `pages/index/index?from=card&level=12`（卡面承接横刀立马，落地页 `useLoad` 校验 `level`，非法/缺失回退 L01；动态值 `encodeURIComponent`）。
  - 若存在 `preloadMiniApp` 必须移除（`api.md:354`）；已读模板 `index.tsx` 全文与 `opencard/src` 文件清单，当前无该调用。
  - 禁用 `openSchema`、`ChannelVideo`、`navigateToVideoView`（`post-card-differences.md:42-44`）。
- **命名冲突裁决建议**：`widget.md:5-6` 要求 Widget 不重复宿主业务标题与同语义入口；宿主外壳已有标题「经典华容道」与底部 Button「破阵闯关」（`feed/feed-card.json`），故卡面**不渲染「经典华容道」标题 Text**，卡内唯一 CTA 建议用差异化文案「进入完整名局」或「挑战 12 关棋盘」（`data-testid="btn-enter"`，同时写 `id="btn-enter"`）。`docs/team/12-klotski-visual-direction.md:83-87` 曾规划卡内 CTA 同名「破阵闯关」，需主控确认修订；`shuijingqi` 卡内 CTA 与宿主 Button 同为「开始闯关」（`shuijingqi-card/opencard/src/pages/index/index.tsx:520-524` 与其 `feed/feed-card.json` 均已核实）且已过审，说明机械 lint 不拦同文案，但本任务明确要求避免混淆，不建议照搬。

### 1.5 选关解锁与振动开关（追加拍板）

- **解锁规则（仅落地页持久化）**：L01 开放；通关第 N 关解锁第 N+1 关；**L12「横刀立马」名局常驻开放**（承接卡面 `?level=12` 跳入）。解锁集合可实现为 `{1,12} ∪ {n+1 | n 已通关}`。关卡项 `pc-level-{n}` 对未解锁项加 `data-locked="true"` 且点击不进关（可轻微抖动提示）；`pc-btn-reset-progress` → 二次确认 `pc-btn-confirm-reset` 清空进度并恢复初始集合。存储只用落地页 `Taro.getStorageSync/setStorageSync` 包 try/catch + 内存降级（`docs/team/11-klotski-oss-benchmark.md:204`），卡面零存储。
- **振动开关只放落地页**：`pc-btn-vibrate`，文案固定 `震动：开` / `震动：关`（全角冒号，测试按精确子串匹配）；调用 `Taro.vibrateShort` 包 try/catch 与能力判断，H5/沙箱静默降级，真机验收。**卡面不放开关、不调振动**：`12-...md:83-87` 的 343×300 预算已排满 300px（8+232+8+44+8），再塞开关会挤压棋盘，且卡面仅点击交互。

## 2. B · 12 关固定点击序列离线验证（/tmp 脚本，跑完已删）

### 2.1 模拟方法

- 数据源：`docs/klotski-ref/klotski-levels.json`（12 关 pieces 初始坐标 + 最优 `solution[{from,to,cls}]` + `minSteps`），并以 `klotski-hints-packed.txt`（46085 行，`key10:from1to1dist2hex`，解析口径同 `docs/preview-klotski-reference.html:46451`）交叉验证。
- 纯函数状态机：`reachableSquares(pid)` 复刻 `klotski_solver.py:64-91`（邻格平移 + footprint 碰撞，连通分量去起点）；`tapPiece(pid)`：R=1 直接落子计 1 步并发 1 个点击 `piece:<id>`，R>1 仅选中并发 1 个点击；`tapLanding(r,c)`：校验落点在 R 内后落子、计 1 步并发 `land:<r>-<c>`。每步移动后断言棋子坐标 == solution.to，终局断言曹操 `(3,1)`、移动数 == `minSteps`。
- 另用 packed 提示表**独立驱动**（不看 JSON solution：每状态按 10 字符规范键查 `from/to`，找左上格==from 的棋子执行），验证提示表本身可通关。

### 2.2 结果（脚本实测，非估计）

| 关 | 名称 | minSteps | 生成点击数 | 直滑步(R=1) | 两击步(R>1) | packed 独立驱动 |
| -- | -- | --: | --: | --: | --: | --: |
| L01 | 小试牛刀 | 13 | 19 | 7 | 6 | 13 步胜 |
| L02 | 捷足先登 | 32 | 50 | 14 | 18 | 32 步胜 |
| L03 | 兵分三路 | 32 | 48 | 16 | 16 | 32 步胜 |
| L04 | 兵临曹营 | 34 | 51 | 17 | 17 | 34 步胜 |
| L05 | 一路顺风 | 39 | 54 | 24 | 15 | 39 步胜 |
| L06 | 雨声淅沥 | 47 | 65 | 29 | 18 | 47 步胜 |
| L07 | 四面楚歌 | 56 | 82 | 30 | 26 | 56 步胜 |
| L08 | 齐头并进 | 60 | 91 | 29 | 31 | 60 步胜 |
| L09 | 围而不歼 | 62 | 86 | 38 | 24 | 62 步胜 |
| L10 | 指挥若定 | 70 | 106 | 34 | 36 | 70 步胜 |
| L11 | 将拥曹营 | 72 | 108 | 36 | 36 | 72 步胜 |
| L12 | 横刀立马 | 81 | **124** | 38 | 43 | 81 步胜 |

- 合计 **884 次点击**；单关最大 **124（L12）≤162**。若卡面/落地页采用预览 HTML 现有的「恒两击」模型（`preview-klotski-reference.html:46901-46925` 总是先选中再点落点，无直滑），点击数=2×步数，L12=162、全部 ≤162。**建议实现唯一直滑规则以减少约 23% 点击**（884 vs 1170），但两端规则必须一致，否则离线序列失效。
- packed 表与 JSON solution 在同状态逐步 `from/to` 完全一致的比例为 76/81（L12）等（如 L01 8/13），差异来自并列最优解的选路不同；packed 独立驱动 12 关均恰好 `minSteps` 胜利，证明提示表与最优口径自洽。计步口径为「一子一动（可连滑/拐弯）=1 步」，与 `klotski-levels.json` 的 `minSteps` 一致；`docs/team/11-klotski-oss-benchmark.md:223` 旧述「单格 85/116」口径已被本轮脚本与 README 复核覆盖，测试断言以 81 为准。
- 序列可直接序列化为 CLI `run --steps` 的 argv 数组（每项 `["act","click","--target","id:pc-piece-s1","--in","landing"]` 等），文件放 `/tmp` 或 `.dycard/`（CLI 产物目录），**不入库、不进 `scripts/`**。

## 3. C · 沙箱浏览器 CLI 测试契约（v0.1.24 源码硬证据）

### 3.1 选择器：`id:` 只认 data-testid

- 参数解析 `cli.mjs:147-167`：正则 `^(text|css|id|ref|xy):(.+)$`，`:160` 映射 `id → by:'test-id'`。
- 实际查询 `preview-frame-action.mjs:256-258`：`test-id` 只执行 `all('[data-testid="..."]')`，**不匹配元素 `id` 属性**；`css:` 才走 `querySelectorAll`（`:257`）。因此测试契约必须写 `data-testid`；建议同时写同名 `id`（便于 `css:#pc-cao`、`read map` 与可读性）。
- 规范允许 `id`/`data-*` 公共属性（`components.md:24`），`Button` 在 OpenCard 白名单且可普通点击（`components.md:17,79-83`；注意这与落地页 WebView 禁 Taro Button 是两套规则，落地页按主应用规范）。工程未装 node_modules，**未能实跑 SDK eslint 确认无 `data-testid` 禁用规则**；现有证据为规范明确允许，落地前以 `pnpm --dir opencard run lint` 复核（本轮禁跑）。

### 3.2 点击前无动画等待 + stable 不感知几何（动画硬建议）

- 点击执行链：`preview-frame-action.mjs:404-421` 先 `scrollIntoView({behavior:'instant'})`（`:408-409`，注释明确不等待 smooth 滚动），随即读一次 `getBoundingClientRect()` 并做中心点 `elementFromPoint` 命中检测；被遮挡/越界直接失败 `target-covered-or-outside-viewport`（`:413-420`），**不派发点击**；通过后 `:651-673` 用该一次性 rect 派发 CDP mouseMoved/Pressed/Released。全程无动画/稳定性等待。
- `--expect stable` 的判定：`preview-session.mjs:309-312` 签名只含 `frameId + document.text（截断 12000 字符）+ frameElementUrl + visualElements`；`visualElements` 是可见 canvas/img/svg/video/带背景图元素的**数量**（`inspect-preview-state.mjs:404-413`），**不含位置/transform**；两次轮询签名一致即通过（`preview-session.mjs:315,321-324`，默认 `stablePasses=2`，`cli.mjs:184-192`）。故棋子滑动动画期间 `stable` 可能已满足，不能用来等位移结束。
- **硬建议（按优先级）**：
  1. 承载 `data-testid` 与 `onClick` 的**外层定位/命中盒**位移过渡设为 `transition-duration:0ms`（或完全不写 transition）；位移直接改 `left/top` 或 `transform` 但不做动画，保证下一次点击读到的 rect 已就位。
  2. 若要动效，只加在**内层视觉节点**的 `transform/opacity`（`rendering.md:61,719-725` 推荐），内层不承担命中盒、不影响外层 rect；胜利礼花/弹层动画同理放在非目标层。
  3. 若业务坚持外层 ≤120ms 滑动，则每个移动点击后在同批 argv 追加 `["wait","ms:150"]`（`ms:` 条件 1–30000，`cli.mjs:175-178`；`act wait` 见 `cli.mjs:750-756`），或把过渡压到 ≤120ms 并 `wait ms:200`；`wait` 也占 30 步额度。
  4. 出现 `target-covered-or-outside-viewport` 属点击前失败、未派发（`preview-frame-action.mjs:415-420`；CLI 对未派发 ACTION_FAILED 允许重试，`cli.mjs:757-761` 附近注释），等待后重跑该批即可，不要连续盲点。

### 3.3 `run --steps` 批次与超时

- 每批 **1–30 个 argv 数组**，超限报 `split them into several run calls`（`cli.mjs:1057-1063`）；支持 `{"steps":[...]}` 包裹（`:1058-1059`）；每步是一个完整 argv（如 `["act","click","--target","id:pc-piece-s1","--in","landing","--expect","text:步数 1"]`），`--expect` 挂在同一步内不额外占步。
- 首败即停（`cli.mjs:1084-1088`）；`run` 若自己开了 session，结束（含失败）自动 close，`--keep-open` 保留（`:1091-1099`）。**推荐先手动 `browser open --scene post` 建常驻 session，再分多批 `run`**（`run` 自动追加 `--session`，`:1076`；手动 open 时 `wasOpen=true` 不会被自动关）。
- 超时：默认单命令 30s、`open` 60s（`cli.mjs:1162`）；action 子进程额外 +15s（`:757-758`）；`--timeout` 上限 600s（`cli.mjs:138-145`）。
- 批次容量建议：每批 ≤24 个点击 argv，给 `wait ms:`/`expect`/截图留额度；按此 L12（124 击）分 **6 批**，12 关合计 884 击约 37–40 批（另加选关/下一关/断言步骤）。每关流程：`open --page landing`（或 `--in landing` 切换）→ 点 `pc-level-{n}`（L12 可由卡面 CTA query 直达）→ 按该关序列分批 run → 末批 `--expect text:曹操脱困` 并 `read state` 核对步数/星级 → 点 `pc-btn-next` 进下一关（或 `pc-btn-again` 重玩）。

### 3.4 统一 id + data-testid 契约与可见断言文本

- 卡面（`--in card`，`commands.md:22`）：棋盘 `card-board`；棋子 `card-piece-cao/guan/v1..v4/s1..s4`；落点 `card-land-{r}-{c}`（选中态才渲染）；`card-btn-restart-demo`；胜利条 `card-win-tip`；**唯一跳转** `btn-enter`。
- 落地页（`--in landing`）：`pc-board`；棋子 `pc-piece-{id}`；落点 `pc-land-{r}-{c}`；`pc-btn-hint/undo/restart/levels/vibrate`；关卡项 `pc-level-{1..12}`（锁定加 `data-locked="true"`）；HUD `pc-hud-level`、`pc-hud-moves`；胜利层 `pc-win-overlay`；`pc-btn-next/again/close-win`；重置 `pc-btn-reset-progress`、`pc-btn-confirm-reset`。
- 断言文本需落地页统一为可被 `text:`/`gone:` 匹配的稳定格式（`commands.md:24`；`text:` 做规范化子串匹配，标点需一致）：
  - 关卡：`第 12 关`（预览 HTML:46878 已是 `第 ${lv.level} 关`，可直接对齐）。
  - 步数：`步数 81`（预览 HUD 现用「本次 N 步」`preview-klotski-reference.html:46792`，落地页需统一成 `步数 N` 或测试改用 `read state --fields` 正则提取，`commands.md:53`）。
  - 胜利：`曹操脱困`（预览 HTML:46800 已有）；星级在胜利弹层显式渲染 `★★★` 文本节点（预览关卡项 `★`.repeat 见 `:46878`，弹层需补），用于 `text:★★★` 与 `gone:pc-win-overlay` 类断言。
  - 振动：`震动：开` / `震动：关`（全角冒号，勿用半角）。
- 卡面测试：`open --scene post --page card`（`commands.md:96`，post 是 scene 不是 `--in`）后用 `--in card` 点 `card-piece-*`/`card-land-*`，验证选中圆点、直滑、重开演示；卡面不跑 12 关全量（只演示 L12 初局）。

### 3.5 CTA 沙箱验证与不伪造跳转

- 步骤（`commands.md:71-78` 给的官方流程）：`open --scene post --page card` → `act click --target id:btn-enter --in card` → 看回执 `outcome=confirmed`（仅表示派发，`commands.md:42`）→ `read console --level all` 与 `read network`（`commands.md:55-56`）查 SDK 报错；若路由真变化，`wait route:pages/index/index`（`cli.mjs:174` 校验格式）并 `read text --in landing` 核对 `第 12 关` 与 `?from=card&level=12` 生效。
- 若纯浏览器宿主拦截跳转（`commands.md:22` 明确预览里点宿主外壳按钮不跳转；卡内 SDK 跳转在沙箱同样可能无宿主容器），**不得记为跳转成功**：以 `open --page landing` 单独验证落地页与 query 可达，卡内只记录「点击已派发、沙箱未观测到路由变化」。能力索引标注 `web_simulator_support="unknown"`（`capability-index.json:44`），原子文档列原生最低基础库 1.15.0、需 `app.json` 的 `navigateToMiniProgramAppIdList`（≤10），错误码 113502（不在白名单）/113501（不能跳自己）/113595（用户取消）/113583（权限）（`api/navigate-to-mini-program.md`）。真机/扫码预览的跳转与白名单留作未验证项。
- 宿主外壳按钮属 `--in host`，预览不跳转（`commands.md:22`）；测试不要用 `text:破阵闯关` 在卡面定位 CTA（host 同文案会造成重复匹配，且 `id:` 不跨 scope），一律 `id:btn-enter --in card`。

## 4. 未验证项与本轮边界

- 未跑 `pnpm --dir opencard run lint`（硬边界）：`data-testid`/`id` 保留与 post 手势 lint 规则以实跑为准；规范层证据为 `components.md:24` 允许公共属性、`post-card-differences.md:58-62` 由 SDK eslint 工厂按 `VIBECODING_CARD_TYPE=post` 校验。
- 未做真机 Lynx 验证：百分比定位、`createSelectorQuery` 量测、`box-shadow` 多层/inset、CSS 变量、`data-testid` 在 Lynx 产物的表现均以真机/预览为准；沙箱浏览器测的是 H5/WebView 文档（`.widget-root`）。
- 沙箱内 `navigateToMiniProgram` 真实跳转、落地页触摸滑牌、振动 API 均未验证（见 1.3、1.5、3.5）。
- 离线脚本 `/tmp/validate_klotski_clicks.py` 已按要求运行后删除，工程内无新增临时文件；本评审是本轮唯一写入工程的文件。
