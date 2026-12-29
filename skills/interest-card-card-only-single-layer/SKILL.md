---
name: interest-card-card-only-single-layer
description: 把小游戏玩法完整做在抖音兴趣卡 OpenCard 单层卡面、玩家刷到即可直接玩（不进落地页）时的设计与实现规范，覆盖卡面 onClick 交互边界、useCardTaro 实例存储与 ready 时序、凹槽开始键与 Date.now() 无暂停计时、100% 可解且非完成态的随机打乱、按档位最快/最少双纪录、平台要求卡面+落地页一体交付时的合规兜底页与唯一可见入口（opacity:1、低饱和但真实可点、独立 handler+stopPropagation）、插画图床 lf-aihub.douyinpic.com 与包体控制。当用户说「卡面直接玩/不要两层/刷到就能玩/单层速玩/卡面纪录/隐蔽跳转入口/落地页兜底页/图床包体」，或开发 OpenCard 卡面涉及存储、计时、打乱、跳转、图片素材时触发。
---

# 兴趣卡单层卡面速玩规范（OpenCard Card-Only）

目标：玩家在 Feed 卡面第一秒就能开始玩、通关、破纪录，**落地页不是游玩的必要路径**；同时满足平台「卡面 + 落地页一体交付、卡面保留真实跳转入口」的合规要求。本 Skill 是实战提炼，平台组件/API 白名单与槽位尺寸以当前工程下发的官方 OpenCard 能力文档和 `interest-card-cli verify` 结果为单一事实源。

## 0. 总原则

1. **玩法全部在卡面闭环**：开局、操作、胜负、结算、纪录、换图/换档都在 OpenCard 卡面完成；不做关卡解锁、不把核心玩法放进内层落地页。
2. **卡面是唯一主界面**：棋盘/主操作占卡面高度 ≥55%，状态与纪录精简为顶行小字 + 底行主功能，避免仪表盘化。
3. **合规入口最小化但真实**：当平台要求一体交付时，卡面仅保留 1 个跳落地页入口，视觉弱存在但真实可见可点；内层是完整轻量兜底页，不是空白壳。
4. **HTML 原型只用于确认**：正式代码按 OpenCard/Taro 运行时重写，禁止把原型的 `localStorage`、SVG、hover、滚动直接搬入（预览门禁见 `interest-card-html-preview-gate`）。

## 1. 交互边界：OpenCard 只准离散点击

### 1.1 组件与手势红线

- 可用组件以官方白名单为准（常见：`View`、`Text`、`Image`、`Button`、`Switch`、`Slider`、`Progress`、`Icon`、`Canvas`、`Swiper` 等）；**不可用**：浏览器 HTML 标签、原生 `<svg>` 标签与 `.svg` 背景图、`ScrollView`、`MovableArea`/`MovableView`、拖拽手势与纵向滚动容器。
- 所有玩法操作使用 `onClick` / `onClickCatch` 离散事件；需要「滑动」的玩法（如滑块拼图）改造成**点按模型**：点击空格上/下/左/右紧邻的图块，该块滑入空格 1 格。
- 触摸事件 `touches/changedTouches` 不提供 `force`；事件 `target/currentTarget` 不提供 `offsetLeft/offsetTop`，节点位置用 `useCardTaro` 实例的 `createSelectorQuery().select(...).boundingClientRect` 实测。
- 卡面容器固定槽位尺寸、`overflow:hidden`，禁止整卡纵向滚动；尺寸用槽位注入类名区分标准档/小档，不写 `@media` 猜测宿主。

### 1.2 热区与防误触

- 主要可点元素触控热区参考 ≥44×44px（小卡槽内棋盘格也尽量 ≥44px；达不到时在设计阶段向用户说明误触风险后再定档，如不做 5×5）。
- 棋盘格、主按钮、跳转入口的热区互不重叠；入口与棋盘边缘间距 ≥10px、与主按钮 ≥12px。
- 防连点穿透双保险：① 胜利瞬间置 `won/phase` 锁，操作函数首行返回；② 结算浮层完整覆盖棋盘区并带遮罩拦截点击，点遮罩只关浮层、不穿透下方图块。
- 无效点击（非相邻块、未开局、结算态）不改变棋盘、不计步，仅给轻晃/抖动反馈。

