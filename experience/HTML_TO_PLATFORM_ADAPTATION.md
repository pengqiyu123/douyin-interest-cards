# 从 HTML 预览到抖音 OpenCard：兴趣卡双端差异适配复盘

> 适用项目：经典华容道 `huarongdao-card`、萌宠滑块拼图 `pintu-card`（均为 `cardType="post"` 个人页作品卡，`server_deploy_mode="none"`、`serviceDomain="open"`），并对照已过审的水井棋 `shuijingqi-card`。
> 素材来源（只读核对）：
> - `huarongdao-card/docs/team/platform-adaptation-review.md`
> - `huarongdao-card/docs/team/review-parts/20-microapp-arch.md`、`21-opencard-browser.md`、`22-design-visual.md`
> - `pintu-card/docs/team/01-pintu-redblue.md`、`02-pintu-single-layer-redblue.md`
> - 两工程 `src/`（落地页 WebView）与 `opencard/src/`（卡面 OpenCard/Lynx）真实代码、`docs/playtest/*.json` 实测回执。
> 整理日期：2026-12-30。文中所有行数、体积、点击数与几何值均来自上述本地文件；沙箱未覆盖项已在第 10 节如实标注。

---

## 0. 一句话结论

HTML 预览（浏览器 DOM + 完整 CSS/JS）能跑通，**不代表**能进抖音兴趣卡：正式工程是「**OpenCard 卡面（Lynx 渲染、仅点击、零存储、唯一跳转入口）+ MicroApp 落地页（Taro + React + WebView，受小程序规范约束）**」的双端一体交付。适配工作的本质是把预览里的浏览器假设逐条替换成平台契约，并用沙箱 `browser` CLI 做真实点击回归，而不是在预览 HTML 上继续堆功能。

| 维度 | HTML 预览 | OpenCard 卡面（`opencard/`） | 落地页（`src/`，WebView） |
| --- | --- | --- | --- |
| 渲染器 | 浏览器 | Lynx（`.widget-root` 壳 + FMP 标记） | Taro + React + Tailwind + SDK UI |
| 事件 | 任意鼠标/触摸/拖拽 | **仅 `onClick`/`onTap`**，禁 touch/pointer/mouse/长按/拖拽/滑动/滚轮 | 可使用触摸事件（`onTouchStart/Move/End`），但需自行处理滚动冲突 |
| 样式 | 完整 CSS、px 任意值、`@media` | Lynx CSS 白名单；禁 `@media`；百分比定位 + JS 量测兜底 | 禁固定 px Tailwind 任意值（`w-[340px]`），rem 任意值与运行时 inline px 可用 |
| 存储 | `localStorage` | 业务卡面零存储；如确需实例存储用 `useCardTaro` 实例方法 + ready 闸口 | `Taro.getStorageSync/setStorageSync` 包 try/catch + 内存降级，禁 `window.localStorage` |
| 跳转 | `location.href` 随意 | **全卡有且仅有 1 个** `navigateToMiniProgram` 入口，省略 appId | 接收 query（`useLoad`），不做卡面式跳转计数 |
| 滚动 | 自由 | 禁 `scrollX/scrollY`、`overflow:auto/scroll`、`Swiper/Slider` | 主列表禁 `ScrollView`（H5 预览会丢子树），用 `View` 自然布局 |
| 尺寸档 | 随意响应式 | 343×300 小档 / 343×436、370×442 标准档，禁媒体查询 | 320×568 等窄屏需自然滚动 + `CustomNavSpace` 安全区 |

头号环境事实（曾推翻旧假设）：**落地页是 WebView，不是 Lynx**。`node .agents/skills/douyin-interest-card-generate/scripts/landing-renderer.mjs pages/index/index` 实测返回 `{"renderer":"webview",...}`；因此早期按 Lynx 写的「禁 filter / 多层阴影 / radial-gradient」只留给卡面参考，落地页在 WebView 中可适度使用渐变与阴影，但仍要克制并遵守 Taro 硬规则。

---

## 1. 工程形态：先分清两个运行时，再写代码

### 1.1 目录与壳层

- 卡面：`opencard/src/pages/index/index.tsx` + `index.css`，保留模板 `.widget-root`（12px 圆角、100% 宽高、1px 边、`overflow:hidden`）与挂在 `.widget-body` 上的唯一 FMP 标记：

```tsx
<View className="widget-root" data-card-title={...}>
  <View className="widget-body widget-adaptive"
        __lynx_timing_flag="__lynx_timing_actual_fmp">
    {/* 卡面全部内容 */}
  </View>
</View>
```

- 落地页：`src/pages/index/index.tsx`，`src/app.config.ts` 仅注册 `pages/index/index`，`navigationStyle:"custom"`，无 tabBar；`feed/feed-card.json` 的 `ContentInfoList[0].PageIndex = "pages/index/index"` 与卡面 CTA 指向同一真实路由。
- 数据壳：`server_deploy_mode="none"` + 两域 Empty=true + `routes:[]` + `cardData.serviceDomain="open"` + `DataFetchMode:"dynamic"`。保留 `useLoad + useCardTaro + resolveCardData` 引导壳与 `__noServer` 骨架，**不补发 `/api/dy_card/data` 请求**，不删 `server/` 骨架。卡面纯本地棋盘时 `localCardData` 可为 `null`（模板 Empty 分支允许），或填成符合 `CardData` 类型的非空对象，但不改 `types.ts` 接口。

