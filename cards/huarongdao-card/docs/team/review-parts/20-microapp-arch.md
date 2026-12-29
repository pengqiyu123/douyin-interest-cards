# 20 · 经典华容道 MicroApp 落地页架构评审（蓝队提案 + 自检）

- 工程：`/home/user/Doubao/projects/huarongdao-card`（AppID `tt70c1067cee8ceea301`，projectId `card_7724616846107855656_ext`，`cardType=post`）
- 范围：仅只读核查 + 本评审文档；未改任何业务代码/配置，未运行 pnpm/npm install/dev/verify/push/create，未读 `shuzi-huarongdao`；`shuijingqi-card` 仅只读参考。
- 日期：2026-12-29。引用路径均相对工程根；行号为本次核查时实际行号。

## 0. 结论速览（蓝队推荐参数）

| 议题 | 推荐结论 |
| --- | --- |
| 渲染器 | 落地页 `src/` = WebView（Taro+React+Tailwind+SDK UI），`landing-renderer.mjs pages/index/index` 实测返回 `{"renderer":"webview",...}`；卡面 `opencard/` = OpenCard，两端手势红线不同 |
| 提示表 | 采用 **K1C1 自定义压缩 + Base64**：**225,936 字符**（原始 737,359B），独立 TS 模块懒加载，首次点提示或首屏空闲预热，Map 只建一次；Node 实测中位约 60–73ms（云主机，非真机） |
| 存档 | 键 `klotski_save_v1`，schema `{v:1,unlocked,starsByLevel,bestSteps,totalWins,achievements,vibrateOn}`，全部 `Taro.get/set/removeStorageSync` 包 try/catch，禁 `window.localStorage` |
| 解锁 | L01 初始开放；通关第 N 关解锁 N+1（`unlocked=max(unlocked,min(11,level+1))`）；**L12 横刀立马常驻开放**；URL 合法 `level=1..12` 仅本次直达、不写 `unlocked`，成绩正常落盘 |
| 页面参数 | `useLoad(options)` 解析 `level`（正则 `^(?:[1-9]|1[0-2])$`）与 `from=card`（仅标记）；缺失/非法进选关页 |
| 交互模式 | 落地页**点选落点 + 手指拖动双模式并存**，共用同一 `attemptMove` 状态机；卡面 `opencard/` **只能点按**（禁 touchmove/拖拽） |
| 振动 | `btn-vibrate` 开关，文案 `震动：开/关`，存 `vibrateOn` 默认 `true`；手势同步回调内触发 `Taro.vibrateShort`，失败 `console.warn` 降级 |
| 组件/CSS | 通用按钮用 SDK Button（`@open-dy/vibecoding-sdk-taro/ui/button`）；棋子等游戏元素可用 View+onClick；禁固定 px 任意值，动态定位用 inline style；顶部深木色须把 `navigationBarTextStyle` 改 `white` |
| 首屏 | 不配置 `preloadDataList`（无首屏远端资源）；建议接入 `useActualTti(...,'page','game_ready')`，但 WebView 真机上报待验 |
| 服务端 | 保持 `server_deploy_mode:"none"` + 双 Empty `true` + `routes:[]` + `serviceDomain:"open"`；无 `/api/dy_card/data` 请求，不删 `__noServer` 骨架 |
| 日志 | 滑牌/悔棋/存档/选关/振动均属本地无副作用 UI，正常路径 0 条业务日志；仅存储/解码等异常 `console.warn` |
| 隐私/域名/库 | 无用户信息 JSAPI、无请求、无云库，不新增域名/不开库；但隐私协议当前为空，发布前至少补 1 条（建议 id=1） |

## 1. 工程形态与只读基线

