# 经典华容道（Klotski）· 平台适配专项差异评审（红蓝对抗定稿）

- 项目：本地 `/home/user/Doubao/projects/huarongdao-card`（projectId `card_7724616846107855656_ext`、AppID `tt70c1067cee8ceea301`、CardAppID `ttb035c6882e782e5b22`、`cardType="post"`、`server_deploy_mode="none"`、`cardData.serviceDomain="open"`）。
- 日期：2026-12-29。本评审由三个只读专项评审合成（子报告含行号级证据：`docs/team/review-parts/20-microapp-arch.md`、`21-opencard-browser.md`、`22-design-visual.md`），并吸收用户最新拍板的三项补充（通关解锁、滑动手感、可开关振动）。DESIGN 定稿在根目录 `DESIGN.md`（`check-design.py` 已实测 `{"ok": true, "errors": []}`）。

## 0. 头号环境事实与推翻旧假设的地方

1. **落地页是 WebView（Taro + React + Tailwind + SDK UI），不是 Lynx！**
   - 证据：`node .agents/skills/douyin-interest-card-generate/scripts/landing-renderer.mjs pages/index/index` 实测返回 `{"renderer":"webview","skill":"references/microapp/microapp-webview/SKILL.md"}`；`src/app.config.ts` 无 tabBar；`config/card-routing.json` 顶层 `"cardType": "post"`。已过审的第一款水井棋 `shuijingqi-card` 同样是 WebView 落地页 + post。
   - 推翻的影响：`docs/team/12-klotski-visual-direction.md` 里按 Lynx 落地页写的「禁 filter / 多层阴影 / radial-gradient / 只用 Lynx 组件」**不适用于落地页**（落地页在 WebView 中可适度用多层阴影与渐变，但仍需克制）；相反落地页要守 **WebView / Taro 的硬规则**：禁 `src/pages/**` 从 `@tarojs/components` 导入 `Button`（改从 `@open-dy/vibecoding-sdk-taro/ui/button` 导入）、禁固定 px Tailwind 任意值（`w-[340px]` 等，标准类与 rem 可用）、主列表禁 `ScrollView`（用 `View` 自然布局）、禁 `Taro.getEnv()` 双端分支、禁直接操作 DOM、禁 `window.localStorage`（用 `Taro.getStorageSync/setStorageSync/removeStorageSync` 包 try/catch + 内存降级）。12 号文的 Lynx 限制只留给 **OpenCard（卡面）** 参考。
2. **`cardType=post` 双端差异红线（优先于普通兴趣卡规则）**：
   - 落地页无底部常驻 TabBar（含自绘平级切换栏）；选关、胜利、奖章均做成同页状态弹层（不是 tabBar，也不是新页面路由）。不调用 tabBar API。
   - **OpenCard 卡面只允许点击**（`onClick`/`onTap`）：禁 `onTouchStart/Move/End/Cancel`、`onPointer*`、`onMouse*`、`onLongPress`、拖拽/滑动/滚轮/双击事件及全局监听，禁 `Swiper/Slider`、`scrollX/scrollY`、`overflow:auto/scroll`。卡面连「按住拖动」都不能写。
   - OpenCard 禁 `openSchema`、`ChannelVideo`、`navigateToVideoView`。
   - OpenCard **有且仅有一个落地页跳转入口**（按跳转行为计数）：卡面唯一 CTA `id="btn-enter"`（文案「进入完整关卡」，区别于宿主外壳 Button「破阵闯关」，避免 widget.md 同文案入口重复争议）调 `navigateToMiniProgram(taro, { path: "pages/index/index?from=card&level=12" })`（具名导入自 `@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard`，在 `useCardTaro` 保存的 `taro` 实例上调用，**省略 appId**，SDK 用构建注入 `APP_ID`）。卡面内的「重开演示」`card-btn-restart-demo` 只重置内存棋盘、不跳转，不计入跳转入口。若真机/审核仍认为 CTA 文案或样式与宿主相似，Plan B 只调整卡内 CTA 文案/视觉（保持**恰好 1 个**卡内跳转入口，不能删成 0 个，因为 post 规则是「有且仅有一个」；已过审水井棋卡内 CTA 与宿主同文案也通过了审核，当前用差异化文案「进入完整关卡」已主动规避争议）。
   - 卡面数据：`deployMode=none` 下保留模板 `useLoad + useCardTaro + resolveCardData` 引导壳和 `__noServer` 骨架，把 `opencard/card-data/local-data.ts` 的 `localCardData` 填成符合现有 `CardData` 类型的非空对象（不改 `types.ts` 接口、不改 `server/` 骨架、不补发 `/api/dy_card/data` 请求），棋盘本体用纯本地关卡常量渲染。