### 1.2 `cardType=post` 双端红线优先于普通兴趣卡规则

1. 落地页**无底部常驻 TabBar**（含自绘平级切换栏）；选关、胜利、奖章都做成同页状态弹层，不是 tabBar、不是新页面路由，不调用 tabBar API。
2. **OpenCard 卡面只允许点击**（`onClick`/`onTap` 及 Catch 写法）：禁 `onTouchStart/Move/End/Cancel`、`onPointer*`、`onMouse*`、`onLongPress`、拖拽/滑动/滚轮/双击事件及全局监听；禁 `Swiper/SwiperItem/Slider`、`scrollX/scrollY`、`overflow:auto/scroll`。卡面连「按住拖动」都不能写。
3. OpenCard 禁 `openSchema`、`ChannelVideo`、`navigateToVideoView`、`preloadMiniApp`。
4. 卡面**有且仅有一个落地页跳转入口**（按实际跳转行为计数，Button/自绘 View/文字/图标均算；重开演示等不跳转的业务按钮不计）。

> 注意：禁令标题与上下文只限定 OpenCard。落地页是 WebView 主应用页，模板自带 `src/lib/pointer.ts` 读取 `touches`，官方 `canvas-2d.md` 示例也使用触摸事件。华容道落地页因此实现「点选落点（默认主路径，也是自动化路径）+ 手指拖动（增强模式）」双模式，共用同一个 `attemptMove` 状态机；若静态扫描对 `src/` 触摸属性报错，按预案移除拖动、保留点选，不阻塞发布。

---

## 2. 样式适配：禁 px 任意值、Lynx CSS 限制与尺寸量测

### 2.1 落地页（WebView/Taro）：Tailwind 任意值红线

- **禁固定 px 任意值类**：`w-[340px]`、`text-[14px]`、`p-[16px]` 等会被 lint/构建拦截；标准类与 **rem 任意值可用**（模板已有 `h-[4.6rem] w-[4.6rem]`，根 `html{font-size:4vw!important}` 提供 rem 基线）。
- inline `style` 只允许承载**运行时动态值**（棋子百分比定位、实测像素偏移、`translate3d`），静态尺寸不要写进 style。
- `/N` 透明度类必须完整静态书写（如 `bg-black/40`），禁字符串拼接。
- 主列表禁 `ScrollView`（H5 预览会丢整棵子树），用 `View` 自然布局 + 页面纵向滚动并裁剪横向溢出。
- 禁止 `Taro.getEnv()` 双端分支、禁止直接操作 DOM（`document.*`）、禁止 `window.localStorage`。
- `src/pages/**` 禁从 `@tarojs/components` 导入 `Button`（ESLint `no-restricted-syntax`）；普通按钮从 `@open-dy/vibecoding-sdk-taro/ui/button` 导入。注意 SDK Button 普通交互渲染为 **View**，其 `disabled` 在 View 分支不自动拦截点击，业务回调必须自行判禁用并给反馈；`id` 在 props 表中明确支持，`data-testid` 未声明、不保证透传（见第 6 节双挂方案）。游戏专属可点元素（棋子、关卡卡）可用业务 `View` + `onClick`，被禁的是 Button 组件导入，不是 View 点击。

工程内有确定性静态扫描兜底，`huarongdao-card/.tmp/klotski-tests/run-tests.mjs` 第 7 节即逐文件断言：

```js
// src/**/*.tsx 红线：无 px 任意值 / localStorage / getEnv / ScrollView / document.
ok(!/\[[0-9.]+px\]/.test(txt), `${rel} 无固定 px Tailwind 任意值`)
ok(!/localStorage/.test(txt), `${rel} 无 localStorage 字样`)
ok(!/Taro\.getEnv/.test(txt), `${rel} 无 Taro.getEnv`)
ok(!/<ScrollView/.test(txt), `${rel} 无 ScrollView`)
ok(!/document\./.test(txt), `${rel} 无直接 document. 调用`)
```

### 2.2 卡面（Lynx）：白名单能力与 vh/vw 失真

- 卡面 CSS 只使用 Lynx 支持属性：`display:flex` 仅 View 可用（Text 禁做 flex 容器）；`gap`、`border-radius`、`linear-gradient`、CSS 变量（仅 `app.css` 可写 `:root`）可用；`box-shadow` 仅标 supported，多层/inset 未细化，内阴影与立体边用真实 View + `border-bottom` 模拟；**禁 `writing-mode`**（四将姓名用两个 `Text` 上下排）；`overflow:hidden` 仅用于根圆角裁切、单行省略、隐藏含 Text 子树，禁 `auto/scroll`；**禁 `@media`**（lint 机械拦截），也不要按屏幕高度推算槽高。
- 模板壳层默认 `padding:3.2vh 4.3vw` 与 CTA `height:10vh` 参照的是**宿主视口而非 widget 槽**：在 343×300 小档里 `10vh` 可能 ≈60–67px，直接撑爆预算。必须在业务 CSS 覆盖为固定 px/rem 预算（华容道定稿：根 `padding:8px 12px`、底部合并行高 44px，覆盖 `.widget-footer` 的 `3.7vh` 与 CTA `10vh`；不改共享 `widget-shell.css`）。
- 尺寸档真实口径：小档 **343×300**、中档 **370×442**（375 屏宽下常表现为 343×436）、大档 398×481；小档高度严格 ≤300，装不下先收辅助项（隐藏鱼形象/说明小字/非必要装饰），禁止纵向滚动。