- `config/card-routing.json:3-13`：`cardType:"post"`、`cardData.serviceDomain:"open"`、`routes:[]`、`serverArtifacts` 两 Empty 均 `true`、`server_deploy_mode:"none"`。
- CLI `interest-card-cli status --runtime --json`（0.1.24，只读）：`deployPolicy.deployMode="none"`、`cloudInitAllowed=false`、`database.hasCalledInit=false`；`sandboxEnv.databaseType=cloud_database` 且 `hasDouyinCloudDevEnvId=true`、Prod=false——**仅记录，不得据此初始化云数据库**。
- `src/app.config.ts:1-12`：仅 `pages/index/index`，`navigationStyle:"custom"`、`navigationBarTextStyle:"black"`，**无 `preloadDataList`**；`src/pages/index/index.config.ts:1-5` 同为 custom+black（页面配置为最终值，见 §4）。
- `src/network.ts` 仅 `createMicroappClient` 导出 `Network`，全 `src/` 无调用；`opencard/src/services/card-data-source.ts:3-5` 的 `loadCardPayload` 直接 `return localCardData`，而 `opencard/card-data/local-data.ts:4` 为 `export const localCardData: CardData | null = null`（卡面当前走模板 Empty 态，符合 `server-artifacts.md:54`「本地内容未实现时保持 null 展示 Empty」）。
- `feed/feed-card.json`：`DataFetchMode:"dynamic"`（须保留，`server-artifacts.md:124`）、`Button:"破阵闯关"`、`ContentInfoList[0].PageIndex="pages/index/index"`；背景图/BGM 为 `lf-aihub.douyinpic.com` / `lf-aihub.douyinvod.com` 稳定无签名 URL。
- 工程未安装 `node_modules`（本轮未执行安装），SDK 实际导出、TS 类型、构建拆包均无法本地核验，相关结论已标注「待装依赖/真机验证」。

## 2. A · 提示表体积、压缩规格与懒加载

### 2.1 数据画像（`docs/klotski-ref/klotski-hints-packed.txt`）

- 737,359 字节、46,085 条（`wc -l` 46084 因末行无换行），每行定长 15 字符 `KKKKKKKKKK:FMDD`：10 位 key + `:` + from + to + 2 位 hex dist。
- key 唯一且字典序排列；字符表为 `0123456789abcdefghij`（20 符号，每 key 10 个不重复字符）；相邻 key 平均公共前缀 7.464（前缀长度分布：0:10、1:104、2:356、3:622、4:1345、5:1463、6:6749、7:9447、8:11916、9:14072）；dist 为 hex `01`–`5d`（1–93）。

### 2.2 实测体积（Python 3 与 Node v22 双端验证）

| 方案 | 原始字节 | 标准 Base64 字符数 | 说明 |
| --- | ---: | ---: | --- |
| 原文 txt | 737,359 | 983,148 | 基线 |
| A：前缀字节流（`K1A1`+count+每条 p/后缀/3 字节移动） | 301,222 | 401,632 | 结构最简 |
| B：位打包（p 4bit、后缀/移动符号 5bit、dist 8bit） | 199,788 | 266,384 | 位运算多 |
| **C：A 去头 body + 自定义 LZ77 位流（推荐）** | **169,452** | **225,936** | 压缩器 Python 约 527ms，解码见 2.4 |
| D：B + LZ77 | 205,416 | 273,888 | 反而大于 C，弃用 |
| 参考：zlib9(A) / gzip9(原文) / xz9(原文) | 131,353 / 188,381 / 101,404 | 175,140 / 251,176 / 135,208 | 运行时无第三方包且未确认 `DecompressionStream`，仅作上限参考，不采用 |

### 2.3 K1C1 精确算法规格（纯 TS 可实现，解压约 55 行）