3. **卡面壳层与渲染细节**：保留 `.widget-root`（12px 圆角、100% 宽高、overflow hidden）与挂在 `.widget-body` 上的唯一 `__lynx_timing_flag="__lynx_timing_actual_fmp"`；覆盖模板 `padding:3.2vh 4.3vw` 与 CTA `height:10vh` 的 vh/vw 失真写法（改固定 px/rem 预算）；禁 `@media`；棋子外层按 `left:c*25%, top:r*20%, width:w*25%, height:h*20%` 百分比绝对定位，棋盘外框用 `useCardTaro` 内 `createSelectorQuery` 量 `.widget-body` 算 4:5 px 尺寸（失败回退紧凑尺寸，避免测量循环）。

## 1. 红队 vs 蓝队交锋结论汇总

| 议题 | 红队风险质疑 | 蓝队方案 / 实测证据 | 主控最终裁决 |
| --- | --- | --- | --- |
| 动画与沙箱点击冲突 | `browser act click` **点击前不等待动画**（`preview-frame-action.mjs:404-421`），`--expect stable` **只比对文本与可视元素计数、不感知 transform 几何**（`preview-session.mjs:309-312`）。若外层命中盒做 200ms 位移过渡，连续点击会读旧 rect 导致错点或 `target-covered`。 | 棋子/落点外层命中盒 `transition:none`（0ms）瞬时更新位置；选中金圈、提示光晕、礼花、印章缩放等动效只放在**非命中的内层子节点**（box-shadow/opacity/内层 transform），无 infinite scale 呼吸。 | 采纳蓝队修正版：外层 0ms 落位，内层做视觉光效。保证 12 关连续真实点击 100% 稳定。 |
| 选择器 `id:` 匹配机制 | 源码证实 `id:` 只查 `[data-testid]`（`cli.mjs:160`），**不匹配 HTML `id` 属性**；SDK `Button` props 声明了 `id` 但未声明 `data-testid`。 | 用 `dt(t)` 辅助函数返回 `{ id: t, 'data-testid': t }` 展开传入 JSX（TS 对展开对象不做多余属性报错），SDK Button 与 Taro View 上均同时带 `id` 与 `data-testid`；测试优先 `id:`（即 testid），备用 `css:#...` 或 `text:`。 | 采纳；所有锚点严格使用 `DESIGN.md`「实现契约补充」清单。 |
| `run --steps` 批次上限 | `run` 每批限 1–30 个 argv 数组（`cli.mjs:1057-1063`），首败即停。 | 12 关按「唯一直滑单击 + 两击落点」状态机离线模拟：总点击 **884 次**，L12 横刀立马 **124 次**（38 直滑 + 43 两击），每关分 ≤20 步小批跑；先手动 `browser open --scene post` 建常驻 session，再分批 `browser run --steps <file>`。 | 采纳；点击序列由与线上完全同源的 TS 引擎离线生成，杜绝序列与代码状态机漂移。 |
| 提示表 737KB 体积与冷启动 | 原 packed 文本 737,359B（Base64 98 万字符），塞卡面或首屏同步解码会拖慢冷启动与包体。 | 自定义 **K1C1（前缀压缩 + LZ77 位流）**：Base64 仅 **225,936 字符**；纯 TS 解码器零 DOM/atob 依赖，Node 22 实测 46,085 条逐字段 mismatch=0，中位耗时 **25.07ms**（首次含 JIT 约 41.5ms）。独立模块懒加载 `await import()` + 首屏延迟 ≥1.5s 空闲预热，Map 只建一次。 | 采纳 K1C1，参考文件已落盘 `docs/klotski-ref/{encode_hints_k1c1.py,hint-codec-reference.ts,hints-k1c1-base64.txt}`。**提示表只进落地页 `src/`，卡面只用 O(20) 单棋连通遍历，绝不加载提示表或跑全量 BFS。** |
| 存储与解锁一致性 | 深链直达未解锁关可能造成「已通关但列表仍锁」矛盾；`window.localStorage` 违规。 | 键 `klotski_save_v1`，全 `Taro.*StorageSync` + try/catch + 内存降级；`unlocked` 初始 1，通关 `n<=11` 解锁 `min(11,n+1)`；L12 名局直通恒开。 | 用户拍板「通关解锁」：L01 初始开、L01→L11 依次通关解锁；L12 横刀立马作为「名局直通」常驻开放（承接卡面 CTA `?from=card&level=12` 跳入后立即可玩，选关弹层内打「名局直通」金标，不与主线锁定混淆）。URL `level` 合法且（为 12 或 ≤unlocked）才直达，否则默认直接开局最高已解锁关（不先弹选关遮罩，首屏就是棋盘）。提供带二次确认的「重置进度」（清后回到 `{1,12}` 开放）。 |
| 组件库与弹窗 | `src/pages/**` 禁 Taro `Button`；`disabled` 在 SDK Button 的 View 分支不自动拦点击；主列表禁 `ScrollView`（H5 丢子树）。 | 普通按钮从 SDK `ui/button` 导入，回调内部自判禁用并给反馈；弹窗用 `View` 遮罩 + `View` 面板（页内覆盖层）；图标用已在依赖中的 `@open-dy/lucide-taro` 或文字，不用 SVG 文件/emoji。 | 采纳；弹层内 12 关 3×4 网格 + 八项奖章墙 + 重置入口紧凑排布，320px 宽不挤。 |
| 服务端 / 日志 / TTI / 隐私 | `server_deploy_mode=none` 误初始化数据库或发接口请求会被探针拦截；本地点击乱发业务日志违反禁令。 | 保持 none + 双 Empty=true + `serviceDomain:"open"` + 空路由 + `DataFetchMode:"dynamic"`，不碰云库；纯本地 UI 正常路径 0 业务日志；内联 `useActualTti`（try/catch + setData 守卫）；隐私已补 id=1（`capability privacy list` 已回读确认）。 | 采纳；报告中早期子代理看到的「隐私 items 为空、appName 占位、feed 旧青玉背景」均为其读取时点早于主控写配置——主控已核实当前隐私 id=1 已生效、`appName="经典华容道解谜"`、图标已过审 `iconApproved:true`、feed 胡桃木背景与 `#2b1b12` 已 push。 |