## 2. 存储：禁用 localStorage / 全局 tt / root Taro，只用 useCardTaro 实例

### 2.1 正确导入与调用形态

```tsx
import { useRef, useState } from 'react';
import { useCardTaro } from '@tarojs/taro';

const taroRef = useRef<OpenCardTaro.InstanceTaro | null>(null);
const bootRef = useRef(false);   // bootstrap 只跑一次
const readyRef = useRef(false);  // 实例就绪前禁止读写存储/计时/操作
const [ready, setReady] = useState(false);

useCardTaro((taro) => {
  taroRef.current = taro;
  if (bootRef.current) return;
  bootRef.current = true;
  bootstrapFromStorage(taro); // 内部同步 getStorageSync，一次性合并 setState
});
```

- `useCardTaro` 是 React Hook，必须在组件顶层调用，不能放进条件分支、事件回调或普通函数；**callback 在 React commit 后的 `useEffect` 阶段才执行**，render 阶段拿不到 `taro`，也不能在 render 中同步产出可渲染数据。
- 存储只用 callback 注入实例上的 `taro.getStorageSync(key)` / `taro.setStorageSync(key, value)`（以及 `removeStorageSync` 等实例方法）；**禁止** `localStorage`、全局 `tt.xxx`、`Taro.getCurrentInstance().tt`、root `Taro.getStorageSync`、具名解构 `getStorageSync`。
- 封装存储函数时显式接收 `taro` 作为第一个参数；多卡共存时各卡 facade 独立，不要缓存全局 Taro 对象。

### 2.2 首帧防闪跳时序

1. `ready=false` 的首帧渲染**固定首图 + 与正式棋盘同尺寸的奶油色骨架**，不允许先随机一局再突然跳成缓存局。
2. bootstrap 内用**同步** `getStorageSync` 一次性读出 session/纪录/偏好，校验通过后单次合并 `setState`，再置 `ready=true`；不要包 `setTimeout` 人为拖延。
3. 所有业务操作函数首行 `if (!readyRef.current) return;`，未就绪时不写存储、不起表、不响应操作。
4. `useLoad` 与 `useCardTaro` effect 先后顺序不保证：`query/data` 与 `taro` 分别写 ref，用 `bootRef` 合并触发一次初始化，不要在 `useLoad` 里直接调 bootstrap（此时 `taroRef` 可能为空）。

### 2.3 键名、数据结构与脏数据校验

- key 带版本与档位前缀，例如 `<game>:v1:session`、`<game>:v1:best:2` / `:3` / `:4`、`<game>:v1:prefs`；改数据结构时升版本，不兼容旧 key。
- 所有读写包 `try { ... } catch {}`，异常时降级为纯内存态，不能崩卡。
- 存档必须校验后再渲染：数组长度/枚举取值/整数与有限数/元素不重复；任一失败则整份 session 作废、回退默认初始局，不拿坏棋盘渲染。
- 写入时机：每次**有效操作**后立即写 session 快照（JSON 很小，同步写为亚毫秒级），防划走/切卡丢步；纪录与偏好变更立即写；不要依赖 `onSaveState` 或卸载时保存（平台无该公开 Hook）。

## 3. 计时：凹槽开始键 + Date.now() 时间戳差值，无暂停

### 3.1 开局与起表

- 待开局态在棋盘凹槽位渲染「开始」键（参考结构：虚线凹槽容器 `groove-ready-box` + 实心主色按钮 `groove-start-btn`，独立 `onClickCatch` + `event.stopPropagation()`，避免点开始同时触发棋盘）。
- 点击开始：`startTsRef.current = Date.now()`，同时 `setNowMs(ts)` 并把阶段切到 playing；开始前棋盘锁定、只允许轻晃提示，不计时、不计步。
- 也可采用「首次有效移动起表」，但必须在界面文案写清；**推荐显式开始键**，避免误触起表。

### 3.2 时间戳差值法（不要用 setInterval 累加秒数）