1. 外层容器：`[0..3]` magic ASCII `K1C1`；`[4..7]` uint32 LE = 未压缩 body 长度（实测 **301,218**，即 A 方案去掉 `K1A1` 4 字节头后的 `count + records`）；`[8..]` 为 LZ77 位流。
2. LZ77 位流（MSB 优先，末字节零填充，解码器按 `bodyLen` 停止）：每个 token 先 1 个 flag 位——`0` = 字面量，后接 8bit 字节；`1` = 匹配，后接 12bit `offset-1`（窗口 4096，offset 1..4096）+ 4bit `length-3`（长度 3..18）。
3. 解压后 body：uint32 LE `count`（46,085），随后逐条记录：`p`（uint8，与上一 key 的公共前缀长度 0..10，首条为 0）+ `(10-p)` 字节 ASCII 后缀 + `from`、`to` 各 1 字节 + `dist` 1 字节；重建 `key = prevKey.slice(0,p) + suffix`，再令 `prevKey=key`。
4. Base64 解码优先用 `Taro.base64ToArrayBuffer`（能力原子 `capability/references/microapp/api/base64-to-array-buffer.md:10` 最低基础库 1.0.0、同步、无需授权），异常时内置约 15 行标准 Base64 表兜底；禁止依赖 `window.atob` 作为唯一通道。

### 2.4 校验结论、耗时与运行时方案

- Python 往返：C 解压 body 与 A 去头载荷逐字节一致；A 重建全文 **46,085 行 / 737,359 字节与原文 100% 一致**。
- Node 等价 TS 解码器（`/tmp/hints_decode.mjs`，验证后已清理）：构建 `Map<key, "from+to+distHex">` 共 **46,085 条，与原文逐行比对 mismatch=0**；两次运行 7 轮中位约 **60–73ms**（首跑 81–94ms，含 JIT 预热），其中纯 LZ77 解码中位约 38ms。该数据来自云主机 Node v22，**真机中低端估约 3–6 倍（约 180–440ms，未实测，仅估算）**。
- 落地方式：`src/game/klotski-hints.data.ts` 只导出 `HINTS_B64` 字符串（225,936 字符），`src/game/hints-codec.ts` 负责解码与 Map 缓存；首次点「提示」时 `await import()` 动态加载（若 Taro 构建不拆 chunk，则 226KB 仍进主包但不占首屏执行，包体以 `pnpm build` 产物为准，本轮未运行），或在棋盘首屏可交互后用 `setTimeout` 空闲预热（不得早于 `first-screen.md:53` 的 ready 三条件）；模块级 `let pending: Promise<Map>|null` 复用，点击期间显示「提示计算中」Loading，解码失败给可重试提示（`audit-compliance.md:31-34`、`fullstack.md:636`）。
- 内存粗估（未真机 profiling）：Base64 字符串 UTF-16 约 452KB + 解码 body 301KB + Map 46,085 条（key/value 字符串与 entry）约 4–7MB，峰值 <10MB 量级；Map 建一次常驻，页面卸载随实例回收。

## 3. B · 存储、页面参数、解锁规则与振动

### 3.1 存档 schema 与读写

- 固定键 `klotski_save_v1`（`set-storage-sync.md:8,10` 同步、基础库 1.0.0；单条超限错误 117801、总限 10MB 错误 117802，见 `set-storage-sync.md:33,36`；缺 key 读取报 100599，见 `get-storage-sync.md:33`；重置用 `remove-storage-sync.md:3`）。
- schema：`{ v:1, unlocked:number, starsByLevel:Record<number,0|1|2|3>, bestSteps:Record<number,number>, totalWins:number, achievements:string[], vibrateOn:boolean }`；默认 `{v:1,unlocked:1,starsByLevel:{},bestSteps:{},totalWins:0,achievements:[],vibrateOn:true}`，旧档缺 `vibrateOn` 迁移为 `true`。
- 读写均 `try/catch`：读取校验 `v===1` 与字段类型，损坏回退默认并 `console.warn`；写入失败 `console.warn` + `Taro.showToast({title:'存档失败',icon:'none'})`；重置必须先弹二次确认层，确认后 `removeStorageSync` 并重置内存态。禁止直接 `window.localStorage`（`fullstack.md:111` 禁浏览器 DOM/H5 降级，存储走 Taro 原子通道）。

### 3.2 页面参数与解锁规则（定死，避免选关矛盾）