### 2.3 棋盘几何：百分比定位 + JS 量测兜底

棋子外层定位盒统一用百分比，档位变化只改棋盘外框 px：

```tsx
// huarongdao-card/opencard/src/pages/index/index.tsx（真实代码）
<View
  {...dt(`card-piece-${p.id}`)}
  className="card-piece"
  style={{
    left: `${p.c * 25}%`,
    top: `${p.r * 20}%`,
    width: `${def.w * 25}%`,   // 曹操 2×2 → 50%
    height: `${def.h * 20}%`,  // 曹操 2×2 → 40%
  }}
  onClick={() => handlePieceClick(p.id)}
>
```

- 4×5 棋盘：单格 `25%×20%`；曹操 `50%×40%`（r=0,c=1）、关羽 `50%×20%`、四竖将 `25%×40%`、四兵 `25%×20%`。间隙用**内层视觉 View** 的 `margin:2–3px` 表达，不要把 gap 算进百分比。
- 棋盘外框比例不要押注未确认的 `aspect-ratio`/百分比 padding hack。首选 `.widget-body` 纵向 flex + 棋盘包裹层 `flex:1 1 0;min-height:0` 居中，再用 `useCardTaro` 实例的 `createSelectorQuery().select('.widget-body').boundingClientRect()` 量真实容器，按 4:5 算 px；测量失败回退紧凑尺寸（华容道 `FALLBACK_FRAME = { w:176, h:220 }`），并避免测量-重渲染循环（仅在 `isLoading` 结束后 80ms/280ms 各量一次）。

```tsx
query.select('.widget-body').boundingClientRect().exec((res) => {
  const rect = Array.isArray(res) ? res[0] : undefined
  const w = Number(rect?.width ?? 0), h = Number(rect?.height ?? 0)
  if (w <= 0 || h <= 0) return                 // 保留兜底，不写 0 尺寸
  const innerW = Math.floor(Math.min(w - 4 - 8, (h - 20 - 8) * 0.8))
  if (innerW < 110) return
  setFrame({ w: innerW + 8, h: Math.round(innerW * 1.25) + 8 })
})
```

- 萌宠拼图的同类做法：舞台 `#board-stage` 实测宽高，`boardPx = Math.floor(Math.min(stageW, stageH))`，图块 `translate(${col*tilePx}px, ${row*tilePx}px)`；详见 `PINTU_SINGLE_LAYER_CARD.md`。

---

## 3. 存储适配：禁 localStorage，走平台同步存储与 ready 时序

### 3.1 落地页：`Taro.*StorageSync` + 版本键 + 内存降级

`window.localStorage` 在小程序 WebView 中违规且不可靠。华容道落地页固定键 `klotski_save_v1`，schema 带版本号，读写全部 try/catch，损坏回退默认内存态（真实文件 `src/game/storage.ts`）：

```ts
export const SAVE_KEY = 'klotski_save_v1'
export const SAVE_VERSION = 1

export function loadSave(): SaveData {
  try {
    const raw = Taro.getStorageSync(SAVE_KEY)
    if (raw === '' || raw === null || raw === undefined) return createDefaultSave()
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    const normalized = normalize(parsed)   // 校验 v===1 与每个字段类型/范围
    if (!normalized) { console.warn('[klotski] save invalid, fallback'); return createDefaultSave() }
    return normalized
  } catch (err) { console.warn('[klotski] load save failed', err); return createDefaultSave() }
}

export function saveSave(data: SaveData): boolean {
  try { Taro.setStorageSync(SAVE_KEY, JSON.stringify(data)); return true }
  catch (err) { console.warn('[klotski] save failed', err); return false } // 失败不阻断游戏
}
```

要点：

- 同步 API 最低基础库 1.0.0；单条超限错误 117801、总限 10MB 错误 117802、缺 key 读取报 100599（见能力原子文档），因此值要小（华容道存档 JSON 仅数百字节）。
- 重置进度必须先弹二次确认层；华容道的真实实现是 `resetProgressKeepVibrate(prev)` 生成默认档（`unlocked:1`、成绩/奖章清空，但 `vibrateOn` 沿用旧值）后再 `saveSave` **覆盖写回**（不是删键），重置的是关卡进度而非设备设置。沙箱实测：取消确认保留进度，确认后回到 L1、步数 0、L5 重新锁定、L12 仍可直达，振动开关状态跨 close/open 保持。
- 旧档缺字段要迁移：如 `vibrateOn` 缺失默认 `true`；`unlocked` 合法范围 1–11，L12 名局恒开不写入 `unlocked`。

### 3.2 OpenCard 卡面：`useCardTaro` 实例方法 + ready 闸口

卡面不能用 root `Taro.getStorageSync`、全局 `tt` 或 `localStorage`；需要持久化时（萌宠拼图的纪录/偏好/会话快照）只用 `useCardTaro((taro) => ...)` 回调给出的**当前卡片独立实例**。关键时序（真实实现 `pintu-card/opencard/src/pages/index/index.tsx`）：

```tsx
const taroRef = useRef<openCardTaro | null>(null)
const bootRef = useRef(false)     // bootstrap 只跑一次
const readyRef = useRef(false)     // 未就绪前禁止写存储/滑块/计时
const [ready, setReady] = useState(false)

useCardTaro((taro) => {
  taroRef.current = taro
  if (bootRef.current) return
  bootRef.current = true
  bootstrap(taro)                   // 内部同步 getStorageSync + 一次合并 setState
})
```