## 2. 用户三项追加拍板的专门回应与实现方案

### ① 「通关解锁」
- 落地页选关弹层：L01 初始开放；通关第 N 关（1≤N≤11）解锁第 N+1 关；未解锁项 `data-locked="true"`、显示锁图标/置灰与关号，点击给 toast「先通过第 N 关」且不进入；已通关项显示金色勾与最佳步数/星级。
- **L12 横刀立马例外说明**：作为「招牌名局 · 直通」常驻开放并打金色「名局直通」标签。理由：卡面演示固定用横刀立马经典阵型，其 CTA 跳入落地页带 `level=12`，若 L12 需通关 L11 才解锁，玩家从卡面点进来会面对锁关，直接违背「承诺兑现」。主线 11 关严格通关解锁，招牌名局随时可挑战。该规则在选关弹层顶部用一句话向玩家写明：「通关前一关解锁下一关 · 横刀立马名局随时可挑战」。
- 「重置进度」入口放选关弹层底部，二次确认弹窗（`pc-reset-modal` → `pc-btn-confirm-reset`）后清空 `unlocked/starsByLevel/bestSteps/totalWins/achievements`（`unlocked` 归 1），**保留玩家的 `vibrateOn` 振动偏好**（重置的是关卡进度不是设备偏好，更合理；设计稿此处统一为保留 `vibrateOn`）。

### ② 「能不能滑动的」——双端能力边界如实回答
- **平台硬约束（卡面 OpenCard）**：post 卡面被平台规范明确禁止 touch/drag/滑动事件（`post-card-differences.md:28-36`），因此**卡面不能做成手指按住拖动**。卡面提供「点按滑牌」：单击棋子若可达落点唯一则直接滑到该格（计 1 步），多个可达落点则显示金色落点圆点供点选滑过；木牌落位与光效反馈清晰。
- **落地页 WebView（`src/`）**：该手势禁令只针对 OpenCard，落地页允许触摸事件（模板自带 `src/lib/pointer.ts` 读取 `touches`、官方 `canvas-2d.md` 示例使用 `onTouchStart/onTouchMove/onTouchEnd`）。落地页实现**双模式并存**：(a) 点选落点 + 唯一直滑单击（默认主路径，也是自动化点击测试路径）；(b) **手指按住木牌拖动滑牌**（内层视觉木牌 `transform: translate3d` 跟手，松手按主轴方向吸附到合法可达落点、共用 `attemptMove` 计 1 次 bend 步，非法落点回弹；拖动后的合成 click 用 `suppressClickRef` 吞掉防双触发；棋盘容器 `touch-action:none` 防整页抢滚动）。若 `verify` 静态扫描对 `src/` 触摸属性报错，按预案移除 touch 属性降级纯点选并如实汇报。
- 测试边界如实声明：沙箱 `browser` CLI 只有 `click/fill/scroll/press/wait`（派发 CDP 鼠标事件），**无法模拟手指拖拽轨迹**；因此拖动吸附逻辑用纯函数 `resolveDragTarget(board, pieceId, dx, dy)` 在 Node 离线单测覆盖多方向/回弹边界，真实沙箱 12 关通关用 `onClick` 真实逐次点击验证；真机手滑手感列为真机复核项，不虚报已在浏览器拖过。