- 用 `import Taro, { useLoad } from '@tarojs/taro'`（`fullstack.md:101-108`：Taro 默认导入、Hook 具名导入；能力索引 449 条中无 router query 原子，`useLoad` 属框架生命周期，OpenCard 侧 `references/opencard/runtime.md:34` 亦为 `useLoad((query,data))` 形态）。
- `useLoad(options)` 解析 `options.level`（字符串，正则 `^(?:[1-9]|1[0-2])$`）与 `options.from`（仅来源标记，不参与逻辑）。
- 规则：① 无/非法 `level` → 进选关页（L01 初始可玩、L12 常驻可见）；② 合法 `level=1..12` → 本次直接开局（覆盖卡面 `?from=card&level=12` 演示「破阵闯关」），**进入动作不写 `unlocked`**；③ 通关结算时若 `level<=11`，`unlocked=max(unlocked,min(11,level+1))`，L12 通关不改 `unlocked`；星级/步数/胜场/成就正常落盘；④ 选关页开放判定 `level===12 || level<=unlocked`，因此深链试玩未解锁关并通关后，选关状态与成绩一致，不会出现「直达后选关仍锁但已通关」的矛盾；⑤ `from=card` 不写存档。卡面「破阵闯关」进 L12 因 L12 恒开而在任何存档状态下都自洽，满足 `audit-compliance.md:80-85` 的承诺兑现与状态互通。

### 3.3 振动反馈（`btn-vibrate`）

- 开关为 SDK Button，`id="btn-vibrate"`，文案随状态切换 `震动：开` / `震动：关`；点击切换 `vibrateOn` 并立即持久化（写盘失败仅 warn，不回滚开关）。
- 原子 `capability/references/microapp/api/vibrate-short.md`：无参数、无需授权、最低基础库 1.0.0（`:10-19`），错误码 119501（vibrator disable）、119583（无权限）。按其 Taro 示例类型断言：`const t = Taro as unknown as { vibrateShort?: (o?: { fail?: (e:unknown)=>void })=>void }`，`typeof t.vibrateShort==='function'` 才调用，`fail` 与异常路径统一 `console.warn('[klotski] vibrate unavailable', code)`（**用 warn 不用 error**，避免沙箱浏览器 119501 刷 error console；`microapp.md:306` 要求异常路径打印可定位信息）。
- 仅在 `vibrateOn===true` 且用户手势同步调用栈内触发：滑牌提交成功、脱困/通关等关键反馈；每次有效移动最多一次，**禁止在 `touchmove` 每帧触发**（高频 UI 约束见 `business-logging.md:25`，振动同理节流）。
- 已过审先例：`shuijingqi-card/src/lib/sfx.ts:85-98` 用 `globalThis.tt` + `typeof` 守卫 + try/catch 封装振动，调用点在 `index.tsx:321/386/390/415`（落子/胜负）；该先例传了 `{type:'light'}`，本工程 skill 原子标注无参数，**以本项目文档为准不传 type**。

## 4. C · WebView 组件、CSS 红线与触摸交互

### 4.1 组件与 Button 契约

- `View/Text/Image` 用 `@tarojs/components`（`microapp.md:157`、`microapp-webview/SKILL.md:40`）；普通按钮（提示/撤销/重置/选关/确认/震动/关闭）必须从 `@open-dy/vibecoding-sdk-taro/ui/button` 导入 `Button`，禁止在 `src/pages/**` 从 `@tarojs/components` 导入 `Button/Input/...`（`microapp.md:155`、`WV:38`，ESLint `no-restricted-syntax`）。棋盘棋子、木牌等游戏专属可点元素可用业务 `View`+`onClick`（被禁的是 Button 组件导入，不是 View 点击；`shuijingqi-card/src/pages/index/index.tsx:794` 即自绘 View 遮罩按钮先例）。
- SDK Button 契约（`sdk-docs/taro/sdk-api/ui/button/Button.md`）：普通交互渲染 **View**、传 `openType` 才渲染原生 Button（`:20`）；`className` 合并在预置样式之后（`:55`）、`style` 透传根节点（`:56`）；`id?` 在继承属性表明确列出（`:149`），可用于测试定位；**`data-testid` 未在 props 表声明，不保证透传**，自动化优先用 `id`（建议 `btn-hint/btn-undo/btn-reset/btn-vibrate/btn-level-12` 等）+ 文本/角色定位；`disabled` 仅 openType 原生分支有禁用保证，普通 View 分支透传但不拦截点击，业务回调必须自行判禁用（`Button.md:59`）；`hoverStyle` 可做按下态（`:125`）。
- 弹窗优先 SDK `dialog/alert-dialog`（`WV:49`、`microapp.md:147`），但导出以安装后包类型为准（`WV:28,158`，当前 node_modules 缺失未核验）；若该版本缺失，用 View 遮罩 + SDK Button 自绘确认层（shuijingqi 先例）。重置必须二次确认（`fullstack.md:630`）。