- `useCardTaro` 在 React commit 后的 `useEffect` 阶段才执行回调；**render 阶段绝不能同步调用它产出数据**，也不要在事件回调/条件分支里调 Hook。
- 首帧 `ready=false` 时渲染与正式棋盘**同尺寸的奶油骨架**（`萌宠棋盘准备中…`），业务操作函数首行 `if (!readyRef.current) return`；bootstrap 用同步 `getStorageSync` 一次读完 `prefs/best/session`，校验通过后单次 `setState` 并置 `ready=true`，避免「先随机一局再闪跳成缓存局」。禁止在 bootstrap 里包 `setTimeout` 人为拖延。
- 存储键带版本与分档：`moe_puzzle_v1_prefs`、`moe_puzzle_v1_best`（内含 `2/3/4/5` 四档纪录）、`moe_puzzle_v1_session`；读写封装 `readStorage/writeStorage` 全部 try/catch，异常降级纯内存。
- 脏数据校验：`picId` 必须在 12 个白名单下标内、`n ∈ {2,3,4,5}`、`board` 长度严格 `n*n` 且为 `0..n²-1` 互不重复且可解（`isSolvable` 奇偶校验）；任一失败整局 session 作废回退默认局，不拿坏棋盘渲染。
- 写入时机：每次有效移动后立即写 session 快照（<200B，亚毫秒），纪录/开关变化立即写；不依赖 `onSaveState` 或卸载钩子（平台无该公开 Hook），`useDidHide` 再补一次快照。
- 华容道卡面则更彻底：**纯 `useState` 内存态、零存储**（演示固定横刀立马初局），所有存档只在落地页。

---

## 4. 唯一落地页跳转入口与一体交付

### 4.1 跳转 API 真实写法

卡面全文件**有且仅有 1 处** `navigateToMiniProgram` 调用，具名导入自 OpenCard SDK 运行时，在 `useCardTaro` 保存的实例上调用，**省略 appId**（SDK 用构建注入的 `APP_ID` 填充；显式写 `appId:""` 会原样转发，故不要写空串，也不要把 `feed-card.json` 的宿主 AppID 手抄进来——宿主小程序 AppID 与 CardAppID 是两个值，不互替）：

```tsx
// huarongdao-card/opencard/src/pages/index/index.tsx
import { navigateToMiniProgram } from "@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard"

const goLanding = () => {
  const taro = taroRef.current
  if (!taro || jumpLockRef.current) return   // 防连点重复跳转
  jumpLockRef.current = true
  try {
    void navigateToMiniProgram(taro, {
      path: 'pages/index/index?from=card&level=12',
    })
  } catch (err) { console.warn('[card] navigate failed', err) }
  if (jumpTimerRef.current) clearTimeout(jumpTimerRef.current)
  jumpTimerRef.current = setTimeout(() => { jumpLockRef.current = false }, 1500)
}
```

- 不得用 root `Taro.navigateToMiniProgram`、不得新建 utils 导航封装、不得保留 `preloadMiniApp`。
- `path` 可带 query，动态值需 `encodeURIComponent`；落地页用 `useLoad(options)` 解析并做白名单校验。华容道正则 `^(?:[1-9]|1[0-2])$`，非法/缺失回退默认关；合法 `level=12` 因名局恒开而在任何存档状态下都自洽。**深链直达只影响本次开局，不写 `unlocked`**，通关结算时才按规则解锁，避免「直达未解锁关并通关后选关仍锁」的状态矛盾。
- 计数安全：所有图块点击、随机图片、打乱、切档、角标、看原图、重开演示都只改卡内状态、不跳页，不计入入口数。

### 4.2 CTA 命名与宿主外壳去重

宿主外壳 Button 已在 `feed/feed-card.json` 配置（华容道为「破阵闯关」，萌宠为「开始拼图」），卡内再放同名同语义入口容易在审核/测试定位时混淆（`text:破阵闯关` 会同时命中 host 与 card）。建议卡内 CTA 差异化命名：

- 华容道：`id="btn-enter"`，文案「进入完整关卡」（早期曾规划同名「破阵闯关」，评审按 `widget.md` 去重原则修订；已过审水井棋卡内 CTA 与宿主同名也通过，说明机械 lint 不拦，但主动差异化更稳）。
- 萌宠拼图：右上角低饱和「画廊」胶囊 `id="gallery-entry"`（合规口径见 `PINTU_SINGLE_LAYER_CARD.md` 第 5 节：视觉弱存在感 ≠ 隐藏违规，必须 `opacity:1`、真实热区、独立 handler）。

### 4.3 一体交付：卡面承诺必须在落地页兑现

post 卡的审核红线之一是「卡面承诺兑现、状态互通」：卡面演示横刀立马，CTA 带 `level=12` 跳入后必须立即可玩（L12 恒开 + query 直达）；卡面不能删成 0 个入口（规则是「有且仅有一个」），也不能让 CTA 跳到空白页。落地页要求：

- 真实注册路由 `pages/index/index`，`src/pages/index/index.tsx` 非空壳；
- 无底部 tabBar，选关/胜利/奖章均为同页弹层；
- 存档、最佳步数、成就、振动偏好落地页持久化；
- 萌宠项目的落地页是完整「萌宠画廊」（3 张插画 + 温馨文案 + 玩法锦囊），不是占位页。