### ③ 「能不能有振动反馈啥的，可以开关」
- 已核实平台原子能力 `tt.vibrateShort`（Android 约 30ms、iOS 约 15ms）：microapp 与 opencard 能力索引均收录，最低基础库 `1.0.0`，**无需用户授权**、无参数；常见错误码 119501（振动器不可用/模拟器不支持）、119583（无权限）。调用详情文件：`.agents/skills/douyin-interest-card-capability/references/microapp/api/vibrate-short.md`、`.../opencard/api/vibrate-short.md`。
- **落地页方案**：顶栏工具排常驻「震动」开关胶囊 `id="pc-btn-vibrate"` + `data-testid="pc-btn-vibrate"`，可见文案固定 `震动：开` / `震动：关`（全角冒号，预留 min-width 不跳动），默认 `开`，持久化在 `klotski_save_v1.vibrateOn`，切换立即生效并落盘（重置进度不清此项）。触发时机：**仅当 `vibrateOn===true`** 且在用户手势（点击落子、拖动松手滑牌成功、点击确认）**同步调用栈内**触发一次 `Taro.vibrateShort()`，胜利脱困额外触发一次轻震；每次移动最多一次，绝不在 `touchmove` 每帧震动。封装 `src/lib/klotski/vibrate.ts` 做 `typeof t.vibrateShort === 'function'` 守卫 + try/catch + `fail` 回调 `console.warn`（**不用 `console.error`**，保证模拟器/沙箱 119501 不污染 error console），60ms 节流，开关关闭或 API 不可用时完全静默回退纯视觉反馈。
- **卡面为什么不放开关也不震动**：卡面是纯内存演示态、两档高度预算（尤其 343×300）排满，且卡面没有开关时默认震动会让玩家无法关闭；所以卡面只做视觉反馈、不调用振动，统一由落地页开关掌控。汇报中向用户讲清这一点。

## 3. 其余平台验收要点
- **基础信息 / BGM / 背景 / 域名**：`publish config` 已存 `appName=经典华容道解谜`、简介（含提示/悔棋/八项奖章承诺，代码均已兑现）、过审无字图标、`public` 可见性、纯汉字 searchAlias/searchTag；隐私 id=1 已补。BGM 只用 `feed/feed-card.json` 的 `BgMusicUrl` 由宿主播放（落地页 `landing_behavior: "pause"`），代码内零音频播放器。图片素材全部使用本卡 `lf-aihub.douyinpic.com` 稳定无时效 HTTPS 地址（小井鱼两图已转存本卡 ext 名下 `99e27c379f64.png` 与 `ae71467f9660.png`），`Image` 带 `onError` 降级。
- **胜利与计步口径**：4×5 棋盘，曹操 `cao` 宽 2 高 2，左上到 `(r=3, c=1)` 即「曹操脱困」判胜（占第 4–5 行、第 2–3 列，正对底部华容道口视觉开口），播出口金光 + 非命中层礼花 + 朱红印章风胜利层，不需再走一步出关。计步「一子一动（bend）」=1 步，12 关 `minSteps` 依次为 13/32/32/34/39/47/56/60/62/70/72/81（L12 为 81 步，严禁沿用旧单格步 85/116 口径）。三星 `moves <= minSteps`（取关卡 `starThresholds.three`）、两星 `moves <= starThresholds.two`（`ceil(minSteps*1.3)`）、其余一星；提示不扣星、悔棋回退步数与棋盘并记 `undosUsed`。八项奖章定义与用户预览 HTML 完全一致（`first-win/no-undo/star3/star3-5/win-5/win-hengdao/win-all/all-star`）。
- **字体与图片尺寸**：棋名用系统 serif/黑体回退栈（禁 WebFont），四将姓名每字一行两个 `Text`（不用 `writing-mode`），「曹操」横排 + 金底朱字「魏」小印章块（真实 `View`+`Text`，不用伪元素）。

## 4. 未验证项（发布前如实核对）
1. 工程本地无 `node_modules` 且规则禁本地跑 `pnpm install/verify`，TS 类型、`catchTouchMove` 等属性合法性、`data-testid` 在 lint 中的规则以沙箱 `push` 后 `verify --json` 实际结果为准。
2. 沙箱内 `navigateToMiniProgram` 的 `web_simulator_support="unknown"`：只记录点击回执、console 与是否真跳路由，不伪造跳转成功；落地页 `?from=card&level=12` 用 `open --page landing` 或 open URL query 单独实测。
3. 真机 Lynx 卡面渲染、真机手指滑牌手感与真机振动马达反馈在沙箱 H5 浏览器不可等价替代，列为真机验收项。