### 4.2 Tailwind / 样式 / 导航 / 滚动 / 动画

- 禁固定 px 任意值（`w-[340px]`、`text-[14px]`、`p-[16px]`）与 inline style 承接静态尺寸（`microapp.md:137`、`WV:20`）；**rem 任意值可用**：模板 `src/pages/index/index.tsx:22,29` 已有 `h-[4.6rem] w-[4.6rem]`，且 `templates/taro/src/base.css:2-4` 有 `eslint-disable tailwind/no-arbitrary-font-size` 与 `html{font-size:4vw!important}` 根 rem 基线（该 disable 仅覆盖字号规则，不代表 px 任意值放开）。
- inline style 仅允许运行时动态值（棋子百分比定位、实测像素偏移）（`microapp.md:136`、`WV:19`）；`/N` 透明度类须完整静态书写，禁拼接（`microapp.md:138`）。
- 导航：保留模板 `<CustomNavSpace />`（`microapp.md:310`：useReady/useDidShow 测量，禁改回原生导航、禁固定 `pt-*`/safe-area 占位），禁 `setNavigationBarColor` 等导航 API（`microapp.md:317`）；顶部为深木色（feed `PrimaryColor:#2b1b12`）时，按 `microapp.md:315` 在**页面** `src/pages/index/index.config.ts` 把 `navigationBarTextStyle` 由 `black` 改 `white`（页面配置为最终值，`app.config.ts` 仅兜底，本轮不改）；顶部背景须连续承接避让区（`microapp.md:313`）。
- 无底部 TabBar（`post-card-differences.md:11-26`、`microapp.md:319`）；选关网格用 View 自然滚动，**主列表禁 ScrollView**（`WV:23`：H5 预览会丢 scroll-view 整棵子树）；页面默认仅纵向滚动并裁剪横向溢出（`WV:149`）。
- 动画只用 `transform/opacity/box-shadow` 一次性过渡：首屏主视觉禁 `opacity:0`+delay 延迟淡入（`first-screen-lcp-stability.md:11`），跟手位移用 `transform` 避免 left/top 布局（`:17`），定时器/循环动画在 hide/unload 清理（`:18`）；可点棋子禁 infinite scale 呼吸（持续合成与脉冲重渲染，且不符合真实反馈口径），按压用一次性 `active:`/`hoverStyle` 反馈。
- 图片：`Image` 必须有 `onError` 兜底与占位容器（`fullstack.md:637`、模板 index.tsx 已有范例）；仅 <4096B 首屏关键图允许 Base64 内联（`optimize/references/startup/inline-images.md:24`），>100KB 图先压缩复核（`images/oversized-images.md:7`）；远端图须稳定无签名 HTTPS（`microapp.md:121`，`lf-aihub.douyinpic.com/obj/developer/` 属内部稳定通道），禁止把大图下载进 `src/`。本项目首屏建议纯 View/CSS 木牌棋盘，不依赖远端图。
- 热区 ≥44×44px，按钮/开关/棋子有明确反馈态（`fullstack.md:635,630`）。

### 4.3 触摸滑牌 + 点选双模式（落地页）；卡面只能点按