---

## 5. 安全区与宿主元素防遮挡

### 5.1 落地页：`CustomNavSpace` 实测占位，不写死高度

- 顶部必须使用模板 `<CustomNavSpace />`（内部 `useCustomNavLayout` 在 `useReady/useDidShow` 实测状态栏、左上 logo/返回、右上胶囊高度），**禁止改回原生导航、禁止写死 `pt-*`/`safe-area` 占位、禁止 `setNavigationBarColor`**。
- 导航栏中间区域留给官方关注组件，**不放标题**；标题放在 `CustomNavSpace` 下方内容区。宿主原生返回箭头存在时不重复自绘返回。
- 顶部为深色背景时（华容道深檀木 `#2b1b12`），在**页面配置** `src/pages/index/index.config.ts` 把 `navigationBarTextStyle` 由 `black` 改 `white`（页面配置为最终值，`app.config.ts` 仅兜底），并让页面根容器（含 `CustomNavSpace`）背景连续，避免顶部出现高对比切割条。
- 所有内容（鱼形象、气泡、操作键、弹窗）放在安全区下方，底部手势区留 ≥8px；320×568 矮屏允许页面自然滚动，禁止裁按钮。

```tsx
// src/components/custom-nav-space.tsx（真实实现，透明占位）
export function CustomNavSpace() {
  const { paddingTop } = useCustomNavLayout()
  return <View className="w-full shrink-0" style={{ height: `${paddingTop}px` }} />
}
```

### 5.2 卡面：避让宿主头像/胶囊/退出按钮，343×300 预算优先收辅助项

- 卡面本身运行在宿主 Feed 外壳的 widget 槽内，**宿主左上头像、右上胶囊（含退出/更多）与 `CustomNavSpace` 安全区不属于卡面可绘制区域**。装饰形象（如小井鱼）禁止 absolute 到顶部 64–88px 一带；华容道定稿：鱼只进落地页页面流气泡行，中档卡面仅允许在 HUD 行内放 24px 头像（不增行高），343×300 小档整鱼与气泡隐藏。
- 小档预算（华容道真实定稿，总高严格 300）：根 `padding:8px 12px` → 内框 319×284；棋盘 stage 高 232、棋盘约 **188×232**（`p=5,g=5`，单格约 39px；曹操 83×83、关羽 83×39、竖将 39×83、兵 39×39）；底部 44px 合并行 + `margin-top:8px`：`8+232+8+44+8=300`。HUD（步数/最少步/重开，≤170px）与 128×44 CTA 同行完整可见，不裁切。
- 萌宠拼图小档实测（`docs/playtest/layout-exact-slot-geometry.json`，343×300、5×5）：棋盘 `boardPx=189`、最小格边 `37.8px`、棋盘底到下栏间距 `3.7px`、根高 300、开始键 `33×26`，全部检查项 PASS（无纵向溢出/无重叠/无文字省略）。注意 5×5 小档单格低于 44px 触控参考线是**已知取舍**，靠棋盘居中、无重叠与底部三键分离缓解；标准档 370×433 下 5×5 棋盘 303px、单格 60.59px（同文件实测）。
- 热区参考 ≥44×44px（按钮/开关/棋子）；卡面小档若达不到，至少保证视觉命中盒不与其他热区重叠，并在真机复核。

---

## 6. 测试锚点：`id` 与 `data-testid` 必须同时挂

### 6.1 沙箱选择器的坑（CLI 源码硬证据）

`interest-card-cli browser` 的目标解析正则为 `^(text|css|id|ref|xy):(.+)$`，其中 **`id:` 只映射到 `[data-testid]` 查询（`cli.mjs:160` → `preview-frame-action.mjs:256-258`），并不匹配 HTML/JSX 的 `id` 属性**；只有 `css:` 走 `querySelectorAll`。而 SDK Button 的 props 声明了 `id` 但未声明 `data-testid`，不保证透传。

因此统一用辅助函数双挂，TS 对展开对象不做多余属性报错；Taro `View` 与 SDK Button 上都同时带两个属性：

```tsx
/** 同时写 id 与 data-testid（沙箱 id: 选择器只匹配 data-testid）。 */
function dt(t: string, extra?: Record<string, unknown>) {
  return { id: t, 'data-testid': t, ...(extra ?? {}) }
}
// <View {...dt('pc-piece-cao')} onClick={...}>
```

测试定位优先级建议：

1. `id:pc-piece-cao`（实际查 `[data-testid="pc-piece-cao"]`，最稳，不依赖样式）；
2. `css:#pc-piece-cao`（查真实 `id` 属性，适合 `read state`/几何核对与 `css:` 专属场景）；
3. `text:步数 81`（规范化子串匹配，标点必须与 UI 完全一致，如全角冒号 `震动：开`）；
4. `ref:e3`（来自 `read map`，易失，不建议进批量回归）。

### 6.2 锚点契约（两工程真实命名）