```ts
// 展示时长永远由当前时间戳与起点差值计算；interval 只负责刷新屏幕帧
const elapsedMs = (startTs: number | null, nowMs: number) =>
  typeof startTs === 'number' && Number.isFinite(startTs)
    ? Math.max(0, nowMs - startTs)
    : 0;

useEffect(() => {
  const timer = setInterval(() => setNowMs(Date.now()), 100); // 仅刷新显示
  return () => clearInterval(timer);
}, []);
```

- **无暂停功能、无暂停计时状态**：不提供暂停按钮；起表后看原图/打开弹层期间计时继续流逝（防止反复暂停背图刷 0.x 秒假纪录），相关规则在弹层小字明示。
- 停表时机：**最后一块逻辑归位的瞬间**固定 `finishMs = elapsedMs(startTsRef.current, Date.now())`，不等通关动画播完，动画时长不污染成绩。
- 精度展示到 0.1s，向下取整（如 `12.3s`，避免虚增成绩）；`2×2` 等快档独立展示，不与高档位混比。
- 可选的生命周期保护（非暂停入口）：`useDidHide`/页面隐藏时冻结累计值、`useDidShow` 恢复后续算，避免玩家切后台停留时间计入成绩；若实现必须在规则文案说明，且不得做成玩家可主动暂停刷纪录的按钮。

### 3.3 按档位双纪录

- 每个规格档位（如 `2×2 / 3×3 / 4×4`）**独立**存储最快时间 `bestMs` 与最少步数 `bestSteps`，切档即切对应纪录，互不覆盖。
- 合法条件：`bestMs` 为有限非负数，`bestSteps` 为正整数；读取时归一化，非法值丢弃。
- 通关结算高亮「新纪录！」并细分「新最快！」「新最少！」，同时展示本局用时/步数与历史最佳；不做星章墙、打卡、排行榜、海报分享等长线包装（纯单机一次性速玩定位）。

## 4. 随机打乱：100% 可解且非完成态

### 4.1 推荐：从完成态做合法随机游走

- 从目标完成棋盘出发，只允许把与空格相邻的块移入空格（每一步都是合法解步），走足够多步后得到初局——**天然 100% 可解**，无需再算逆序数奇偶。
- 游走时避免立即回退上一步（`prevMoved` 过滤；极小规格如 2×2 单环可允许回退但用曼哈顿距离阈值过滤平凡局）。
- 同时保证：① 不是完成态（`!isGoal`）；② 曼哈顿距离达到最小阈值（避免乱了等于没乱）；③ 多次尝试取最优，超限后用固定兜底游走，理论不可达也不返回完成态。
- 可选注入种子 RNG（如 `mulberry32(seed)`），让离线测试可复现；线上用 `Math.random`。

### 4.2 备选：纯随机排列 + 可解性校验

- 若用随机洗牌算法，必须实现可解性判定：奇数阶看逆序数奇偶；偶数阶结合空格所在行（从底数）奇偶；不满足则重洗。
- 无论哪种算法，都要额外断言「非完成态」，并在批量测试中跑大量种子（如 1 万次）验证：全部可解、全部非完成、解序列可还原。

### 4.3 步数口径与切换

- 唯一合法移动 = 点空格上下左右紧邻的图块，该块滑 1 格，`moves + 1`；**禁止点同排/同列远处块一次连滑多格算 1 步**（会让「最少步数」纪录与传统口径差数倍，玩家无法理解）。
- 切换档位/换图立即用当前图重新打乱，不弹确认框（用分段按钮高亮防误触）；打乱期间锁定操作；换图加载时先显示旧棋盘/骨架，`onLoad` 成功后再切换，避免清空成白格。

## 5. 合规兜底落地页与唯一可见入口

> 适用条件：平台规范或工程配置要求「卡面 + 落地页一体交付」（如 `cardType: post` 个人页作品）。此时卡面必须保留真实跳转入口，不能缺失，也不能用空白页/隐藏 DOM 规避。

### 5.1 全卡面唯一跳转入口

- 全工程卡面代码**有且仅有 1 处**跳转调用、只绑定在 1 个入口组件上；所有图块、按钮、分段、开关、弹层都只改卡内状态，绝不跳页。
- 跳转 API（以当前官方文档与工程封装为准）：