- 红线边界：`post-card-differences.md:3` 规定 `cardType=post` 时该文件限制优先；其「OpenCard 交互仅使用点击」小节（`:28-36`）明确 **`opencard/` 禁长按、touch start/move/end/cancel、mouse/pointer、拖拽/滑动、全局监听，禁手势组件与 `scrollX/scrollY/overflow` 滚动接管**；该禁令标题与上下文限定 OpenCard。落地页 `src/` 是 WebView 主应用页：`common/canvas-2d.md:8` 明确「opencard 例外」，落地页可使用 `onTouchStart/onTouchMove/onTouchEnd`（范例见 `canvas-2d.md:368-377`）；模板 `src/lib/pointer.ts:36-38` 注释「鼠标拖拽兼容层已移除；兴趣卡落地页仅使用触摸事件」，并提供 `getPointerPoint`（兼容 `touches[0].x/clientX/pageX`）。
- 先例核查（只读）：`shuijingqi-card/src` 全量 grep `onTouchStart/onTouchMove/onTouchEnd/touchstart/touchmove/pointer*` **0 命中**——已过审落地页是纯点按连线，**没有滑牌/拖拽先例**；振动有 §3.3 先例。故蓝队策略：**点选落点为默认主模式（测试与审核兜底，与过审工程同构），按住拖动为增强模式**，两者调用同一个 `attemptMove(pieceId,targetCell)` 校验/提交状态机，保证规则、步数、存档、提示、振动一致。
- 点选模式：点棋子→高亮合法落点→点目标提交；点另一棋子改选、点空白取消；全部可经 `id`/文本自动化覆盖。
- 拖动模式：`onTouchStart` 记录棋子与起点（`getPointerPoint`）；`onTouchMove` 仅在已选可动棋子时用 `transform: translate3d` 跟手（`first-screen-lcp-stability.md:17`），并可高亮合法落点；`onTouchEnd` 位移超半格且方向合法则提交，否则一次性 transform 回弹；`onTouchCancel` 回弹并清理。点击与拖动以约 8–12px 位移阈值区分（经验参考 `canvas-3d.md:364` 的 12px 口径，最终以棋盘格尺寸实测）。
- 滚动冲突：棋盘容器固定为正方形（宽度用 rem/% 类，首屏完整可见），手势区用 Taro catch 事件绑定拦截 `touchmove`（SDK 组件 `catchMove?: boolean`「以 catch 的形式绑定 touchmove 事件」可佐证该机制，见 `sdk-docs/taro/sdk-api/ui/accordion/Accordion.md:95`；原生 `View` 的 `catchTouchMove` 属性名与 H5 映射须在安装依赖后以 `@tarojs/components` 类型声明为准，`WV:28,158` 禁臆造），并加 CSS `touch-action:none` 作 WebView 渐进增强；**不**开页面级 `disableScroll`（选关/说明需自然滚动，`WV:23,149`；`canvas-3d.md:353` 同类原则：仅当滚动实际抢占手势时才加）；不挂全局 touchmove 监听。
- 交付门：若 `pnpm verify` 静态检查对 `src/` 的触摸属性报错（`post-card-differences.md:36` 提示静态扫描覆盖 JSX 属性且需真机验证），立即移除拖动增强、保留点选模式，不阻塞发布；真机 WebView 必须验证棋盘手势不带动整页滚动、H5 预览表现不作为兼容证据（`post-card-differences.md:36`）。
- 卡面 `opencard/` 严格只保留 `onClick/onTap`（`post-card-differences.md:30-31`），「破阵闯关」按钮跳转落地页由卡面侧实现，落地页只做防御性参数解析。

## 5. D · 首屏 TTI / preload / 业务日志 / 服务端 / 隐私

### 5.1 服务端声明与 `/api/dy_card/data` 探针（保持现状）