- 华容道卡面（`--in card`）：`card-board`、`card-piece-cao/guan/v1..v4/s1..s4`、`card-land-{r}-{c}`（选中态才渲染）、`card-btn-restart-demo`、`card-win-tip`、唯一跳转 `btn-enter`。
- 华容道落地页（`--in landing`）：`pc-board`、`pc-piece-{id}`、`pc-land-{r}-{c}`、`pc-btn-hint/undo/restart/levels/vibrate`、`pc-level-{1..12}`（锁定加 `data-locked="true"`）、`pc-hud-level/pc-hud-moves`、`pc-win-overlay`、`pc-btn-next/again/close-win`、`pc-btn-reset-progress`、`pc-btn-confirm-reset`。
- 萌宠卡面：`btn-n-2/3/4/5`、`gallery-entry`、`hud-time/hud-moves/record-best`、`btn-badge`、`board-stage/board-grid/groove-slot/groove-start/groove-paw`、`tile-{1..N²-1}`、`preview-overlay`、`win-modal/btn-close-win/btn-again/btn-next-pic`、`btn-random-pic/btn-shuffle/btn-preview`。
- 断言文本要稳定：步数统一 `步数 N`（不要用「本次 N 步」）、胜利 `曹操脱困`、振动 `震动：开`/`震动：关`（全角冒号，预留 min-width 防切换跳动）；星级在胜利层显式渲染 `★★★` 文本节点以便 `text:★★★` 断言。

### 6.3 动画与点击稳定性：命中盒必须 0ms 落位

沙箱 `browser act click` **点击前不等待动画/稳定性**：先 `scrollIntoView({behavior:'instant'})`，随即读一次 `getBoundingClientRect()` 并做中心点 `elementFromPoint` 命中检测，被遮挡/越界直接失败 `target-covered-or-outside-viewport`（点击未派发），通过后用该一次性 rect 派发 CDP 鼠标事件。`--expect stable` 只比对文本与可见元素**数量**，不感知 transform 几何，不能用来等滑动结束。

硬建议（华容道已按此实现，`index.css` 中 `.card-piece { transition: none; }`）：

1. 承载 `data-testid` 与 `onClick` 的**外层定位/命中盒** `transition-duration:0ms`，位移直接改 `left/top` 或 transform 但不做过渡，保证下一次点击读到的 rect 已就位；
2. 动效（选中金圈、提示光晕、礼花、印章缩放、按钮按压）只放在**非命中的内层子节点**（box-shadow/opacity/内层 transform），禁止 infinite scale 呼吸；
3. 若业务坚持外层短过渡（≤120ms），每个移动点击后在同批 argv 追加 `["wait","ms:150"]`（`wait` 也占 30 步额度），或把过渡压到 ≤120ms 并 `wait ms:200`；
4. 出现 `target-covered-or-outside-viewport` 属点击前失败、未派发，等待后重跑该批即可，不要连续盲点。

---

## 7. 沙箱批量 `browser run` 实战技巧与 CDP 自愈

### 7.1 批次组织

- `browser run --steps <file.json>` 每批限 **1–30 个 argv 数组**（`cli.mjs:1057-1063`），超限报 `split them into several run calls`；支持 `{"steps":[...]}` 包裹；**首败即停**。`--expect` 挂在同一步内不额外占步。
- 推荐先手动 `interest-card-cli browser open --scene post` 建**常驻 session**（手动 open 时 `wasOpen=true`，`run` 结束不会自动 close），再分多批 `run`；若让 `run` 自己开 session，结束（含失败）会自动 close，`--keep-open` 可保留。
- 每批建议 ≤24 个点击 argv，给 `wait`/`expect`/截图留额度；单命令默认 30s、`open` 60s，action 子进程额外 +15s，`--timeout` 上限 600s。
- 点击序列由与线上**同源的 TS 引擎**离线生成（华容道 `.tmp/klotski-tests/gen-data.mjs` + `run-tests.mjs`），杜绝测试序列与代码状态机漂移；序列文件放 `.tmp/` 或 `.dycard/`，**不入库、不进 `scripts/`**。
- 每关流程：`open --page landing`（或 `--in landing` 切换）→ 点 `pc-level-{n}`（L12 可由卡面 CTA query 直达）→ 按序列分批 run → 末批 `--expect text:曹操脱困` 并 `read state` 核对步数/星级 → 点 `pc-btn-next` 进下一关。

### 7.2 真实实测规模（以 `docs/playtest/12-levels-summary.json` 为准）

12 关沙箱真实点击通关记录全部 `pass:true`、`errorConsoleCount:0`，HUD 步数与最少步一致（13/32/32/34/39/47/56/60/62/70/72/81），各关真实点击数 18/49/49/51/52/64/82/91/85/106/109/124，**合计 880 次**（汇总 JSON 逐关相加）；单关最大 L12=124 次。离线状态机模拟的评审基准为 884 次（L12=124，38 次直滑 + 43 次两击），两者口径差异来自生产 `tapPiece` 规则与批次/重试统计，引用时不要混用。`recovers` 字段记录批次恢复次数：L03=2、L04=5、L10=1、L12=2，其余为 0。

### 7.3 CDP 超时与 close/open 自愈（如实记录）