```tsx
import { navigateToMiniProgram } from "@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard";
// 在 useCardTaro callback 中把 taro 存入 taroRef，点击时：
const handleEntry = () => {
  const taro = taroRef.current;
  if (!taro) return;
  void navigateToMiniProgram(taro, { path: "pages/index/index" });
  // 有工程封装 @/utils/navigate-to-mini-program 时优先用封装；
  // 省略 appId / envVersion，由 SDK 注入构建期 APP_ID 并映射环境版本；
  // 禁止手写占位 appId、禁止 root Taro.navigateToMiniProgram、禁止全局 tt。
};
```

- 目标路由必须真实存在：在落地页工程 `src/app.config.ts` 注册 `pages: ['pages/index/index']`，且 `src/pages/index/index.tsx` 文件存在；不要臆造 OpenCard 自身路由或 `card-app/...` 路径。
- 开发完成后全仓 grep `navigateToMiniProgram` 复核调用点数量 = 1；平台按实际跳转行为计数。

### 5.2 可见性与热区底线（弱存在感 ≠ 隐藏）

- 外层节点必须有**正宽高**与正常背景色，`opacity: 1`；严禁 `opacity: 0`、`display:none`、`visibility:hidden`、`pointer-events:none`、零宽高、负 margin 移出屏幕等任何彻底隐藏手段（会撞「无有效入口」预检与低质审核）。
- 视觉可以低饱和、弱存在感：例如右上角小胶囊（约 34×20px，小档 31×18px；外层点击容器可加高到约 28–32px 保证热区），浅米底（如 `#FAF3E8`/`#F0E3CD`）+ 浅描边（`#E9DCC9`/`#E3D0B4`）+ 灰棕小字（如 `#A99580`），文案明确（如「画廊」），让玩家知道点了去哪，不能做成欺骗性装饰。
- **热区隔离**：入口独立外层组件、独立 handler，使用 `onClickCatch` 并在回调首行 `event.stopPropagation()`，不做根容器统一跳转委托；入口与棋盘、主按钮保持间距，正常狂点棋盘/底部按钮不会误触。
- 入口位置优先选顶行最右端等远离棋盘操作区的位置；不要放棋盘右下角或主按钮旁（误触链长，会中断正在进行的破纪录局）。

### 5.3 内层兜底页必须完整非空壳

- 落地页 `pages/index/index` 使用 `navigationStyle: 'custom'`，顶部放官方 `CustomNavSpace` 透明占位组件（避让宿主胶囊与关注组件位），标题放在占位下方内容区。
- 内容与卡面主题一致、简洁温馨且完整：例如主题画廊 = 1 张主插画 + 2 张副插画（`Image` 用 `aspectFill`）+ 一两句原创文案 + 「回到卡片即可继续游玩」轻引导。
- **禁止**空白页、「占位/测试/未完工/示意/Lorem」字样、纯图片无内容、与卡面无关的堆砌；不放底部 tabBar、不自绘多栏目切换条（除非平台明确要求）；不读写卡面进度，玩家不进内页也能完整通关。
- 内页素材同样使用平台图床 https URL（见第 6 节）。

## 6. 图片素材：平台图床与包体控制

1. **上传平台图床**：萌宠、插画、角色等位图通过官方 CLI 的 `transfer-file`（以当前 CLI 命令为准）审核转存，取得 `https://lf-aihub.douyinpic.com/obj/developer/<cardId>_ext/...` 形式的匿名可访问地址后，再写进代码常量映射表（集中在 `src/lib/*pool.ts` 一类资源文件，不散落硬编码）。
2. **禁止使用**：豆包/对话内部 media URL、会过期的搜图/生图临时链接、本地路径、`data:` Base64 大图、未验证的图片转换参数 URL；同内容图片复用已返回 URL，不整批重传。
3. **包体控制**：
   - 多图走远程 URL 直链，不把数 MB 原图打包进卡包（参考案例：12 张原图合计约 2.5MB，全量入包会显著膨胀首屏解压负担）。
   - 按卡内最大显示尺寸的 2x 出图即可（如棋盘显示宽约 324 逻辑 px，物理像素约 648px）；单图体积尽量压缩，具体包体上限以 `interest-card-cli verify` 与官方文档为准，不臆造数值。
   - 首屏当前图立即渲染，其余图用屏幕外/1px 隐藏 `Image` 空闲预取；切图先预取 `onLoad` 成功再切换，`onError` 重试 1 次，再失败保持旧图并轻提示。
   - 卡面切块可用 `View` 背景图方案：`backgroundImage: url(当前图URL)` + `backgroundSize: "${n*100}% ${n*100}%"` + `backgroundPosition` 按 `col/(n-1)*100%`、`row/(n-1)*100%` 计算（**分母是 n−1**；N=2 为 0%/100%）；OpenCard 禁 SVG，凹槽爪印等装饰用多个圆角小 `View` 圆点拼，不用 `<svg>`。
   - 禁止用 canvas 切跨域图（未配 CORS 会污染画布）；`<Image>` 与背景图显示不读像素，无跨域问题。
   - 主应用预加载列表（如 `preloadDataList`）只放首屏默认图 1 条，公开稳定 HTTPS 完整 URL，数量与配额以官方文档为准，不一次性塞全部图抢占首屏带宽。