- 现状已合规：`config/card-routing.json:5-13` 为 none/open/空路由/双 Empty true；`server-artifacts.md:5,7` 要求无服务端显式写 `server_deploy_mode:"none"`、两域 Empty 严格 true、路由为空，且 `serviceDomain` 无服务端也必须保留。
- 代码实证无请求：`src/network.ts` 仅工厂导出且无调用；`opencard/src/services/card-data-source.ts:3-5` 直接返回本地 `localCardData`（当前 null 显示 Empty，`server-artifacts.md:54` 允许）；规范要求无服务端分支「不请求 `/api/dy_card/data` 兜底」（`server-artifacts.md:19`），默认 CardDataModule 与 `{"success":true,"data":"{\"__noServer\":true}"}` 骨架必须保留（`server-artifacts.md:48,118`），**不得删除 `server/` 骨架**（`:59,73`）。
- verify 行为：双 Empty 严格 true + 服务域 open + 空路由时，浏览器预检与完整 verify 跳过 `/api/dy_card/data` 探针（`server-artifacts.md:124,126,128`；`fullstack.md:612`），但仍做路由静态注册检查（`server-artifacts.md:128`）；`feed/feed-card.json` 的 `DataFetchMode:"dynamic"` 保留（`server-artifacts.md:124`）。

### 5.2 preloadDataList

- `first-screen.md:14`：仅放首屏必需、公开稳定完整 HTTPS URL，最多 30 条、优先 ≤3MB，排除本地/签名/接口/后续素材；`:15` 无合格资源就省略且只能写 `src/app.config.ts` 顶层。本项目纯本地棋盘、无首屏远端图（feed 背景/BGM 属卡面配置），当前 `src/app.config.ts` 无该字段**合规，不新增**。

### 5.3 Actual TTI（建议接入，真机待验）

- `first-screen.md:8`：首屏有明确主交互也要在真正就绪时上报，「没有合格预加载资源也要接入」；`:10` 仅排除纯 H5、小游戏、纯数据配置卡。本工程是 tt 小程序 WebView 渲染器（非纯 H5，renderer 实测见 §1），不适用豁免；纯展示页才可免打点（`:8`），本卡有棋盘主交互。
- 接入方式：页面根组件按 `first-screen.md:65-89` 实现 `useActualTti(ready,'page','game_ready')`；`ready` 须同时满足关键内容画出、阻塞遮罩撤下、主操作可响应（`:53`），不能仅凭 `useReady`/首帧/固定延时（`:55`）；通过 `Taro.getCurrentInstance().page.setData({__lynx_timing_actual_tti:{stage}})` 写顶层字段（`:57-58,82`），并保留 `typeof page?.setData==='function'` + try/catch 守卫（`:80-86`），观测异常不得阻断交互。
- **未验证声明**：`__lynx_timing_actual_tti` 在 WebView 真机是否被 `mp_page_timeline` / `reportTimeline` 消费，本环境无 node_modules、未跑 verify 与真机，**未确认**；按 `first-screen.md:96` 本轮只声明完成代码/编译检查，不宣称真机 TTI 通过，真机需看 `jsc_actual_tti` 且重复就绪不多报。

### 5.4 业务日志

- 开放域 `src/` 允许接 `getBusinessLogManager`（`business-logging.md:7`），但「静态展示、无副作用本地 UI 交互」列为禁接（`:11`）；普通点击、拖拽、游戏连点/帧循环、生命周期正常态严禁上报（`:24-25`），落地页预算 ≤5 个 event、单次闭环 ≤2 条 info（`:34`）。
- 本项目滑牌、悔棋、存档、选关、振动开关、提示解码均为纯本地状态变化，**正常路径 0 条业务日志**即合规，不必接入 manager；仅当未来出现 `/api/dy_card/data` 拉取失败/字段异常（`:20`）或核心写入异常（`:21`）时按 warn/error 上报。当前存储/解码/振动异常用 `console.warn` 满足 `microapp.md:306` 的异常可定位要求，这不属于业务日志。

### 5.5 隐私协议、域名、云数据库