- `docs/playtest/playtest-log.jsonl` 保留了一次真实故障：L01 批次第 11 步点击后等待阶段报 `code:"CDP_TIMEOUT"`、`Timed out calling Page.createIsolatedWorld; stop browser retries and retain blocked`（点击本身 `outcome:"confirmed"`，但后续 `text:步数 8` 断言未通过，该轮 L01 记为 `pass:false`、HUD 停在 8 步）。
- 处置按浏览器 CLI 契约（`.agents/skills/douyin-interest-card-browser/references/commands.md`）：
  1. `ok=false` 先看 `code/error/nextSteps`；**`nextSteps:["open"]` 表示 session 已失效，先重新 `open`**；退出码 `3` 表示环境受阻（浏览器/CDP 不通、dev 服务未就绪），区别于业务失败（退出码 1）与用法错误（2）。
  2. 执行 `interest-card-cli browser close`（必要时 `close --clean` 清本 session 产物），再 `browser open --scene post`（或 `--page landing`）重建常驻 session，从失败关卡的初始态重新分批跑；不要在 blocked session 上连续重试点击。
  3. `PREVIEW_WAIT_TIMEOUT` 是页面正常响应但条件未满足，属业务状态排查，不是浏览器故障。
  4. `outcome:"unknown"` 时先 `read state`/`read text` 核对，不要重复点击或提交；`confirmed` 仅代表动作已派发，业务生效看 `expect`。
- 最终 12 关汇总全部 PASS、0 error console，说明 close/open 重建 + 分批重跑策略有效；但汇总 JSON **未逐次记录恢复命令**，本文不虚构具体重试命令序列。

### 7.4 沙箱内跳转不得伪造成功

`navigateToMiniProgram` 的 `web_simulator_support="unknown"`：华容道 `supplementary-b.json` 记录 CTA `#btn-enter` 点击回执 `ok=true、outcome=confirmed`、错误控制台 0，但沙箱页面仍停留在 feed-card 预览壳（`navigatedInSandbox:false`，`targetUrl/documentUrl` 为空）。正确做法：

- 沙箱只记录点击回执、console 与是否真有路由变化，**不记为跳转成功**；
- 落地页与 query 可达性用 `browser open --page landing`（或 open URL query）单独实测（华容道 `supplementary-b.json` 即如此验证 `第 12 关`、提示横幅含「走完剩 81 步」）；
- 真机跳转、`app.json` 的 `navigateToMiniProgramAppIdList`（≤10，错误码 113502 不在白名单 / 113501 不能跳自己 / 113595 用户取消 / 113583 权限）留真机验收。
- 测试不要用 `text:破阵闯关` 在卡面定位 CTA（host 同文案重复匹配，且 `id:` 不跨 scope），一律 `id:btn-enter --in card`。

---

## 8. 振动、日志、隐私与服务端等配套红线

- **振动**：`Taro.vibrateShort`（Android 约 30ms、iOS 约 15ms，最低基础库 1.0.0，无需授权；错误码 119501 振动器不可用/模拟器不支持、119583 无权限）。仅在 `vibrateOn===true` 且用户手势同步调用栈内触发，每次移动最多一次，禁止 `touchmove` 每帧震动；封装 `src/game/vibrate.ts` 做 `typeof` 守卫 + try/catch + 60ms 节流，失败用 `console.warn`（**不用 `console.error`**，避免沙箱 119501 污染 error console）。卡面不放开关也不震动（小档预算排满且默认震动无法关闭），统一由落地页 `pc-btn-vibrate` 掌控。
- **业务日志**：滑牌、悔棋、存档、选关、振动、提示解码均为纯本地无副作用 UI，正常路径 **0 条业务日志**即合规；仅存储/解码/振动异常用 `console.warn`，不属于业务日志。
- **隐私**：不用昵称头像/手机号等 JSAPI、不发请求、不用云库时，发布前仍须在 `capability privacy` 至少确认/补齐 1 条（华容道项目已补 id=1 用户昵称/头像，并经 `capability privacy list` 回读确认；该写入属写操作，由有权限者执行，新项目需重新核对），并补齐 appName（4–20 字符）、summary、纯汉字 searchAlias/searchTag（华容道回读 appName 为「经典华容道解谜」）。
- **图片域名**：素材统一转存本卡 ext 名下 `lf-aihub.douyinpic.com/obj/developer/<cardId>/...` 稳定无时效 HTTPS 地址（经 `interest-card-cli transfer-file` 审核转存），`Image` 必须带 `onError` 降级；禁止把大图下载进 `src/`，禁止用 canvas 切跨域图（CORS 污染风险）。
- **TTI**：落地页可接 `useActualTti(ready,'page','game_ready')`，`ready` 须同时满足关键内容画出、遮罩撤下、主操作可响应，不能仅凭 `useReady`/固定延时；`Taro.getCurrentInstance().page.setData({__lynx_timing_actual_tti:{stage}})` 要带 `typeof page?.setData==='function'` + try/catch 守卫。WebView 真机是否消费该字段本环境未验证，不宣称真机 TTI 通过。

---

## 9. 可直接复用的上线前检查清单

**卡面 OpenCard**

- [ ] `.widget-root`/`.widget-body` 壳层与唯一 `__lynx_timing_flag` 保留；根 12px 圆角、100% 宽高、overflow hidden。
- [ ] 业务代码 grep 禁词 0 命中：`onTouch*/onPointer*/onMouse*/onLongPress`、`Swiper/Slider`、`scrollX/scrollY`、`overflow:auto/scroll`、`@media`、`localStorage`、`openSchema`、`ChannelVideo`、`navigateToVideoView`、`preloadMiniApp`、`document.`、`Taro.getEnv`。
- [ ] 全卡仅 1 处 `navigateToMiniProgram`，具名导入 SDK runtime，实例调用、省略 appId；重开/滑块等不跳转按钮不计入。
- [ ] 所有测试锚点同时挂 `id` + `data-testid`；命中盒 `transition:none`，动效只在内层非命中节点。
- [ ] 343×300 小档实测无溢出/重叠/裁切，CTA 与底部栏完整；装饰形象不进宿主头像/胶囊/安全区。
- [ ] 卡面零存储或仅用 `useCardTaro` 实例存储 + `readyRef` 闸口 + 同尺寸骨架；无 root Taro/全局 tt。
- [ ] 卡面数据走本地 `localCardData`/纯常量，无 `/api/dy_card/data` 请求，`__noServer` 骨架保留。