## 7. 交付验收清单（代码 + 沙箱真玩）

- [ ] 不进落地页即可完成开局→操作→通关→结算→重开/换档全闭环；卡面无纵向滚动、棋盘占主体。
- [ ] 全仓无 `localStorage`、全局 `tt`、root `Taro` 实例 API；`useCardTaro` 顶层调用，`ready` 闸口与首帧同尺寸骨架到位，无闪跳。
- [ ] session 与双档纪录可恢复，脏数据/异常存储降级不崩；写入时机覆盖每次有效操作。
- [ ] 凹槽开始键/首动起表正确；计时为 `Date.now()` 差值、无暂停、归位瞬间停表、0.1s 精度；双档最快/最少独立。
- [ ] 打乱经批量种子测试 100% 可解且非完成态；步数口径为相邻单格 1 步，无效点击不计步。
- [ ] 唯一入口：grep 跳转调用 =1；`opacity:1` 正宽高、低饱和可见、热区隔离、独立 handler + `stopPropagation`；跳转目标路由与页面真实存在。
- [ ] 兜底内页内容完整、无占位字样、无 tabBar 堆砌，且不依赖卡面进度。
- [ ] 图片均为平台图床 https（`lf-aihub.douyinpic.com` 等官方域名），无 Base64/内部临时 URL；包体与 `verify` 通过。
- [ ] 沙箱浏览器在标准/小档/窄屏尺寸真实点通，`console` 0 error（配合 `interest-card-ai-playtest-gate`），截图留证。

## 8. 反模式速查

| 错误做法 | 后果 | 正确做法 |
| --- | --- | --- |
| 卡面做拖拽/滚动/滑块手势 | OpenCard 不支持，真机失效 | 改点击相邻块模型，容器禁滚动 |
| 用 localStorage/全局 tt 存进度 | 卡面实例隔离失效、审核/运行异常 | `useCardTaro` 实例 `get/setStorageSync` + ready 闸口 |
| render 阶段同步读存储并先随机一局 | 首屏闪跳、状态不一致 | 同尺寸骨架 + effect 内同步 bootstrap 一次合并 setState |
| setInterval 累加秒数或做暂停键 | 计时漂移、可刷假纪录 | `Date.now()` 时间戳差值，无暂停，归位瞬间停表 |
| 纯随机洗牌不校验可解性 | 出现死局，玩家无法通关 | 合法随机游走或奇偶校验 + 非完成态断言 |
| 点远处块一次滑多格算 1 步 | 最少步纪录口径失真 | 只允许相邻块单格滑动，1 格 1 步 |
| 入口 `opacity:0`/`display:none` 或内页空白 | 撞无有效入口预检与低质审核 | opacity:1 低饱和小胶囊 + 完整兜底页 |
| 入口绑根容器委托、热区贴棋盘 | 狂点误触跳页中断对局 | 独立 handler + stopPropagation + 间距隔离 |
| 图片 Base64 打包或用内部 media 链接 | 包体膨胀/链接过期裂图 | `transfer-file` 转平台图床，远程 URL + 预取 |
| 把 HTML 原型代码直接搬进卡面 | SVG/localStorage/hover 等不兼容 | 按官方 OpenCard 规范重写并沙箱验收 |