- 本项目不用用户昵称头像/手机号等 JSAPI、不发网络请求、不用云数据库，故无需 domain 白名单变更、无需隐私弹窗 JSAPI，也不初始化数据库（`fullstack.md:82`；`server-artifacts.md:19`）。`capability domain list` 已有默认 request/downloadFile 域（含 `lf-aihub.douyinpic.com`、`lf-aihub.douyinvod.com` 等），业务不请求即不依赖，**不新增域名**。
- 但 `microapp.md:777` 要求隐私协议至少配置一条（未命中 JSAPI 且无配置时兜底「用户昵称、头像」）。本次只读 `interest-card-cli capability privacy get --json`（0.1.24）返回 `items: []`、`contactWay:0`，且 `appName` 仍是占位 `兴趣卡名称_conv_4ad636a8-29c5-40b1-8dae-49363ecf8cf1_ext`；`capability privacy items` 目录含 id 1=用户昵称/头像、2=手机号码、3=拨打电话、4=通讯地址、5=地理位置、6=剪切板等（输出被截断，发布前以 CLI 全量为准）。发布前须由有权限者执行写命令 `interest-card-cli capability privacy add --ids 1 --ensure-default`（`--help` 可见，本轮按边界未执行），并按 `microapp.md:758-773` 补齐 appName（4–20 字符、非 ASCII 计 2、具体可辨识）、summary（20–120 字符）与纯汉字 searchAlias/searchTag（每项 2–10 字、5 项上限）。

## 6. E · 审核红线映射与实现验收门

| 红线（`audit-compliance.md`） | 本项目应对 |
| --- | --- |
| 加载白屏/失败无重试（`:31-34`） | 提示表懒加载 Loading + 解码失败重试；棋盘首屏本地渲染不依赖网络；Image onError 占位（`fullstack.md:637`） |
| 虚假交互/无反馈/未操作即给答案（`:38-44,89-93`） | 每个按钮与棋子有可见反馈；提示来自 BFS 真实解算而非固定答案；重置二次确认；通关/星级由真实步数计算 |
| 卡面承诺兑现、状态互通（`:80-85`） | 卡面「破阵闯关」→ L12 真实可玩（恒开 + `level=12` 直达）；存档/最佳步数/成就落地页持久化 |
| 素材与排版（`:58-66`） | 木牌棋子不超框、对比度充足、无占位符/水印；安全区由 CustomNavSpace 与页面 padding 承接 |
| 状态一致（`fullstack.md:631`） | 棋盘、步数、悔棋栈、存档、选关锁状态同源；悔棋/重置后 UI 与存储同步 |
| 热区与反馈（`fullstack.md:630,635`） | ≥44×44px；按下态/禁用态/Loading/Empty/Error 齐备 |

## 7. 蓝队自检：边界遵守与未验证项

- 已遵守：仅写入本评审文件；未改 `src/`、`opencard/`、`config/`、`package.json`、`scripts/`、`feed/`、`.dycard/`；未运行 pnpm/npm install/dev/verify/push/create；未读取 `shuzi-huarongdao`；`shuijingqi-card` 仅只读（`src/pages/index/index.tsx` 片段、`src/lib/sfx.ts:78-100`、全 src grep）；CLI 仅 `status/privacy get/privacy items/domain list/--help` 等只读调用；压缩实验脚本与 `/tmp/klotski_*.b64`、`/tmp/hints_decode.mjs` 验证后已删除，算法规格与数字已完整落入 §2。
- 未验证（不得在交付说明中宣称已通过）：① 未安装依赖，SDK Button 的 `data-testid`/disabled 类型、原生 View `catchTouchMove` 属性名、动态 `import()` 拆包与包体增量均待 `pnpm install` + `pnpm build`/`pnpm verify` 核实；② WebView 真机 TTI 上报、触摸滑牌与整页滚动冲突、振动 119501 降级待真机；③ 隐私协议写入、基础信息补齐与平台审核结果属发布前平台侧动作；④ 压缩耗时为云主机 Node 数据，真机耗时需实测。