**落地页 WebView**

- [ ] 无 `@tarojs/components` 的 `Button` 导入（用 SDK ui/button）；无固定 px Tailwind 任意值；主列表无 `ScrollView`。
- [ ] 存储仅 `Taro.*StorageSync` + try/catch + 版本校验 + 内存降级；无 `window.localStorage`。
- [ ] `<CustomNavSpace />` 实测占位，中间留官方关注组件位，深色顶栏改 `navigationBarTextStyle:white`。
- [ ] `useLoad` 校验 query；深链直达不写解锁；解锁/成绩/存档/振动状态同源，重置二次确认且保留设备偏好。
- [ ] 无底部 TabBar/自绘切换栏；弹层用 View 遮罩 + 面板，弹窗拦截穿透。
- [ ] 320×568 窄屏可自然滚动、按钮 ≥44px、无横向溢出；图片 `onError` 兜底。

**沙箱回归**

- [ ] 先 `browser open --scene post` 建常驻 session；每批 ≤24 步、首败即停；序列由同源 TS 引擎离线生成。
- [ ] 每关真实点击到胜利并核对 HUD 步数/星级/console error=0；`read state` 与截图双留证。
- [ ] CDP_TIMEOUT/`nextSteps:["open"]`/退出码 3：`close` → 重新 `open` → 失败关重跑，不盲点。
- [ ] CTA 沙箱只记 `confirmed` 与 console，不伪造跳转；落地页用 `open --page landing` 单独验；真机跳转/白名单/手势/振动/渲染列真机验收。

---

## 10. 未验证项（不得在复盘或发布说明中夸大）

1. 两工程本地无 `node_modules` 时，TS 类型、`catchTouchMove` 等属性合法性、`data-testid` 的 lint 规则以沙箱 `push` 后 `verify --json` 为准；本复盘引用的是评审时点源码与沙箱实测回执。
2. 沙箱 H5 浏览器无法模拟手指拖拽轨迹（CLI 仅派发 CDP 鼠标事件），落地页拖动吸附逻辑由纯函数 `resolveDragTarget` Node 单测覆盖，真机手滑手感列为真机复核项。
3. 沙箱内 `navigateToMiniProgram` 真实跳转能力为 `unknown`，CTA 仅验证点击派发与 0 错误控制台；真机跳转、`navigateToMiniProgramAppIdList` 白名单、真机 Lynx 卡面渲染、振动马达反馈均未在沙箱等价验证。
4. `useActualTti` 的 `__lynx_timing_actual_tti` 在 WebView 真机是否被消费未确认；提示表压缩耗时（K1C1 解码中位约 25–73ms，云主机 Node v22）非真机数据，中低端机估算 3–6 倍仅为估算。
5. 12 关汇总 JSON 的 `recovers` 只记录恢复次数，未保存每次 close/open 的命令与时间线；CDP 自愈段落依据 `playtest-log.jsonl` 的故障回执与 CLI 官方契约整理，未虚构操作明细。

---

## 附：关键真实文件索引

| 主题 | 路径（相对 `/home/user/Doubao/projects/`） |
| --- | --- |
| 平台适配总评审 | `huarongdao-card/docs/team/platform-adaptation-review.md` |
| 落地页架构评审 | `huarongdao-card/docs/team/review-parts/20-microapp-arch.md` |
| 卡面形态与沙箱测试 | `huarongdao-card/docs/team/review-parts/21-opencard-browser.md` |
| 视觉/安全区/两档预算 | `huarongdao-card/docs/team/review-parts/22-design-visual.md` |
| 卡面真实实现 | `huarongdao-card/opencard/src/pages/index/index.tsx`、`index.css` |
| 落地页存档/振动 | `huarongdao-card/src/game/storage.ts`、`src/game/vibrate.ts`、`src/pages/index/index.tsx` |
| 沙箱批量测试脚本 | `huarongdao-card/.tmp/klotski-tests/run-tests.mjs`、`gen-data.mjs` |
| 12 关实测汇总 | `huarongdao-card/docs/playtest/12-levels-summary.json`、`supplementary-a.json`、`supplementary-b.json`、`playtest-log.jsonl` |
| 拼图单层卡纪要 | `pintu-card/docs/team/01-pintu-redblue.md`、`02-pintu-single-layer-redblue.md` |
| 拼图卡面/引擎/图池 | `pintu-card/opencard/src/pages/index/index.tsx`、`opencard/src/lib/puzzle-engine.ts`、`pet-pool.ts` |
| 拼图落地页 | `pintu-card/src/pages/index/index.tsx`、`src/lib/pet-gallery-pool.ts` |
| 拼图几何与实测 | `pintu-card/docs/playtest/layout-exact-slot-geometry.json`、`sandbox-final-evidence.json`、`sandbox-pool-evidence.json` |
| 浏览器 CLI 契约 | `huarongdao-card/.agents/skills/douyin-interest-card-browser/references/commands.md` |
