# 22 · 经典华容道 美术/设计评审与 DESIGN.md 落地方案（只读核查 + Pillow 预研）

> 本轮边界：只做只读核查、`/tmp` 本地 Pillow 预研与本评审文档。**未修改** `src/`、`opencard/`、`config/`、`scripts/`、`package.json`、`feed/`；未执行 `transfer-file`、`asset card-background`（仅 `--help`）、`cover` 写操作（仅 `cover anchor --help`）、`push`、`pnpm`；未触碰 `/home/user/Doubao/projects/shuzi-huarongdao`；`shuijingqi-card` 仅只读参考。
> 日期：2026-12-29。工程根：`/home/user/Doubao/projects/huarongdao-card`（`.dycard/project.json`：`projectId=card_7724616846107855656_ext`，`projectName=经典华容道`，新空白卡 `cardType=post`）。

---

## 0. 结论速览（给主控）

1. **素材门禁可走 `native / semantic-geometry`，契约 `assets: []`，检查器可 `ok:true`。** 华容道的 4×5 格、滑动木牌、凹槽、出口本身就是「语义几何结构 = 操作对象」，牌面姓名/「魏」/「兵」由真实 `Text` 渲染，不依赖 AI 生图。同构先例：`/home/user/Doubao/projects/shuijingqi-card/DESIGN.md`（`mode:"native"` + `semantic-geometry` + `assets:[]`），已实测 `check-design.py` 对它返回 `{"ok": true}`。
2. **检查器只校验契约 JSON 结构**（唯一契约段、字段枚举、`assets[].resourceFile` 真实存在、states 覆盖），**不校验** `## 视觉方向` 等章节标题、Layout/Component 取值、example 绝对路径、Taro 路径、正文与契约一致性——这些是 design skill 的人工门禁，别被任务书里「检查器校验章节名/Layout 枚举」的说法误导（以 `check-design.py` 127 行源码为准，见第 2 节）。
3. **小井鱼 2 个 URL 可直接复用**（实测 `HEAD 200 image/png`，无时效 query，符合 CLI SKILL 156 行「平台返回且不带时效参数的地址」），但**不要放进契约 `assets`**：检查器要求 `resourceFile` 是 DESIGN.md 目录内真实存在的项目文件（URL 过不了）；鱼是辅助角色，契约留空与水井棋做法一致。跨卡 ext 路径复用的审核风险与转存备选见 3.3。
4. **背景**：推荐 Pillow 程序化深胡桃木纹 16:9 hero（`/tmp/klotski-presearch/` 已验证木纹、9:16 转换脚本与中文字形全通），正式生产走 `interest-card-cli asset card-background .tmp/hero.jpg --json`（CLI 一体取色+拼 1440×2560+转存，优先于 widget.md 沙箱四步），或按 widget.md 四步。`PrimaryColor` 必须以 CLI/转换脚本输出的 `baseColor` 为准（目标深檀褐 `#241509`）；**当前 `feed/feed-card.json` 的 `#093534` 与旧背景 URL（属 `card_7703969601052379938_ext`，非本卡）是旧青玉主题残留，实现阶段必须随背景流程替换**（本轮禁写 feed，仅报告）。
5. **图标有合规冲突**：`references/basic-info.md` 明确 appIcon「**不放文字**」（≥200×200、≤2MB、缩到 200 可辨）。任务书的「魏」字印章版字形已用本机 Noto Serif CJK SC Black 验证清晰，但**推荐无文字几何版**（朱漆金边牌形+胡桃木框+金色出口箭头），含「魏」字版作备选、以 `publish config` 预检/审核为准。
6. **红队最大风险**：① 落地页是 **Taro + Tailwind（宿主 WebView 容器渲染）**，12 号文里 Lynx 专属限制（禁多层阴影/filter/radial-gradient 等）不能照搬，但 Tailwind 工程**禁固定 px 任意值**、且 `src/base.css` 把 `html{font-size:4vw!important}`（375 宽下 1rem=15px，随屏宽缩放），12 号文 px 预算表不能直接写成 `w-[248px]`；② 模板 `opencard/src/pages/index/index.css` 的 `padding:3.2vh 4.3vw` 与 CTA `height:10vh` 是视口单位，在 300 槽高会严重超标，业务 CSS 必须覆盖（保留 `.widget-root` 壳层契约，不改壳层语义）；③ 卡内 CTA「破阵闯关」与宿主 `feed-card.json` 的 `Button:"破阵闯关"` 同文案，存在 widget.md「不重复同语义入口」争议，需主控按 12 号文 §4.3 留豁免依据，备选卡面纯预览、只留宿主入口；④ CLI 124 行禁的是 `<web-view>`/`iframe` **组件嵌外站**，不是宿主 WebView 渲染的 Taro 落地页，勿误判。
7. **追加需求已并入草稿（2026-12-29）**：① 通关解锁 L01–L11 依次解锁，**L12「横刀立马」名局直通常驻开放**，选关弹层对 L12 打「名局直通」金标、未解锁关显示锁定态，并在弹层底部放「重置进度」入口（二次确认）；② 落地页顶部工具排放震动开关，`id` 与 `data-testid` 均为 `btn-vibrate`，可见文案严格为 `震动：开` / `震动：关`，320px 窄屏与「选关」同排不挤（「重置进度」收进选关弹层以省宽度）；③ 落地页木牌支持手指拖动 + 点选落点（提示文案「拖动木牌或点选落点」），卡面只做点按滑牌 + 平滑 transform 过渡，不做拖拽手势、不放震动开关。

---

## 1. 核查基线（本轮实际读过的文件与现状）

### 1.1 Skill 与规范（绝对路径）

| 文件 | 关键结论 |
| --- | --- |
| `/home/user/Doubao/projects/huarongdao-card/.agents/skills/douyin-interest-card-design/SKILL.md` | 输出模板字段；`## 视觉方向` 须在最前；写完跑 `check-design.py` 到 `ok:true` 才进实现；参考 example 须读全文并记录绝对路径、保留/删除/重组 |
| `…/references/system.md` | OpenCard 完整 token 契约（根面板/文字/表面/分隔/交互项/选中/结果/CTA/状态）；根字号 16px；禁 WebFont；`.widget-root` 圆角字面量 12px；落地页不套 widget token |
| `…/references/visual-assets.md` | 无图仅限 4 个封闭条件：`user-no-image / numeric-data / semantic-geometry / text-task`；背景、图标、点缀不能代替主体；DESIGN.md 不写素材 URL/算色结果；`status` 自由文本（但**契约 JSON 只收 `ready`**） |
| `…/references/widget.md` | 壳层 `.widget-root/.widget-header/.widget-body/.widget-footer`；小 343×300、中 370×442、大 398×481；小档防压扁/防挤文字、中档余高必须有去向；背景四步（16:9 2560×1440 生图→取色→`convert-card-background-to-9x16.py` 拼 1440×2560→`transfer-file`）；`CardBackgroundUrl/PrimaryColor` 只写 `feed-card.json`，设计稿不写 URL |
| `…/references/layout.md` | 6 个 Layout（Test/illustrated、Test/image、Trend、Vote、Random Flip Decision、Tarot）**均不匹配棋盘解谜**；原文「没有匹配 Layout 时，用 widget 的最小骨架组合所需组件」；「解谜/操作」小档保盘面与控件、中档展开演算记录/目标对照/提示区 |
| `…/references/component.md` | 选中 `button`（CTA/操作键，44/36/28/24 高度、按下蒙层、禁用 opacity）+ `metrics`（步数/最少步 HUD，chip+数值）；OpenCard 禁直接引用 SVG 文件/data URI，图标走位图或文字控件 |
| `…/references/design-handoff.md` | 唯一 `## 视觉交接契约` + 一个 `json` 围栏；`surface/mode/nativeReason/basis/visualFocus/assets/states` 字段语义；`assets[].status` 契约仅 `ready`；native 无主体时 `assets` 可为空；`both` 必须覆盖 OC initial/result + MA result |
| `…/scripts/check-design.py`（127 行，全文已读） | 见第 2 节源码级规则 |
| `…/scripts/convert-card-background-to-9x16.py`（595 行，全文已读） | 输入任意比例归一化 1440×810 hero 贴顶，输出 **1440×2560**；下方 MainColor 填充+羽化+汽水渐变+顶部 108px 黑遮罩；MainColor HSL L%>30 自动压到 30；`--no-meta` 可只出图 |
| `…/assets/shared/widget-shell.css` | 共享壳层（工程 `index.css` 是其旧版副本，差异：工程版无 `box-shadow:var(--widget-shadow)`，两者都有 `3.2vh 4.3vw` padding 与 `10vh` CTA） |
| `…/assets/component/button/example.tsx` + `example.css`（全文已读） | 保留：44px 主按钮高度、按下 `rgba(0,0,0,.14)` 蒙层、`is-disabled{opacity:.34}`、单行省略；**删除**：示例固定抖音红 `#fe2c55`、`Svg` 图标用法（OpenCard 禁内联 SVG）、`vh` 圆角 |
| `…/assets/component/metrics/example.tsx` + `example.css`（全文已读） | 保留：label+value+unit 的 chip 层级、数字字重；**删除**：`33px` 大数值与 `20vw/4.6vh` 等 vw/vh 尺寸、固定 `#ff2e68` 强调色、`grid` 三列在 343 窄槽的用法（卡面 HUD 改紧凑横排） |
| `…/references/sar-game.md` | 仅 SAR Canvas 卡内试玩适用；本卡是 DOM/Text 棋盘预览 + WebView 落地页，**不按 SAR 门禁**，但其「300/436 槽高、画布尺寸稳定、HUD 不遮操作、安全区实测」可作验收参考 |

### 1.2 已过审参考与本工程现状

- `/home/user/Doubao/projects/shuijingqi-card/DESIGN.md`：已过 `check-design.py`（本轮实测 `ok:true`）。关键写法：`surface:"both"`、`mode:"native"`、`nativeReason:"semantic-geometry"`、`assets:[]`、4 个 state（OC initial/result、MA initial/result），鱼 URL 只出现在正文素材计划、不进契约。`/home/user/Doubao/projects/shuijingqi-card/feed/feed-card.json`：`PrimaryColor:"#172525"`、背景为 1440×2560 已转存地址、`Button:"开始闯关"`。
- 本工程 `opencard/src/app.css`：`：root{font-size:16px!important}` + 模板默认深色 token（白透明系），**尚未改成木色主题**；`opencard/src/pages/index/index.css`：`.widget-root` 壳层（flex column、100% 宽高、`border-radius:12px`、`overflow:hidden`、`background:var(--widget-bg)`、1px 边）+ `3.2vh 4.3vw` padding + `.widget-footer .widget-primary-cta{height:10vh}`；`index.tsx` 仍是「从这里开始补充」空白态 + FMP 属性 `__lynx_timing_flag="__lynx_timing_actual_fmp"`（实现时保留该 FMP 挂点）。
- `opencard/card-data/local-data.ts`：`localCardData = null`；`opencard/src/services/card-data.ts` 是 stateData/userInitialData/随包数据解析链。**当前工程没有任何素材映射文件**，契约 `assets` 留空可避开 `resourceFile` 问题；鱼图映射位置建议实现侧新建（见 3.3）。
- 落地页 `src/`（Taro + Tailwind，`postcss.config.mjs` 挂 `@tailwindcss/postcss`，`src/app.css` 引入 `weapp-tailwindcss` 与 SDK ui 样式）：`src/pages/index/index.tsx` 为空白页，文件头注释明确「静态视觉优先 Tailwind className；**禁止固定 px 的 Tailwind 任意值**（如 `w-[340px]`、`text-[14px]`）；内联 style 仅用于运行时动态值」；`src/base.css` 有 `html{font-size:4vw!important}`（375px 宽 → 1rem=15px，390 → 15.6px，320 → 12.8px）；`src/app.config.ts` 与 `src/pages/index/index.config.ts` 现状 `navigationStyle:'custom'`、`navigationBarTextStyle:'black'`（**需改 white**）、`navigationBarBackgroundColor:'#ffffff'`；`src/components/custom-nav-space.tsx` 是透明占位（高度由 `useCustomNavLayout` 实测），注释要求「顶部背景需要连续时，将它放在对应的首屏顶部视觉容器内」，中间区留给官方关注组件、禁止放标题。
- `feed/feed-card.json` 现状（**本轮未改**）：`CardBackgroundUrl` 为 `card_7703969601052379938_ext/ba2ef9c2f076.png`（模板/旧卡资源，非本卡 projectId），`PrimaryColor:"#093534"`（旧青玉主题），`Button:"破阵闯关"`，`ContentInfoList[0].PageIndex:"pages/index/index"`、`PageURL:""`（尚未 share-link），`BgmConfig` 已配 auto_play/pause。
- 小井鱼 URL 连通性（只读 HEAD）：正面 `…/card_7724300138918906675_ext/4c77574b2ba9.png` → `200 OK image/png`、`content-length:221785`、无 query；侧面 `…/27778df9959a.png` 同目录（任务书给定，未重复下载）。
- CLI（`/home/user/.npm-global/lib/node_modules/@open-dy/interest-card-cli/`）：`card-skills/douyin-interest-card-cli/SKILL.md` 126–171 行（资源白名单、仅曲库与已有无时效平台地址可直接用、`transfer-file` 串行规则）、135–146 行（`## 视觉方向` 六要素）、150 行（`asset card-background` 优先流程）、154–172 行（素材上传）；`references/card-background.md`（16:9 建议 2560×1440、`asset card-background <input> --json [--base-color]`、`--no-upload` 仅本地预览不可写配置）；`references/basic-info.md`（图标 ≥200 方图、≤2MB、**不放文字**、随 `publish config --icon` 保存、不进代码）；`cover anchor --help` 已读（见 4.3）。
- 本机中文字体（`fc-list :lang=zh` + Pillow 实测 TTC index）：见 4.2 表。Pillow 10.4.0、numpy 1.26.4 可用。

---

## 2. `check-design.py` 通关要点（源码级，避免被任务书误导）

### 2.1 检查器实际校验的全部规则（`validate_design`，14–110 行）

1. **契约段唯一**：正则 `^## 视觉交接契约\s*\n(.*?)(?=^## |\Z)` 全文必须恰好匹配 **1 个**二级标题段；段内必须恰好 **1 个** ` ```json ` 围栏；JSON 必须可解析（无注释、无尾逗号）。
2. **`surface`**：必填，枚举 `OpenCard` / `MicroApp` / `both`。
3. **`mode`**：必填，枚举 `image` / `native`。
   - `native`：`nativeReason` 必填且 ∈ `user-no-image` / `numeric-data` / `semantic-geometry` / `text-task`。
   - `image`：`nativeReason` 必须为 `null` 或缺省（写了任何字符串都报错「image mode cannot also claim a no-image exception」），且至少 1 个 `status:"ready"` 的 subject 资产、每个 state 的 `assetIds` 非空。
4. **`basis` / `visualFocus`**：非空字符串（解释任务内容为何满足该表达方式；唯一视觉重点）。
5. **`assets`**：必须是数组；每项：
   - `id` 非空且全局唯一；
   - `role` ∈ `subject` / `scene`；
   - `status` **检查器只接受字符串 `"ready"`**——`待生产/待验收/可用` 等正文状态词放进契约都会 `ok:false`（正文素材计划表不受此限）；
   - `observation` 必填非空（实际读图结论）；
   - `resourceFile` 必填，且：相对 **DESIGN.md 所在目录**（`arguments.design.resolve().parent`，不是仓库根！）解析后，必须在该目录 `resolve()` 之下、是真实文件、后缀 ∈ `.png .jpg .jpeg .webp .avif .gif .svg .json .js .mjs .ts .tsx`；URL、设计稿 prose、不存在的路径、逃逸出 DESIGN 目录的路径全部失败。
6. **`states`**：数组；每项 `surface` 必须与契约 `surface` 匹配（`both` 时允许 `OpenCard`/`MicroApp`；单端时只允许该端），`state` ∈ `initial` / `result`；`focalContent`、`small`、`larger` 均非空；`assetIds` 必须是字符串数组，且每个 id 都在本批 `ready` 资产中；`image` 模式下禁止空数组，`native` 模式允许 `[]`。
7. **状态覆盖**：`surface=both` 必须有 `(OpenCard,initial)`、`(OpenCard,result)`、`(MicroApp,result)`；`OpenCard` 单端要 OC initial+result；`MicroApp` 单端要 MA result。可额外加 `(MicroApp,initial)`（水井棋就加了，检查器接受）。
8. **运行**：`python3 <skill目录>/scripts/check-design.py <DESIGN.md绝对路径>`，成功输出 `{"ok": true, ...}` 且退出码 0；失败退出码 1。

### 2.2 常见 `ok:false` 坑（本项目视角）

- 契约 JSON 里写了注释/尾逗号，或围栏不是 ` ```json `（语言标记必须是 json）。
- 把「待生产」的背景图、图标、鱼 URL 写进契约 `assets`：`status` 枚举失败；`resourceFile` 写 `https://…` 或写 `feed-card.json` 之外的不存在路径也会失败。**本方案契约 `assets:[]` 彻底绕开**（native 合法）。
- `surface:"both"` 漏了 `OpenCard/result` 或 `MicroApp/result`；或 state 的 surface 写成 `MicroApp` 但契约是 `OpenCard`。
- `small`/`larger`/`focalContent` 写成空串或只有空格。
- 把本评审文件（`docs/team/review-parts/22-design-visual.md`）直接喂给检查器：它会以 `review-parts/` 为 project_root；本稿契约在 fenced 草稿内，**正确做法是把第 6 节草稿提取为工程根 `/home/user/Doubao/projects/huarongdao-card/DESIGN.md` 后再运行**（本方案 assets 为空，即使在子目录跑结构也能过，但正式资源路径语义以根目录为准）。
- 一个文件里出现两个 `## 视觉交接契约`（例如正文模板又写了一遍同名标题）→ 段数≠1。本评审正文讨论时用行内代码 `` `## 视觉交接契约` `` 提及，避免行首匹配。

### 2.3 检查器**不管**、但 skill 人工门禁管的事（必须在 DESIGN 正文写齐）

- `## 视觉方向` 六要素（主视觉/构图/背景利用/标题与关键字/高光动效/记忆点，CLI SKILL 135–146 行）；`Surface`、任务与核心交互、唯一视觉重点、设计取舍、OpenCard 完整 token 表、素材计划表、代表素材检查、Layout/Components/Header/Body/Footer/字段/变体/两档布局/交互表/验收/参考资产绝对路径/适配方案/背景、MicroApp 双端方案。
- Layout/Component 取值合法性（`Layout: 无` 是 layout.md 允许的合法值；组件 id 需真实存在于 `assets/component/`）。
- 正文与契约一致：不能正文写「无图」又在 image 契约里挂资产；不能正文写「高档加大留白」而 `larger` 写余高给棋盘/演算区。
- 素材真实读图、两档截图审美、`small/larger` 实际内容去向、URL 不写进 DESIGN、参考 example 绝对路径与保留/删除/重组记录。

---

## 3. 素材策略与 `visual-assets.md` 门禁结论

### 3.1 主策略：`native / semantic-geometry`（建议主控直接采用）

- **封闭条件依据**（`visual-assets.md` 第 2 节「语义色块/几何结构本身就是操作对象」）：华容道的核心信息与操作全部编码在 4×5 网格、矩形木牌、凹槽、底部出口几何里——棋子是可滑动的几何块，格位是几何容器，出口是框体缺口；牌面姓名/「魏」/「兵」是几何块上的真实 `Text`，不是插画主体。卡面与落地页的视觉焦点都是这张纯 CSS/View 棋盘，与已过审水井棋「点-线-格」棋盘同构。
- **为什么不用 AI 生图做木牌/棋子**：AI 生成中文刻字（曹操、关羽、张飞、赵云、马超、黄忠、魏、兵、华容道口）极易乱码/错字，且 343 小档缩到 13–16px 后字形糊成一团；CSS 渐变 + 真实文字在任意槽高清晰可控、可随棋盘缩放、零体积、无版权风险。
- **边界**：native 只豁免「主体图片」，**不豁免背景图**（widget.md 明确底板与 9:16 背景两层都必须有）、不豁免图标（发布图标是独立平台资产）、不豁免封面。背景/图标/封面仍按第 4 节生产。
- **备选 image 模式（仅当主控/审核不认可 semantic-geometry 时）**：先生产 1 张**代表主体图** `klotski-board-hero`（建议 1440×1440 或 1080×1350，俯视微透视的国风漆器木棋盘：深胡桃木框、宣纸暖米内底、朱红金边曹操牌+金印、黛绿关羽横牌、胡桃木四将竖牌、浅竹兵牌、底部金色出口缺口；**提示词明确「牌面不生成任何文字，仅留刻字凹槽/抽象刻痕，文字后期用 Pillow/Text 叠加」**，避免乱码），用 `/tmp/klotski-presearch/make_samples.py` 同款 Pillow 流程本地叠字校验后 `transfer-file` 转存，再在契约 `assets` 登记 `role:"subject" status:"ready" resourceFile`（映射文件或图片文件，相对根 DESIGN.md），并让每个 state 的 `assetIds` 非空。**不建议**直接用 AI 出带字成品图。

### 3.2 素材计划（正式 DESIGN 草稿中的表不含 URL；此处供主控核查）

| 素材 ID | 用途/消费页 | 来源/生产方式 | 显示尺寸/比例 | 透明/锚点 | 状态 | 资源映射位置（建议） |
| --- | --- | --- | --- | --- | --- | --- |
| `fish-front` | 落地页气泡行/欢呼；中档卡面 HUD 可选 24px 头像 | 复用已过审平台稳定地址（水井棋卡 ext `card_7724300138918906675_ext/4c77574b2ba9.png`，实测 200、无 query） | 落地页 34×44（源 384×512）；卡面 24×24 | 透明 PNG，正面，底居中 | 可用（跨卡复用风险见 3.3） | 落地页 `src/lib/assets.ts`（新建）；卡面 `opencard/card-data/local-data.ts` 或业务常量 |
| `fish-think` | 提示/思考气泡、侧面张望 | 同上 ext `27778df9959a.png`（源 304×512） | 34×44 | 透明，侧面 | 可用 | 同上 |
| `bg-wood-9x16` | `feed-card.json` 的 `CardBackgroundUrl`（整张 9:16 底图，widget 底板盖其上） | 优先 Pillow 程序化木纹 16:9 hero → `asset card-background`/转换脚本；备选 image_gen 无文字木纹 hero | 成品 1440×2560（9:16）；hero 16:9 | 满幅不透明、四角直角、无文字/UI/设备框 | 待生产（本轮仅 `/tmp` 预研） | 仅写 `feed/feed-card.json`，DESIGN.md 不写 URL |
| `app-icon-512` | 发布方形图标（不进代码） | Pillow + Noto Serif/Sans CJK SC 本地绘制（双方案，见 4.2） | 512×512（平台下限 200，≤2MB） | 方图，安全边距 ≥8% | 待生产 | `publish config --icon`（CLI 178 行） |
| `cover-1080x1920` | 个人页作品封面 | `cover anchor` 本地排版（标题真实文字）+ 木纹/棋盘主体；`image_edit` 仅做无文字底图 | 1080×1920（9:16） | 按 anchor 安全区 | 待生产（写操作本轮不执行） | `cover save` 写 coverUrl |
| `tile-*`（曹操/关羽/四将/兵/出口/印章/箭头/铭牌） | 卡面+落地页棋盘 | 纯 `View/Text` + 两停渐变/1px 边/单层阴影；禁止 AI 图 | 见 DESIGN 草稿尺寸表 | 不适用 | 规范已定（非图片资产） | `opencard/src/pages/index/index.css` 与落地页 Tailwind/局部 CSS |

### 3.3 小井鱼跨卡复用的风险与兜底

- CLI SKILL 156 行允许「代码里已有的、平台返回且不带时效参数的地址」直接复用；任务书已明确这 2 个 URL 为平台稳定地址、可直接复用，且水井棋已过审，**首选直接写映射**。
- 红队保留意见：URL 路径中的 ext 归属 `card_7724300138918906675_ext`（水井棋卡），跨卡片项目引用他卡资源存在审核/资源归属与未来清理风险。**兜底（主控决定，本轮不执行）**：把 2 张图下载到本工程 `.tmp/`，用 `interest-card-cli transfer-file .tmp/fish-front.png --json` 转存到本卡 `card_7724616846107855656_ext` 名下，再替换映射；串行、间隔 ≥1.25s、单文件 ≤10MiB（CLI 167–171 行）。
- 鱼**只进落地页页面流与（中档）卡面 HUD 行**，不进 `CustomNavSpace` 上方安全区，不占宿主头像/胶囊区域；343×300 小档整鱼与气泡隐藏（见草稿两档布局）。

---

## 4. 背景、图标、封面路线核对

### 4.1 `CardBackgroundUrl`：两条合规流程与本项目建议

**流程 A · widget.md 四步（design skill 原文，顺序不可改）**

1. **16:9 生图 2560×1440**（`ignore_watermark:true`）：prompt 不写 top/bottom 分区，画面铺满、四角直角，不要设备外框/样机/留白/黑边，`NO text, NO logos, NO watermarks, NO UI elements`；背景与主体同一美术语言。
2. **取色**：`get_image_main_color` 只能传可访问 HTTPS URL（本地图先 `transfer-file`），确认 `BaseResp.StatusCode=0`，取 `MainColor`。
3. **拼 9:16**：`python3 <design skill>/scripts/convert-card-background-to-9x16.py <hero-16x9.png> <语义名.png> '#051328'`（脚本输出 1440×2560，底部 MainColor 填充+羽化+汽水渐变+顶部 108px 黑遮罩；MainColor 过亮会被压到 L≤30%）。
4. **`transfer-file` 上传**成品 PNG，URL 与脚本输出 `baseColor.hex` 一并**只写** `feed/feed-card.json` 的 `CardBackgroundUrl` / `PrimaryColor`，写后回读、串行局部更新。

**流程 B · CLI 一体化（CLI SKILL 150 行 + `references/card-background.md`，优先）**

- 准备 16:9 横图（建议 2560×1440，PNG/JPEG ≤10MiB，画面铺满、无文字水印 UI），在工程根执行 `interest-card-cli asset card-background .tmp/klotski-wood-hero.jpg --json [--base-color '#241509']`：CLI 本地 Jimp 取色、拼接 1440×2560、校验并默认 `transfer-file` 审核转存，返回 `data.url` 与 `data.baseColor`，直接回填 feed 两字段；`--no-upload` 只生成本地预览，**不能把本地路径写进配置**；无需先 `push`。

**本项目建议（已做 `/tmp` 预研，未写工程）**

- 内容：深胡桃木纹理 + 左上暖金微光（`rgba(242,200,121,.10–.16)`），**底部约 30–45% 压暗为低纹理深檀褐**（承接 widget 底板与底部 CTA 区）；只做氛围，**不画棋盘、棋子、印章、文字、箭头**（这些是真实组件，禁止烘焙进背景，widget.md 明确「按钮、数值、状态和点击层留给真实组件」）。
- 生产方式：Pillow 程序化木纹（可控、零文字乱码、零生图配额）优先；`/tmp/klotski-presearch/bg-hero-16x9.png` 与经官方脚本转换的 `bg-card-9x16.png` 已验证链路（首版木纹横纹偏强、暖光有轻微色带，正式版需降低正弦纹对比度、加双频噪声与高斯模糊暖光，或直接用 image_gen 出无文字木纹 hero 备选 prompt：`16:9 horizontal landscape, dark walnut wood texture surface, subtle fine wood grain, warm soft golden glow from upper left, deep dark brown vignette toward bottom, refined Chinese lacquer and woodcraft mood, low detail smooth area at bottom, NO text, NO logos, NO watermarks, NO UI, full frame, no border`）。
- 色调：目标 `PrimaryColor` 为与底部 30% 同色相的深檀褐（设计目标 `#241509`，约 `hsl(27,53%,9%)`），**最终以 CLI/脚本取色输出为准**，不得手填未取色 hex；当前 feed 的 `#093534`（青玉色）与新木色冲突，必须替换。
- 注意：`CardBackgroundUrl` 是整张 Feed 卡背景，widget 底板（深檀实色/半透明）盖在其上，两层都必须有（widget.md「底板盖在 9:16 背景图上，两者都必须有」）。

### 4.2 图标 512×512：字体实测与合规双方案

**平台硬规则**（`references/basic-info.md` 16、30 行）：方形，宽高**至少 200**，png/jpg/jpeg，≤2MB；主体简洁、缩到 200×200 仍可辨、与卡面主视觉同一风格；**「不放文字」**；图标不写进代码，随 `interest-card-cli publish config --icon <url>` 保存。任务书的「魏」字印章方案与「不放文字」存在解释空间（印章单字可能被判定为文字），故给双方案：

- **方案 A（推荐，合规优先）无文字几何版**：圆角胡桃木框 + 中央朱漆金边 2×2 牌形（无「曹操」字，仅漆面高光与金边）+ 右下金色印章**几何色块**（不刻字）+ 底部金色出口箭头/缺口。200px 下靠红金对比与牌形可辨。`/tmp/klotski-presearch/icon-512_notext.png` 为同款预研（可作主控参考，非交付资产）。
- **方案 B（备选，任务书原案）含「魏」字印章版**：`/tmp/klotski-presearch/icon-512_seal.png` 已验证「曹操」「魏」字形清晰无豆腐块；若坚持，先按 `publish config` 预检/审核结论决定，被拒则回退 A，不反复硬提。
- 生产规格：512×512 PNG（留 ≥8% 安全边，圆角由平台裁切或自带圆角均可，建议自带 104px 圆角与深木底），≤2MB；Pillow 绘制后必须实际缩到 200/128 看识别度。

**本机可用中文字体路径（`fc-list` + Pillow `getname()` 实测，TTC 注意 index）**

| 字体 | 文件路径 | Pillow index / 说明 |
| --- | --- | --- |
| Noto Sans CJK SC Black | `/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc` | `index=2` → `Noto Sans CJK SC Black`（已实测） |
| Noto Sans CJK SC Bold | `/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc` | `index=2` |
| Noto Sans CJK SC Medium | `/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc` | `index=2` |
| Noto Sans CJK SC Regular | `/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc` | `index=2` |
| Noto Serif CJK SC Black（刻字/印章首选） | `/usr/share/fonts/opentype/noto/NotoSerifCJK-Black.ttc` | `index=2`（已实测） |
| Noto Serif CJK SC SemiBold | `/usr/share/fonts/opentype/noto/NotoSerifCJK-SemiBold.ttc` | `index=2` |
| Noto Serif CJK SC Bold/Medium/Regular | `/usr/share/fonts/opentype/noto/NotoSerifCJK-{Bold,Medium,Regular}.ttc` | `index=2` |
| AR PL UKai CN（楷体备选） | `/usr/share/fonts/truetype/arphic/ukai.ttc` | CN 用 `index=0`（index=2 是 TW，已实测） |
| AR PL UMing CN（宋体备选） | `/usr/share/fonts/truetype/arphic/uming.ttc` | `index=0` |
| WenQuanYi Zen Hei | `/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc` | `index=0` |
| Droid Sans Fallback | （`fc-match "Droid Sans Fallback"` 可查） | 兜底 |

> 正式图标/背景若在沙盒或其他机器绘制，需重新 `fc-list :lang=zh` 核对；不要假设字体路径跨环境一致。

### 4.3 封面 1080×1920（`cover anchor` 只读 help 已核）

- 命令族：`interest-card-cli cover inspect | anchor | outpaint-guide | inspect-candidate | save | generate | fallback-screenshot`。
- `anchor` 关键参数（以本机 `--help` 原文为准）：`--mode 9x16|3x4`、`--panel-style poster|open|card|background-only`、`--title <text>`、`--subtitle <text>`、`--button-text <text>`、`--background <path|url>`、`--subject-image <path|url>`、`--theme-color '#RRGGBB'`、`--button-color '#RRGGBB'`、`--soften-background`；产物在工程 `.tmp/interest-card-cover/`。
- 推荐管线（Tier 1 本地）：`anchor --mode 9x16 --panel-style poster --title "经典华容道" --subtitle "…" --button-text "破阵闯关" --background <木纹图> --subject-image <Pillow 棋盘图或鱼图> --theme-color '#241509' --button-color '#F2C879' --soften-background` → `outpaint-guide --core <3:4 核心海报>` 打印扩图提示 → `inspect-candidate --image <候选>` 归一化 1080×1920 并出 `_grid.png` 安全区 → 人工审图后 `save --candidate … --review "…"`（**save 会 transfer-file 并写 publish config 的 coverUrl，属写操作，本轮未执行**）。
- 标题/按钮文字由 anchor 本地排版（真实字体，避免 AI 中文乱码）；`image_edit`/MixGo 只用于无文字背景或主体。封面是**个人页作品封面**，与 feed `CardBackgroundUrl`（1440×2560）是两份资产，禁止互相顶替。
- 若作品已发布且封面锁定，按 CLI 182 行不再重做；本卡为新卡，可在发布前制作。

---

## 5. 红队对抗意见：12 号文照搬抖音环境的风险与双端替代

| # | 12 号文参数/做法 | 照搬风险 | OpenCard（Taro/Lynx 卡内）安全替代 | 落地页（WebView + Tailwind）安全替代 |
| --- | --- | --- | --- | --- |
| 1 | 禁 `filter:blur/drop-shadow`、`backdrop-filter`、多层逗号 `box-shadow`、`radial-gradient`、`repeating-linear-gradient` | 该限制源自 **Lynx 渲染**；落地页是 WebView，照搬会无谓牺牲质感；但卡内若实际跑 Lynx 则必须遵守 | 纯色/两停 `linear-gradient`、1px border、圆角、**单层**外投影或内阴影、单层 `text-shadow`；木纹靠渐变+顶部 1px 高光+底部实边 | WebView 可用多层阴影/radial-gradient/filter，但低端机克制：同屏阴影 ≤2 层、避免大面积 blur；优先 Tailwind `shadow-*` 与 `bg-gradient-to-*` |
| 2 | 伪元素做印章角标、出口箭头、木纹高光 | Lynx 对 `::before/::after` 支持不稳定，可能不渲染 | **全部用真实 `View/Text` 节点**（印章=小 View+Text，箭头=字符「↓」或 View 三角），不依赖伪元素/content | WebView 可用伪元素，但为双端一致仍建议真实节点 |
| 3 | `writing-mode` 竖排姓名 | 12 号文已正确禁用；需防止实现时图省事用 `writing-mode` | 四将姓名每字一个 `Text`，flex column 居中，随木牌本体移动 | 同左（也可用 `writing-mode`，但保持双端一致优先两 Text） |
| 4 | 12 号文 §4 全部 px 尺寸表（320/390/343） | 落地页 Tailwind 工程**禁固定 px 任意值**（`w-[248px]`、`text-[30px]` 违反 `index.tsx` 文件头约束与 microapp-webview skill）；且 `html{font-size:4vw}` 使 rem 随宽变化，px 表不能直接换算成固定类 | 卡内 343×300/370×442 是**宿主逻辑槽位**，按 `widget.md` 用 px/rem 与实测 pitch；` :root{font-size:16px!important}` 下 1rem=16px，设计 px 表作为槽内逻辑像素，实现按渲染规范转换，不假定 vh/vw | 字号/间距用 Tailwind 标准类（`text-sm/base/lg/xl`、`p-4`、`gap-2`）+ rem；棋盘 pitch 用 `min((W-2p)/4,(H-2p)/5)` 与 `createSelectorQuery` 实测后以**内联 style** 注入（允许的运行时动态值）；320/390 表仅作视觉验收基准 |
| 5 | 模板壳层 `padding:3.2vh 4.3vw`、CTA `height:10vh` | `vh/vw` 参照的是宿主视口而非 widget 槽；300 槽高内 `10vh` 可能 ≈60–67px，直接撑爆预算；`3.2vh` padding 同样失真 | **保留 `.widget-root` 类与 12px 圆角/overflow/100% 宽高/flex 列/背景边框契约**，在业务 CSS 覆盖 padding 为 `8px 12px`、底部合并行高 44px（覆盖 `.widget-footer` 的 `3.7vh` 与 CTA `10vh`）；不改 `widget-shell.css` 共享文件 | 落地页不使用 widget 壳层；`min-h-screen` 按 microapp-webview skill 改为 flex 列 + 自然滚动，`CustomNavSpace` 实测高度占位 |
| 6 | 落地页深色页底 `linear-gradient(180deg,#2A1A10…)` + 背景图 | 需与 `CustomNavSpace` 连续一体，否则顶部出现高对比切割条；现状 `navigationBarTextStyle:'black'` 在深底上不可读 | 不适用（卡内无导航栏） | 页面根容器（含 `CustomNavSpace`）统一挂深檀渐变/背景图，`CustomNavSpace` 保持透明；`navigationBarTextStyle` 改 `white`、`navigationBarBackgroundColor` 改 `#1C110B`（custom 模式兜底）；中间导航区留给官方关注组件，不放标题 |
| 7 | 卡面底部 CTA「破阵闯关」+ 宿主 Button 同名 | `widget.md`：不重复同语义落地页入口，例外须「已确认玩法需要特定卡内状态的落地页入口」；宿主 `feed-card.json` 已有 `Button:"破阵闯关"` | 按 12 号文 §4.3 主控已裁决卡内唯一 CTA（`id="btn-enter"`，全卡唯一 `navigateToMiniProgram`），DESIGN 记录豁免依据：卡面是「可看局面+合并 HUD 行」的完整操作组，CTA 与 HUD 同组、承担卡内状态承接；**Plan B**：若审核/检查认为重复，删除卡内 CTA，卡面仅局面预览+点按反馈，跳转只走宿主 Button（不得保留两个入口） | 落地页内不再放「进入落地页」类入口；win-modal 的下一关/重玩/选关是页内动作，不与宿主入口冲突 |
| 8 | 「使用 WebView 渲染」被误读为可用 `<web-view>`/iframe | CLI SKILL 124 行明确禁用 `web-view`/`iframe` 组件打开网页；本工程 `src/` 是 Taro 页面，运行在宿主 WebView 容器中，二者不是一回事 | 不适用 | 只写 Taro 组件（`View/Text/Image` 等）与 Tailwind；不引入 `<web-view>`、iframe 或外站 URL；外部数据走本工程 `server/` 或写死静态数据（CLI 126–130 行） |
| 9 | 鱼立绘放顶部/absolute 到 64–88px | 侵入宿主头像、左上头像、右上胶囊与 `CustomNavSpace` 安全区 | 343 小档隐藏鱼；中档仅 HUD 行内 24px 头像（不增行高）；禁止 absolute 顶部安全区 | 鱼在 `CustomNavSpace` 下方页面流的气泡行（宽屏棋盘下 44–52px；320 紧凑档并入关卡标题行 24px 头像），不做顶部悬浮 |
| 10 | 背景图承担棋盘/棋子美术 | 背景是整张 feed 底图，widget 底板与真实组件盖在上面；烘焙棋子会导致不可点、文字糊、与 CSS 棋盘错位 | 背景只做木纹氛围；棋盘全部真实组件 | 同左；落地页背景可用同图但棋盘仍是 DOM |
| 11 | 数字用 DIN Alternate、标题用品牌字 | system.md 禁 WebFont；OpenCard 与 WebView 均不得引入远程字体（除非走 transfer-file 白名单 woff2，不推荐） | 系统字体栈 + 数字 `font-family:"DIN Alternate","Bahnschrift",…` 回退；字重 800 用系统粗体 | 同左；国风刻字可选系统 serif 栈 `"Noto Serif SC","Songti SC","STSong",serif`（iOS 有宋体、Android 多回退 Noto Serif CJK，需真机核对），不加载 WebFont |
| 12 | 343×300 卡面棋子 39px 略低于 44 触控线；追加需求要求卡面「只能点按滑牌」 | 卡内做拖拽会与宿主滚动/手势冲突，小牌触控精度差 | 卡面**只做点按滑牌**：点选木牌→点合法落点，`transform` 平滑滑动 180–220ms，不绑定 drag/touchmove；热区按格 pitch 透明外扩到 ≥44px；不放置震动/选关/重置控件；若实测点按滑牌与 CTA 拥挤，降级为纯局面预览（保留选中反馈） | 落地页支持手指拖动（跟手 transform + 吸附）与点选落点，提示文案「拖动木牌或点选落点」；热区按 pitch 外扩，320 档 pitch 59 已满足 |
| 13 | 顶栏塞「选关 + 重置 + 震动」三类控件，320px 易挤；`btn-vibrate` 文案切换会抖动 | 固定 px 任意值禁令与窄屏换行风险；testid 缺失会导致自动化验收找不到开关 | 卡面不放这些控件 | 顶栏工具排只放「选关」+ `btn-vibrate`（`id` 与 `data-testid` 同名，文案严格 `震动：开`/`震动：关`，预留 min-width 防跳动，合计 ≤140px）；「重置进度」收进选关弹层底部并二次确认；L12 用「名局直通」金标与锁定关明确区分；全部用 Tailwind 标准类/rem，动态宽度才用 inline style |

---

## 6. 完整 DESIGN.md 草稿（可直接提取落盘为工程根 `/home/user/Doubao/projects/huarongdao-card/DESIGN.md`）

> 外层用四个反引号围栏以容纳内层 ` ```json `；提取时取 ````markdown` 与结束 ` ```` ` 之间的全文。草稿已按 check-design.py 规则组织，落盘后运行：
> `python3 /home/user/Doubao/projects/huarongdao-card/.agents/skills/douyin-interest-card-design/scripts/check-design.py /home/user/Doubao/projects/huarongdao-card/DESIGN.md`

````markdown
# 经典华容道（Klotski）· 视觉设计（DESIGN.md）

Surface: both

任务与核心交互：经典华容道 4 列 × 5 行滑块解谜：曹操 2×2 朱漆金边牌（右下金底朱字「魏」印）、关羽 2×1 黛绿横牌、张飞/赵云/马超/黄忠 1×2 胡桃木竖牌（姓名上下两个 Text）、四个 1×1 浅竹木「兵」牌；棋盘为深胡桃木框 + 宣纸暖米内底，底部中央两格开口为「华容道口」，曹操移至底部出口即胜利。OpenCard 卡面（343×300 小档 / 370×442 中档，兼容 375 屏宽约 343×436）呈现可看局面、HUD 与唯一「破阵闯关」CTA，并支持**点按滑牌**（点选木牌后点合法落点，木牌以 transform 平滑滑动；卡内不做手指拖拽、不放震动开关）；完整对局在 MicroApp 落地页（WebView + Tailwind）完成：手指拖动木牌或点选落点、选关（L01–L11 通关依次解锁，L12「横刀立马」名局直通常驻开放）、模式、提示/悔棋/重开、震动反馈开关（`btn-vibrate`）、步数与最少步、胜利结算与礼花，选关弹层内含锁定态、「名局直通」标识与「重置进度」入口。

## 视觉方向

**方向关键词**：国风漆器 · 刻字木牌 · 胡桃棋匣 · 鎏金出口 · 小井鱼陪阵

一套「深檀木褐页面 + 胡桃木棋匣 + 宣纸暖米盘面 + 朱漆/黛绿/胡桃/浅竹四色木牌 + 鎏金点睛」的国风机关棋匣视觉。不画任何三国人物人脸（零肖像版权风险），人物情绪全部交给已过审吉祥物「小井鱼」；所有牌面文字由真实 Text 刻字渲染，不用 AI 生成带字木牌。

- **主视觉**：棋盘。卡面里 4×5 胡桃木框棋盘占中部主体（343×300 档约 188×232，4:5 竖幅），宣纸暖米内底上四色木牌整齐排布，朱红曹操牌与金色「魏」印是第一眼焦点；落地页同一块棋盘放大到 320 宽档约 248×307、390 宽档约 349×433，成为首屏绝对主体。
- **构图**：卡面 = 中部棋盘 stage（flex:1 接收余高）+ 底部 44px 合并操作行（左 HUD 组：步数/最少步/重开；右唯一金色 CTA「破阵闯关」128×44）；不设 Header（宿主已展示业务标题），不叠第二层卡片。落地页 = CustomNavSpace 连续深木背景 → 顶栏工具排（返回/模式 + 右侧「选关」与震动开关 `btn-vibrate`，宿主原生返回优先，不重复自绘返回箭头）→ 关卡标题行（24px 鱼头像 + 关名 + 最少步 chip）→ HUD（步数/用时）→ 棋盘（含底部「华容道口」开口与铭牌，提示文案「拖动木牌或点选落点」）→ 鱼气泡行（34×44 立绘 + 奶油色气泡；窄矮屏隐藏）→ 提示/悔棋/重开三键 44px → 说明小字；选关弹层（L01–L11 顺序解锁、L12「名局直通」、锁定态、底部「重置进度」）与胜利 win-modal。
- **背景利用**：Feed 9:16 背景为深胡桃木纹 + 左上暖金微光、底部低纹理深檀褐；OpenCard 底板为实色深檀木（`--widget-bg:#2A1A10`，1px 鎏金细边 + 单层投影），盖在背景之上，仅在底板边缘与留白处透出木纹，不把棋盘烘进背景。落地页页面根容器与 CustomNavSpace 共用同一深檀渐变/背景图，顶部连续一体，不做高对比整宽头部。
- **标题与关键字**：卡面不重复宿主标题；落地页品牌字「经典华容道」用 26–28px 粗体鎏金（`#FFE3A6 → #F2C879` 两停渐变文字，不支持 background-clip 时回落纯 `#F2C879` + 单层 text-shadow）；胜利大字「曹操脱困！」用印章式朱底金字（或鎏金粗字 + 朱红印底），`scale(.6→1)` 弹入；棋子字用系统无衬线 800（PingFang SC / Noto Sans CJK SC / 厂商默认），字距 2–4px，`line-height:1`、居中；印章与铭牌可用系统 serif 栈（Noto Serif SC / Songti SC / STSong）增强刻字感，不加载 WebFont；步数/用时用 `DIN Alternate` 数字栈。
- **高光动效**（仅 transform/opacity，1–2 个主题瞬间）：① 曹操到达出口：红漆牌提亮一档 + 2–3px `#FFD76A` 描边呼吸 + `scale(1.03)`（200ms），出口金光增强；② 胜利礼花与印章：≤12 片金/朱/米/青玉小方块自棋盘顶部 `translateY + opacity` 飘落（1.8s 移除），「曹操脱困！」印章 `scale .6→1`（500ms 回弹），卡面只在棋盘区内播放、不弹模态、不新增跳转入口；落地页 win-modal 淡入 + 鱼换欢呼立绘。其余按压反馈用整体蒙层/`scale(.97)`，不做布局抖动动画。
- **记忆点**：把「华容道」做成一只可以捧在手里的漆器木棋匣——朱漆金边曹操牌压着金「魏」印，底部木框中央真的开出「华容道口」黑金缺口，曹操滑到缺口金光呼吸、礼花炸开；不画一张三国人脸，却靠刻字木牌与出口机关一眼认出题材。
- **设计取舍**：视觉主角是棋盘与曹操牌（不是鱼、不是背景插画）；鱼只做陪阵解说，不进安全区、不占卡面小档；棋盘保持 4:5 竖幅与真实格位关系，不为填满宽屏把格子拉成长方形；卡面定位「可看局面 + 唯一 CTA」，完整滑动对局放落地页，避免在 39px 小牌上做拖拽与触控争议；背景只做氛围，所有可交互元素留给真实组件。

## 视觉方向与参考依据

- 一句话目标：国风漆器刻字木牌棋匣，3 秒认出「华容道」，小档清晰、中档饱满、落地页可完整对局。
- 必须保留的识别特征（来自已确认方向文档 `docs/team/12-klotski-visual-direction.md`）：四色木牌体系与姓名排版（曹操横排+魏印、关羽横排、四将上下两字、兵单字）；深胡桃框 + 宣纸米内底；底部中央两格出口与「华容道口」铭牌；深檀木褐页面底 + 鎏金强调；小井鱼辅助摆位规则。
- 可适配部分：12 号文原按 Lynx 落地页设想写的质感限制（多层阴影/filter/radial-gradient 等）在 WebView 落地页可放宽但保持克制；px 尺寸表作为视觉验收基准，实现按 OpenCard 槽位与落地页 rem/实测 pitch 转换；背景由 AI 生图改为 Pillow 程序化木纹优先（同美术语言、无文字风险）。
- 同项目已过审参考：`/home/user/Doubao/projects/shuijingqi-card/DESIGN.md`（native/semantic-geometry 契约、棋盘几何构图、鱼气泡行与两档预算写法），仅借鉴结构与过检写法，不沿用青玉/朱砂对撞配色。

## 唯一可见视觉重点

卡面：中部胡桃木框宣纸底的 4×5 棋盘，朱红金边「曹操」牌 + 金「魏」印是唯一高饱和焦点，底部金 CTA 为第二焦点。落地页：同一块放大棋盘占据首屏主要高度，出口缺口的金色箭头/微光引导视线向下；鱼与气泡退居棋盘下方陪衬，不与棋盘争夺注意力。

## 设计取舍

1. 选刻字木牌而非三国人物立绘：规避肖像版权、小尺寸可辨、贴合「木机关棋匣」题材；人物情绪交给小井鱼。
2. 棋盘内底用宣纸暖米而非全盘深色/青玉：让红、绿、木、竹四色牌全部跳出，刻字高对比；外层页面用深檀褐承接，避免满屏米白刺眼。青玉 `#35E0C8` 仅作成功/归位点缀与小井鱼系列呼应，不作盘面主色。
3. 阅读顺序：卡面「棋盘局面 → 底部 HUD/CTA」；落地页「导航/标题 → HUD → 棋盘 → 鱼提示 → 操作键 → 说明」，相关信息靠近成组，不做每块一张卡的卡片套卡片。
4. 素材与背景关系：9:16 木纹背景只提供氛围与宿主融合，widget 实色底板保证卡内可读；棋盘/棋子/出口全部真实组件，不烘焙进图。
5. 留白：卡面棋盘两侧约 65px 对称留白用暗木纹理与出口指引收边，不堆装饰；中档余高给棋盘放大与目标对照/提示区，禁止大块空带。

## OpenCard 主题

### 面板材质与背景关系

- `.widget-root` 保留模板壳层：`width/height:100%`、flex column、`border-radius:12px`、`overflow:hidden`、1px `var(--widget-border)`、`background:var(--widget-bg)`、`box-shadow:var(--widget-shadow)`；根圆角固定 12px（不引用 `--radius-xl`）。
- 面板为**实色深檀木**（不使用半透明玻璃），与 9:16 深木背景同色相，1px 鎏金细边建立可辨边界；模板 `index.css` 的 `padding:3.2vh 4.3vw` 与 footer CTA `height:10vh` 为视口单位，业务样式必须覆盖为卡内预算值（见两档布局），但不删除 `.widget-root/.widget-body/.widget-footer` 壳层类与 FMP 属性。
- `:root{font-size:16px!important}` 保持不变；设计稿 px 为 343×300 逻辑槽像素，rem 换算按 1rem=16px（如 16px=1rem、13px≈0.8125rem），最终单位以 OpenCard 渲染规范与宿主槽宽为准，不假定 `vh/vw` 相对卡槽。

### 完整语义 token（写入 `opencard/src/app.css` 的 `:root`，实现侧落地，本设计稿不直接改文件）

| 分组 | Token | 最终值 | 用途 |
| --- | --- | --- | --- |
| 根面板 | `--widget-bg` | `#2A1A10` | 底板实色深檀木（可在 `.widget-root` 用两停渐变 `linear-gradient(180deg,#33200F,#241509)` 增强，不支持时回落纯色） |
| 根面板 | `--widget-border` | `rgba(242,200,121,.38)` | 1px 鎏金细边 |
| 根面板 | `--widget-shadow` | `0 14px 34px rgba(0,0,0,.46)` | 单层外投影（Lynx 兼容，禁多层逗号阴影） |
| 文字 | `--text-primary` | `#F6EBD6` | 标题、棋子亮字、主数字（宣纸白） |
| 文字 | `--text-secondary` | `rgba(246,235,214,.74)` | 正文、HUD 标签 |
| 文字 | `--text-tertiary` | `rgba(246,235,214,.58)` | 辅助说明 |
| 文字 | `--text-quaternary` | `rgba(246,235,214,.36)` | 装饰、未选中 |
| 文字 | `--text-disabled` | `rgba(246,235,214,.28)` | 禁用（悔棋不可用等，仍可辨） |
| 文字 | `--text-inverse` | `#3A2412` | 金底 CTA/印章上的深褐字 |
| 内部表面 | `--bg-primary` | `rgba(242,200,121,.16)` | 强内部表面（选中 chip、HUD 组） |
| 内部表面 | `--bg-default` | `rgba(246,235,214,.08)` | 默认容器/凹槽外分组 |
| 内部表面 | `--bg-subtle` | `rgba(246,235,214,.05)` | 弱分组、chip 底 |
| 分隔 | `--line-primary` | `rgba(242,200,121,.55)` | 强调边、选中描边 |
| 分隔 | `--line-default` | `rgba(242,200,121,.22)` | 默认分隔/牌格边 |
| 分隔 | `--line-subtle` | `rgba(246,235,214,.10)` | 弱边界 |
| 交互项 | `--item-bg` | `rgba(246,235,214,.10)` | 通用 chip/可点格默认底（棋子牌面走下方业务变量） |
| 交互项 | `--item-border` | `rgba(242,200,121,.28)` | 通用默认描边 |
| 交互项 | `--item-text` | `#F6EBD6` | 通用项文字 |
| 选中项 | `--item-selected-bg` | `rgba(242,200,121,.22)` | 选中/点按态填充 |
| 选中项 | `--item-selected-border` | `#F2C879` | 选中金描边 |
| 选中项 | `--item-selected-text` | `#FFE9B8` | 选中文字 |
| 结果区 | `--result-bg` | `rgba(18,11,7,.72)` | 胜利/提示结果层（棋盘区内） |
| 结果区 | `--result-border` | `rgba(242,200,121,.55)` | 结果层金边 |
| 主操作 | `--cta-bg` | `#F2C879` | 唯一 CTA 金底（可用两停渐变 `linear-gradient(180deg,#FFE6AE,#F0B45C)`，不支持时回落纯色） |
| 主操作 | `--cta-fg` | `#3A2412` | CTA 深褐字 |
| 状态 | `--status-warning` | `#FFD27A` | 提示/可走位置金光 |
| 状态 | `--status-success` | `#35E0C8` | 归位/成功点缀（青玉，非主色） |
| 状态 | `--status-info` | `#7FB2E5` | 信息态 |
| 状态 | `--status-error` | `#E0603F` | 非法操作/失败（同时给文案，不只靠颜色） |
| 状态底/边 | `--status-success-bg` / `-border` | `rgba(53,224,200,.18)` / `rgba(53,224,200,.60)` | 成功反馈底/边 |
| 状态底/边 | `--status-error-bg` / `-border` | `rgba(224,96,63,.18)` / `rgba(224,96,63,.60)` | 错误反馈底/边 |

业务局部变量（仅棋盘/棋子语义，不另造共享 token 体系；可写在 `.widget-root` 作用域）：

| 变量 | 值 | 用途 |
| --- | --- | --- |
| `--wood-frame` | `linear-gradient(160deg,#5C3B23 0%,#3A2415 58%,#28170C 100%)` | 棋盘木框（两停以上渐变，Lynx 不支持时回落 `#3A2415`） |
| `--wood-frame-border` | `#7A5230` | 木框 1px 边 |
| `--board-inner` | `linear-gradient(180deg,#F1E3C4 0%,#E3CF9F 100%)` | 宣纸内底 |
| `--cell-recess` / `--cell-recess-shadow` | `#D8C193` / `inset 0 2px 5px rgba(74,46,28,.38)` | 空格凹槽 |
| `--exit-dark` / `--exit-gold` | `#120B07` / `#F2C879` | 出口凹槽/金边箭头 |
| `--cao-bg` / `--cao-border` / `--cao-text` | `linear-gradient(180deg,#CC4532,#9E2418)` / `#F2C879` / `#FFE9B8` | 曹操牌 |
| `--guan-bg` / `--guan-border` / `--guan-text` | `linear-gradient(180deg,#3E7E5D,#25533D)` / `#E3C084` / `#F6E9C8` | 关羽横牌 |
| `--general-bg` / `--general-border` / `--general-text` | `linear-gradient(180deg,#9C6C3E,#71451E)` / `#E3C084` / `#FBEBC8` | 四将竖牌 |
| `--soldier-bg` / `--soldier-border` / `--soldier-text` | `linear-gradient(180deg,#E5C88F,#C79E5B)` / `#8A5A2E` / `#3A2415` | 兵牌 |
| `--tile-edge-dark` | `rgba(43,24,10,.55)` | 牌底 2–3px 实边 |
| `--gold` / `--gold-bright` / `--win-gold` | `#F2C879` / `#FFE3A6` / `#FFD76A` | 鎏金/高光/胜利描边 |
| `--bubble-bg` / `--bubble-border` / `--bubble-fg` | `linear-gradient(180deg,#F8EED8,#EED9B4)` / `rgba(160,110,50,.55)` / `#3A2412` | 鱼气泡（落地页为主） |

### 字体与字阶（OpenCard 根 16px）

- 卡面（343×300 槽，p=5、g=5、pitch≈44.4、牌≈39）：曹操 16px/800 + 印章 8px；关羽 12px/700；四将每字 13px/800（上下两个 Text）；兵 15px/800；HUD chip 11–12px；CTA 15–16px/600。所有牌内文字 `line-height:1;text-align:center`，字距 2–4px。
- 落地页（设计基准 320×568 与 390×844，见 MicroApp）：320 档 pitch 59/牌 53，曹操 30px+印 11、关羽 20、将 22/字、兵 26；390 档 pitch≈84/牌 77，曹操 46px+印 14、关羽 30、将 32/字、兵 36。
- 数字（步数/用时/最少步）用 `font-family:"DIN Alternate","Bahnschrift","Roboto Mono",monospace` 回退，字重 700；禁止 WebFont。

## 素材计划

| ID | 用途/消费页面 | 来源/生产方式 | 显示尺寸/比例 | 透明/朝向/锚点 | 状态 | 资源映射位置 |
| --- | --- | --- | --- | --- | --- | --- |
| `fish-front` | 落地页气泡行、胜利欢呼；中档卡面 HUD 可选 24px 头像 | 复用已过审小井鱼平台稳定地址（无时效参数，直接复用；若审核/加载失败再 download 到 `.tmp/` 后 transfer-file 转存本卡） | 落地页 34×44（源 384×512）；卡面 24×24 | 透明 PNG，正面，底居中 | 可用（远端 200，待实现侧接入后读图） | 落地页 `src/lib/assets.ts`；卡面 `opencard/card-data/local-data.ts` 或业务常量 |
| `fish-think` | 提示/思考气泡 | 同上侧面立绘（源 304×512） | 34×44 | 透明，侧面 | 可用（同上） | 同上 |
| `bg-wood-9x16` | Feed 卡 `CardBackgroundUrl` | Pillow 程序化深胡桃木纹 16:9 hero 优先，或无文字木纹 AI hero；经 `asset card-background` 或 widget 四步拼 1440×2560 并转存 | 1440×2560（9:16） | 满幅不透明、无文字/UI/水印 | 待生产（设计阶段仅 /tmp 预研） | 仅写 `feed/feed-card.json`；本 DESIGN 不写 URL |
| `app-icon-512` | 发布图标（不进代码） | Pillow + Noto CJK 本地绘制；推荐无文字几何版，魏字印章版备选 | 512×512，≤2MB | 方图，安全边 ≥8% | 待生产 | `publish config --icon` |
| `cover-1080x1920` | 个人页封面 | `cover anchor` 本地排版 + 木纹/棋盘主体；AI 仅出无文字底图 | 1080×1920 | 9:16，按 `_grid.png` 安全区 | 待生产 | `cover save` 写 coverUrl |
| `tile-board`（棋子/棋盘/出口/印章/箭头/铭牌） | 卡面+落地页 | 纯 `View/Text` + CSS 渐变/边框/单层阴影；不用 AI 图、不用 SVG 文件（OpenCard） | 见字阶与两档尺寸 | 不适用 | 规范已定 | `opencard/src/pages/index/index.css`、落地页 Tailwind + 局部 CSS |

## 代表素材与全套检查

- **无图资格（native / semantic-geometry）**：本卡的主体内容是可滑动的几何棋块与 4×5 格位，语义色块/几何结构本身就是操作对象；牌面文字由真实 Text 承担，属于 `visual-assets.md` 封闭条件中的 `semantic-geometry`。背景、图标、封面按上表单独生产，不用于替代棋盘主体。
- **已观察到的素材结果**：小井鱼正面 URL 本轮只读 `HEAD 200 image/png`（221,785 字节、无时效 query），与水井棋已过审素材同址；`/tmp` Pillow 预研确认 Noto Serif CJK SC Black（TTC index=2）绘制「曹操/魏/关羽/张飞/赵云/马超/黄忠/兵/华容道口」无豆腐块，木纹 9:16 转换脚本可离线产出 1440×2560 底图。以上为设计阶段预研，**不等于工程内接入验收**。
- **待办读图检查（实现侧）**：① 背景在 widget 实色底板边缘与底部 CTA 区的衔接、底部低纹理是否足够；② 图标缩到 200/128px 的识别度与「不放文字」合规；③ 鱼透明边缘在深木底与奶油气泡上无白边；④ 卡面 343×300 与中档、落地页首屏同状态并排截图核对。素材失败时保留缺失说明与回退（鱼加载失败隐藏气泡、背景失败用 `--widget-bg` 实色兜底），不伪造已接入。

## OpenCard

- **Layout: 无**（layout.md 六个整卡 Layout 均为答题/趋势/投票/翻牌/塔罗，不匹配棋盘解谜；按 layout.md「没有匹配 Layout 时用 widget 最小骨架组合所需组件」执行）。
- **Components**：`button`（唯一 CTA 与 HUD 重开/操作键，参考 `…/assets/component/button/example.tsx` + `example.css`，保留 44px 主按钮高度、按下蒙层、禁用透明度；删除固定抖音红、内联 Svg、`vh` 圆角）；`metrics`（步数/最少步 chip，参考 `…/assets/component/metrics/example.tsx` + `example.css`，保留 label+value 层级与数字字重；删除 33px 大数值、vw/vh 尺寸与固定强调色，改紧凑横排）。
- **分区**：
  - Header：**默认无**（宿主已展示「经典华容道」标题；不重复标题与类型 Tag）。
  - Body（`widget-body widget-adaptive`，保留唯一 FMP 挂点）：棋盘 stage（`flex:1 1 0;min-height:0`，居中）+ 可选点按提示行（11px，单行省略）。
  - Footer（`widget-footer`，真实动作组）：44px 合并行 = 左侧 HUD 组（步数 / 最少步 / 重开，总宽 ≤170px，chip 高 28、点按热区外扩至 ≥44px）+ 右侧唯一 CTA `id="btn-enter"` 128×44 金底深字「破阵闯关」（全卡唯一 `navigateToMiniProgram`）。卡面**不放震动开关、不放选关/重置入口**（这些只在落地页），避免小档拥挤与重复入口。
- **组件字段**：HUD chip：`label`（步数/最少步）+ `value`（数字，DIN）+ 可选单位；重开为图标+文字小按钮（无图标资源时用文字「重开」）；CTA：`label="破阵闯关"`、`action=navigateToMiniProgram`、`state=idle/pressed/disabled`（跳转中可禁用防重复）。文案预算：HUD 每 chip ≤6 字符，CTA 4 字，提示行 ≤18 个汉字。
- **变体与状态**：
  - 默认（initial）：标准开局局面（按策划默认关，棋子位置由卡数据/本地默认布局提供），CTA 可用。
  - 点按棋子：该牌 `scale(.97)` + 金描边，提示行显示「完整对局请点下方『破阵闯关』」（不做卡内拖拽）。
  - 胜利（result）：曹操位于底部出口，金描边呼吸 + `scale(1.03)`，棋盘区内 ≤12 片礼花与「曹操脱困！」印章字（1.8s 内移除礼花）；**不弹模态、不新增第二个跳转入口，CTA 保持不变**；HUD 步数定格。
  - Loading/Empty/Error：沿用 `widget-state-message`（「棋盘摆好了…」/「暂无卡片内容」/错误原因 + 真实重试），保留底板与壳层，不增加状态卡或 spinner 插图。
- **状态信息**：当前任务（点按滑牌试走 / 点 CTA 进完整对局）、主要内容（棋盘与 HUD）、即时反馈（选中、平滑滑动、胜利光效）；完整步数、计时、选关与解锁、震动开关、重置进度、提示/悔棋、结算评价均在落地页，卡面不放置这些控件。
- **空间组织**：上—中—下骨架，Body 唯一接收余高；棋盘按 4:5 比例与实测 body 尺寸居中，两侧留白用木框投影/暗木纹收边；Footer 自然高度不收缩。
- **交互**：

| 区域 | 动作 | 可见反馈 |
| --- | --- | --- |
| 棋子（卡面点按滑牌） | 先点选木牌，再点合法落点/方向 | 选中牌金描边 + `scale(1.02)`；落点高亮；木牌用 `transform: translate3d(...)` 在 180–220ms 内平滑滑到目标格（`transition: transform .2s ease-out`，仅 transform，不触发重排）；非法落点轻抖/提示行说明；**卡内不绑定拖动/滑动手势**，热区按 pitch 透明外扩至 ≥44px |
| 重开（HUD） | 点击 | 棋盘恢复默认局面（卡内预览态重置），HUD 步数归零 |
| `#btn-enter` CTA | 点击 | 宿主 `navigateToMiniProgram` 进入 `pages/index/index`；按下金底加深，跳转中禁用防重 |
| 棋盘胜利态 | 自动触发 | 出口金光、曹操呼吸缩放、礼花与印章字（仅棋盘区）；卡面不震动（震动开关仅落地页） |

- **两档布局（几何预算，运行时以宿主实测为准，禁止 `@media` 兜底与卡内纵向滚动）**：
  - **小档 343×300**：root `padding:8px 12px`（覆盖模板 `3.2vh 4.3vw`），内框 319×284；棋盘 stage 高 232，棋盘 **188×232**（`p=5,g=5,s≈44.4，牌≈39`；曹操 83×83、关羽 83×39、将 39×83、兵 39×39），水平居中；底部 44px 合并行 + `margin-top:8px`；总高 `8+232+8+44+8=300`。字号：曹操 16px+印 8、关羽 12、将 13/字、兵 15。**隐藏鱼头像与鱼气泡、隐藏说明小字与非必要装饰**；HUD 仅步数/最少步/重开（≤170px），CTA 128×44 完整可见；棋盘不得被压成宽扁条，文字不得挤出底板。点按滑牌复用棋盘本身、不新增按钮行（选中/落点高亮与滑动过渡在棋盘区内完成），因此不占用 300 高度预算；若实测点按滑牌与 CTA 争抢，卡面降级为纯局面预览（仅保留点按选中反馈），完整滑动只在落地页。
  - **中档 370×442（弹性，兼容 375 屏宽下约 343×436 槽高）**：root padding 可放宽至 `10px 14px`；`widget-body` 用 `flex:1 1 0;min-height:0` 接收余高，棋盘由真实容器测量后按 `s=min((W-2p)/4,(H-2p)/5)` 放大（343×436 参考：顶部 HUD 36 + 底部 CTA 54，棋盘约 **259×320、s≈61、p=7**；370×442 自然更大，禁止写死小尺寸）；余高去向：棋盘等比放大 + 棋盘下方一行「目标：将曹操移至华容道口」目标对照/提示区（解谜型展开，不允许大块空带）；若 HUD 行有空间可在左端放 24px 鱼头像（不额外增高），鱼气泡仍只在落地页。
  - 尺寸未取得时的安全默认：使用小档紧凑布局（343×300 预算），不依赖 `getSystemInfo` 屏幕尺寸；需要分支时用 `useCardTaro` + `createSelectorQuery` 测根/Body `boundingClientRect`，测量无效回退紧凑默认，避免测量循环。
- **验收交接（OpenCard）**：功能——CTA 真实跳转且全卡唯一、重开与点按反馈可用、Loading/Empty/Error 有文案；几何——343×300 与 370×442（含 343×436）无重叠/裁边/溢出，Body 与棋盘高度非零，footer 不覆盖棋盘；视觉——小档棋子字可辨（曹操 16px 槽内）、无宽扁图、中档无空带、木色/金字对比足够、底板与背景分层清楚。**以上尚未运行，标待验证**，由实现侧在 Web/Lynx 模拟与真机分别记录单位基准与 computed 值。
- **参考资产（绝对路径，已读全文）**：
  - `/home/user/Doubao/projects/huarongdao-card/.agents/skills/douyin-interest-card-design/assets/component/button/example.tsx`
  - `/home/user/Doubao/projects/huarongdao-card/.agents/skills/douyin-interest-card-design/assets/component/button/example.css`
  - `/home/user/Doubao/projects/huarongdao-card/.agents/skills/douyin-interest-card-design/assets/component/metrics/example.tsx`
  - `/home/user/Doubao/projects/huarongdao-card/.agents/skills/douyin-interest-card-design/assets/component/metrics/example.css`
  - `/home/user/Doubao/projects/huarongdao-card/.agents/skills/douyin-interest-card-design/assets/shared/widget-shell.css`
  - 保留：按钮高度/按下/禁用状态、metrics 层级、壳层类与 FMP；删除/重组：示例红色主题、内联 SVG、vw/vh 尺寸、三列 grid、无用 wrapper 与 props 全集；class 按华容道业务重命名，不复制示例组件树。
- **适配方案**：信息层级保留「棋盘主体 + HUD + 唯一 CTA」；删除答题/投票/列表类示例的选项、分页、投票区结构；颜色全部替换为木色 token；尺寸按 343/370 两档与实测 pitch 重组；壳层 CSS 保留、业务样式在 `opencard/src/pages/index/index.css` 追加/覆盖（实现侧任务，本设计不代改）。
- **背景（CardBackgroundUrl）**：按 widget.md 与 CLI `asset card-background` 流程生产 9:16 深胡桃木纹底图，URL 与 `PrimaryColor` 只写入 `feed/feed-card.json`（设计稿不写 URL、不写算色结果）；`PrimaryColor` 取 CLI/脚本输出的 `baseColor`（目标深檀褐 `#241509`，与底部 30% 同色相）；当前 feed 中旧青玉 `#093534` 与旧背景 URL 在实现阶段随流程替换。

## MicroApp（WebView 落地页）

- **风格**：与卡面同一套国风漆器木牌语言（深檀木褐页面、胡桃棋匣、宣纸盘面、朱/绿/木/竹四色牌、鎏金），不重置为白底后台风；页面是可滚动的页面而非卡片集合，主内容左对齐，同页主容器最多 1–2 种表面样式，不卡片套卡片。
- **页面结构（竖屏优先，320×568 紧凑 / 390×844 标准，兼容 375 宽）**：
  1. `CustomNavSpace`（透明占位，置于含页面背景的根容器内，背景连续一体；中间导航区留给官方关注组件，不放标题；宿主原生返回箭头存在时不重复自绘返回）。
  2. 顶栏工具排 32–36px：左侧返回/模式（闯关态为「‹ 返回 / 第 N 关 · 关名」，标题在 320 档缩短为「华容道」）；右侧工具组依次为「选关」胶囊按钮与震动开关胶囊 **`id="btn-vibrate"` 且 `data-testid="btn-vibrate"`**，可见文案严格为 **`震动：开` / `震动：关`**（11–12px，胶囊高 28–32px、min-width 约 72–80px，带一个震动/静音小图标，图标用 SDK 图标或位图，不用 emoji）；两控件同排、总宽 ≤140px，320px 窄屏不与标题重叠，必要时把「选关」降为纯图标+「选关」小字、震动胶囊去掉图标只留文案。「重置进度」不占顶栏，收进选关弹层底部（见第 10 项）。
  3. 关卡标题行 24–28px：24px 鱼头像（紧凑档并入此行）+ 关名 + 最少步 chip。
  4. HUD 34–44px：步数 / 用时（裸排数字，DIN 字族），闯关可加进度条。
  5. 棋盘区：4:5 棋盘居中，`s=min((W-2p)/4,(H-2p)/5)`；320 档约 248×307（p=6,g=6,s=59），390 档约 349×433（p=7,g=7,s≈84）；木框 + 宣纸内底 + 凹槽 + 底部出口开口/黑金箭头/「华容道口」铭牌（朱底金字 10–11px，置于开口下方框外居中；窄屏可缩为箭头+小字）。操作提示条常驻文案 **「拖动木牌或点选落点」**（11px、单行省略，可与鱼台词复用同一行）：落地页同时支持手指拖动（跟手 `transform`、松手吸附到合法格位，拖动中禁用页面滚动冲突）与「点选木牌→点落点」两种方式，共用同一移动/合法性/步数逻辑，落子动画 180–220ms 仅用 transform。
  6. 鱼气泡行 44–52px：34×44（宽屏 39×52）透明鱼立绘 + 奶油底鎏金描边气泡（13–14px、行高 1.4），尖角指向鱼；320 紧凑档隐藏整行，台词复用棋盘下提示条。
  7. 操作三键 44px：提示 / 悔棋 / 重开（图标 16px + 13px 文字；悔棋不可用 `opacity:.42` 但可点并给原因提示）；选关与震动开关在顶栏工具排，不与三键挤同一行。
  8. 说明小字 11–12px：玩法一句话（如「拖动木牌或点选落点，让曹操从底部华容道口脱出」）。
  9. 胜利 `win-modal`：步数 / 最少步参考 / 评价 + 下一关 / 重玩 / 选关；闯关通关显示奖章与礼花；弹窗内按钮固定 44px、内容可滚动且 `flex-shrink:0`；震动开启时胜利/落子调用平台震动（不支持时静默降级，不阻塞操作）。
  10. 选关弹层（同页覆盖层，非新页面）：标题「选择关卡」+ 进度「已解锁 X / 12」；关卡网格建议 3 列（320 档）/4 列（≥390），每卡显示关号、关名、规格（如 `3×2 · 简单`）与状态：
      - **L01–L11 顺序解锁**：前一关通关后下一关才可点；未解锁关显示锁图标 + 关号/关名置灰（`--text-disabled`），点击给「先通过上一关」轻提示，不进入；
      - **L12「横刀立马」名局直通**：常驻开放、不受 L11 通关限制，卡片用鎏金描边 + 「名局直通」金色小徽标（与普通关明确区分，不可显示为锁定态），点击直接进入；
      - 已通关关显示金色对勾/最佳步数；当前关高亮；
      - 弹层底部固定「重置进度」文字按钮（危险色 `--status-error` 或暗红），点击先弹二次确认（「将清空 L01–L11 通关记录与最佳步数，L12 仍可直通」），确认后清空本地解锁/成绩并刷新网格；取消则关闭确认。重置仅清本地进度，不影响 L12 直通。
- **控件空间预算（320px 窄屏不挤）**：顶栏工具排右侧仅「选关」+ `btn-vibrate` 两枚控件（合计 ≤140px、高 28–32px）；「重置进度」放选关弹层底部，不占顶栏；震动开关文案固定 `震动：开`/`震动：关` 不缩写（约 4 个全角字符 + 冒号，11–12px 下胶囊宽约 72–84px），状态切换只换文字与图标、不改变控件宽度（预留 `min-width` 防跳动）；HUD 行（步数/用时）与工具排分行，避免一行塞四类信息；320×568 高度紧张时优先隐藏鱼气泡行与说明小字，顶栏工具排与三键 44px 不压缩。
- **色彩（页面作用域变量，不直接套 OpenCard token）**：沿用 `--page-bg:linear-gradient(180deg,#2A1A10 0%,#1C110B 55%,#120B07 100%)`、`--text-primary:#F6EBD6`、`--text-secondary:rgba(246,235,214,.74)`、`--gold:#F2C879`、`--win-gold:#FFD76A`、`--success-jade:#35E0C8`、`--cta-bg:linear-gradient(180deg,#FFE6AE,#F0B45C)`、`--cta-fg:#3A2412`，以及棋盘/棋子业务变量（同 OpenCard 表）；落地页可使用 WebView 支持的多层阴影、radial-gradient 与 `filter`，但保持克制（同屏阴影 ≤2 层、避免大面积 blur）。
- **字体角色**：品牌/胜利标题 26–28px 粗体鎏金（渐变文字降级纯金 + 单层 text-shadow）；棋盘字按 320/390 表（曹操 30/46px）；正文 13–15px；数字 DIN Alternate；系统字体栈，不加载 WebFont。
- **首屏背景关系**：导航避让区、标题行与首屏棋盘属于同一深檀木视觉面——页面根容器（含 `CustomNavSpace`）统一挂 `--page-bg` 与 9:16 背景图（`background-size:cover`、`background-position:top center` 或由动态 inline style 注入），仅用局部表面（HUD chip、气泡、弹窗）建立层级，不做高对比整宽头部；`src/app.config.ts` 与 `src/pages/index/index.config.ts` 的 `navigationBarTextStyle` 由 `black` 改为 `white`、`navigationBarBackgroundColor` 改为 `#1C110B`（`navigationStyle:'custom'` 下主要作用于状态栏与兜底）。
- **Tailwind 适配（实现约束）**：静态样式优先 Tailwind className（布局/间距/字号/圆角/颜色/状态），**禁止固定 px 任意值**（如 `w-[248px]`、`text-[30px]`、`p-[16px]`），用标准字号/间距类与 rem；`src/base.css` 的 `html{font-size:4vw!important}` 使 1rem 随屏宽变化（375 宽=15px），字号/间距用 rem/标准类，棋盘 pitch 与动态定位用 `createSelectorQuery` 实测后经内联 style 注入（运行时动态值允许）；主列表用 `View` 自然滚动，不用 `ScrollView` 承载主列表；落地页按钮优先使用 `@open-dy/vibecoding-sdk-taro/ui/button`（实现侧先核对已安装版本与导出，禁止从 `@tarojs/components` 导入 `Button`），通过 className/主题变量覆盖为国风金底。
- **导航与安全区**：`CustomNavSpace` 高度以 `useCustomNavLayout` 实测为准（不写死 64/88）；鱼、气泡、操作键、弹窗均在安全区下方，底部手势区留 ≥8px；320×568 等矮屏允许页面自然滚动，禁止裁按钮。
- **状态与导航**：默认对局态、拖动/点选操作态、提示高亮态、悔棋/重开反馈、胜利 modal、选关弹层（同页状态切换，含锁定/直通/重置确认）；解锁进度、最佳步数与 `btn-vibrate` 震动开关偏好本地持久化（建议 storage key 如 `klotski-progress-v1`、`klotski-vibrate-v1`，实现侧定）；震动能力按平台 API 可用性静默降级；卡内 CTA 进入落地页后默认呈现对应关卡/开局，卡内不要求进度无缝延续（以实现契约为准）。
- **与兴趣卡共享的主题和组件**：共享色板、棋子命名与刻字排版、出口/胜利视觉、小井鱼形象与气泡语言；两端布局独立（卡面预览 vs 落地页完整对局），不复制同一布局。

## 适配方案（双端差异汇总）

- **OpenCard**：实色深檀底板 + 完整 token 表；343×300 收敛为棋盘+合并 HUD/CTA，隐藏鱼与说明；370×442/343×436 由棋盘接收余高并展开目标提示；单位以宿主槽实测与 OpenCard 渲染规范为准，覆盖模板 vh/vw 壳层业务值，保留壳层类与 FMP。
- **MicroApp**：WebView + Tailwind 标准类 + rem（4vw 基线）+ 实测 pitch；深色连续首屏背景与 white 导航前景；完整 HUD/鱼气泡/三键/win-modal/选关；可使用 WebView 质感能力但克制。
- **素材**：鱼两端共用同一稳定 URL（或转存本卡后的地址）；背景图仅 feed 使用，落地页可用同图做页面背景但不写进 DESIGN URL；图标/封面为平台资产，不进代码与卡内。

## 背景

- Feed `CardBackgroundUrl`：9:16（成品 1440×2560）深胡桃木纹 + 暖金微光 + 底部低纹理深檀褐，无文字/UI/水印/设备框；按 widget.md 四步或 CLI `asset card-background` 生产、转存，URL 与 `PrimaryColor` 只写 `feed/feed-card.json`（设计稿不写 URL）；`PrimaryColor` 以取色输出为准（目标 `#241509`），并替换当前旧青玉 `#093534` 与旧背景地址。
- 应用图标：512×512 PNG（≥200、≤2MB、不放文字为平台硬规则；推荐无文字几何版，魏字印章版备选），随 `publish config --icon` 保存。
- 封面：1080×1920，走 `cover anchor` 本地排版管线，`cover save` 后写 coverUrl；与 Feed 背景分别管理。

## 验收交接

- **功能/几何（待实现侧运行验证，本轮未运行）**：① 卡面 343×300 与 370×442（含 343×436）无溢出/裁切/重叠，CTA 唯一且跳转真实，重开/点按反馈可用，Loading/Empty/Error 保留底板；② 落地页 320×568、375×812（参考 390×844）棋盘 4:5 完整、出口与铭牌可见、三键与 modal 可点、安全区无遮挡、页面可自然滚动；③ 胜利判定与出口位置一致（视觉开口为底部第 4–5 行第 2–3 列；引擎胜利坐标以玩法实现为准，任务书给定判定点 (3,1)）；④ feed 两字段回读生效，背景/图标/封面分别就位。
- **视觉（需同状态并排截图人工核对）**：小档棋子字清晰、无窄扁棋盘与挤出文字；中档无大块空带；卡面与落地页木色/鎏金/鱼形象语言连续；背景不抢字、底板与背景分层可辨；鱼不进导航安全区；胜利光效仅 transform/opacity 且不引发布局跳动。
- **交互（追加需求，需真机/模拟器走查）**：① 选关弹层 L01–L11 未通关显示锁态且不可进、通关后解锁下一关；L12「横刀立马」常驻可进且带「名局直通」金标；「重置进度」有二次确认，确认后回到仅 L01 解锁 + L12 直通（重置范围以主控/策划确认为准）；② 落地页 `#btn-vibrate`（同时有 `data-testid="btn-vibrate"`）文案在 `震动：开`/`震动：关` 间切换，320px 顶栏不挤、控件宽度不随文案跳动，关闭后无震动调用，平台不支持时静默降级；③ 落地页可拖动木牌（跟手 + 松手吸附/非法回弹）与点选落点，提示条文案为「拖动木牌或点选落点」；卡面仅点按滑牌并有 180–220ms 平滑滑动过渡，无拖拽手势、无震动开关、无选关/重置入口。
- **单位基准**：Web、Lynx 模拟与真机分别记录 widget 实际内框、`vh/vw` computed 值与落地页 rem 基准；基准未知的模拟不作为原生通过证据。

## 参考资产（绝对路径）

- 视觉方向原稿：`/home/user/Doubao/projects/huarongdao-card/docs/team/12-klotski-visual-direction.md`
- Design Skill：`/home/user/Doubao/projects/huarongdao-card/.agents/skills/douyin-interest-card-design/SKILL.md` 及 `references/{system,visual-assets,widget,layout,component,design-handoff,sar-game}.md`
- 检查器与背景转换：`/home/user/Doubao/projects/huarongdao-card/.agents/skills/douyin-interest-card-design/scripts/check-design.py`、`…/scripts/convert-card-background-to-9x16.py`
- 组件示例（已读全文）：`/home/user/Doubao/projects/huarongdao-card/.agents/skills/douyin-interest-card-design/assets/component/button/example.tsx`、`example.css`；`…/component/metrics/example.tsx`、`example.css`
- 壳层：`/home/user/Doubao/projects/huarongdao-card/.agents/skills/douyin-interest-card-design/assets/shared/widget-shell.css`；工程现状 `/home/user/Doubao/projects/huarongdao-card/opencard/src/app.css`、`opencard/src/pages/index/index.css`、`opencard/src/pages/index/index.tsx`
- 过审先例：`/home/user/Doubao/projects/shuijingqi-card/DESIGN.md`、`/home/user/Doubao/projects/shuijingqi-card/feed/feed-card.json`
- 落地页现状：`/home/user/Doubao/projects/huarongdao-card/src/pages/index/index.tsx`、`src/app.config.ts`、`src/pages/index/index.config.ts`、`src/base.css`、`src/components/custom-nav-space.tsx`
- CLI 规范：`/home/user/.npm-global/lib/node_modules/@open-dy/interest-card-cli/card-skills/douyin-interest-card-cli/SKILL.md`、`references/card-background.md`、`references/basic-info.md`；`…/douyin-interest-card-generate/references/microapp/microapp-webview/SKILL.md`

## 视觉交接契约

```json
{
  "surface": "both",
  "mode": "native",
  "nativeReason": "semantic-geometry",
  "basis": "经典华容道的全部核心信息与操作都编码在 4 列 × 5 行的网格几何与可滑动矩形木牌上：格子是凹槽容器，曹操 2×2、关羽 2×1、四将 1×2、兵 1×1 是几何操作对象，底部中央两格开口与金色箭头是出口几何；牌面姓名、魏印、兵字均为几何块上的真实 Text 刻字。卡面与落地页的视觉焦点都是这张纯 View/Text + CSS 渐变绘制的原生棋盘，属于语义色块/几何结构本身即操作对象的封闭无图条件，不需要照片或插画主体；小井鱼仅为辅助解说角色，背景与图标按独立平台资产生产，不替代棋盘主体。",
  "visualFocus": "一张深胡桃木框、宣纸暖米内底的 4×5 刻字木牌棋盘：朱红金边曹操牌与金底朱字魏印为第一焦点，黛绿关羽横牌、胡桃木四将竖牌、浅竹兵牌依次排布，底部中央黑金华容道口缺口与鎏金箭头引导胜利。卡面中棋盘占据 widget-body 全部余高（343×300 约 188×232，中档按实测放大至约 259×320 以上），底部合并行放 HUD 与唯一金色 CTA；落地页延续同一棋盘并放大到约 248×307（320 宽）至 349×433（390 宽）作为首屏唯一主体，鱼气泡与操作键退居其下。",
  "assets": [],
  "states": [
    {
      "surface": "OpenCard",
      "state": "initial",
      "focalContent": "中部胡桃木框宣纸底 4×5 棋盘展示默认开局：朱红金边曹操牌（金魏印）、黛绿关羽横牌、四将竖牌与四个兵牌清晰可辨，底部中央出口缺口与金色箭头；底部 44px 合并行左侧为步数/最少步/重开 HUD，右侧 128×44 金色 CTA「破阵闯关」。卡面支持点按滑牌（点选木牌再点合法落点，transform 平滑滑动），不做拖拽手势、不放震动/选关/重置控件。",
      "assetIds": [],
      "small": "343×300：root padding 8px 12px，棋盘 188×232（p=5、g=5、牌约 39px，曹操字 16px+印 8px、将字 13px、兵 15px）水平居中，两侧暗木留白；隐藏鱼头像/气泡与说明小字，HUD 压缩为步数/最少步/重开（≤170px，chip 28px、热区外扩），CTA 128×44 完整不裁切；点按滑牌复用棋盘区、不新增按钮行与高度；总高严格 300，不出现滚动与溢出。",
      "larger": "370×442 及 343×436：widget-body 以 flex:1 1 0;min-height:0 接收余高，棋盘按实测 pitch 等比放大（343×436 参考约 259×320、s≈61），棋盘下方展开一行目标对照/提示（「将曹操移至华容道口」），HUD 与 CTA 自然贴底，余高由棋盘与目标区消费，禁止大块空带与写死小尺寸。"
    },
    {
      "surface": "OpenCard",
      "state": "result",
      "focalContent": "曹操牌移至底部出口开口（视觉占第 4–5 行第 2–3 列），红漆提亮、金色描边呼吸并 scale(1.03)，出口金光增强；棋盘区内播放 ≤12 片金/朱/米/青玉礼花与「曹操脱困！」印章字，HUD 步数定格；不弹模态、不新增跳转入口，CTA「破阵闯关」保持不变。",
      "assetIds": [],
      "small": "343×300：礼花与印章字严格限制在棋盘 stage 内（印章字 ≤20px，1.8s 内移除礼花），不挤占底部 44px 合并行；棋盘保持 188×232 等比完整，CTA 不被挤出或覆盖，结果信息不新增行高。",
      "larger": "370×442/343×436：棋盘放大后胜利光效与礼花同比舒展，目标对照区可替换为一句结果文案（如「曹操已脱困」），CTA 仍在底部合并行；不出现额外面板、空带或第二个入口。"
    },
    {
      "surface": "MicroApp",
      "state": "initial",
      "focalContent": "落地页首屏为放大的 4×5 棋盘（320 宽约 248×307、390 宽约 349×433），上方是自定义导航连续深木背景与顶栏工具排（左侧返回/模式，右侧「选关」胶囊与 id/data-testid 均为 btn-vibrate 的震动开关，文案「震动：开」/「震动：关」），其下为关卡标题行（24px 鱼头像+关名+最少步）与步数/用时 HUD；棋盘支持拖动木牌或点选落点，下方是鱼气泡行、提示/悔棋/重开三键与玩法说明；选关弹层中 L01–L11 通关依次解锁、L12「横刀立马」带「名局直通」金标常驻开放，未解锁关显示锁定态，弹层底部有「重置进度」入口（二次确认）。",
      "assetIds": [],
      "small": "320×568 紧凑档：隐藏鱼气泡整行（台词并入棋盘下提示条，提示文案保留「拖动木牌或点选落点」）与说明小字，间距收紧，棋盘按 s=min((W-2p)/4,(H-2p)/5) 取约 248×307（p=6、g=6、曹操字 30px）；顶栏右侧仅「选关」+「震动：开/关」两枚胶囊（合计 ≤140px、高 28–32px，开关预留 min-width 防文案切换跳动），「重置进度」收在选关弹层底部不占顶栏；三键 44px 完整可点，页面可自然滚动，安全区与 CustomNavSpace 不被遮挡。",
      "larger": "390×844 及以上：棋盘约 349×433（p=7、s≈84、曹操字 46px），鱼气泡行 44–52px 恢复，顶栏工具排/HUD/三键/说明按 12–16px 间距舒展，选关弹层用 4 列关卡网格并完整展示锁定/名局直通/最佳步数与重置入口；棋盘宽度受限时由高度约束，余高分配给气泡行与说明，不出现顶部/中部空带。"
    },
    {
      "surface": "MicroApp",
      "state": "result",
      "focalContent": "胜利后棋盘上覆盖深檀半透明 win-modal：眉题关卡名、鎏金「曹操脱困！」结果大字、步数与最少步参考、评价文案，主按钮「下一关」（可晋级时）或「再来一局」，次按钮「重玩」「选关」；背景棋盘保留出口金光与礼花，小井鱼切换欢呼立绘并显示气泡；若 btn-vibrate 为「震动：开」则落子/胜利给平台震动反馈，不支持时静默降级。",
      "assetIds": [],
      "small": "320×568：modal 与棋盘同宽、内部可滚动，结果大字 22–24px、步数 16px、按钮固定 44px，所有操作在安全区内完整可见，不遮挡下方三键；礼花不超出棋盘区域。",
      "larger": "390×844 及以上：modal 随放大棋盘舒展，结果大字 26–28px 鎏金、数字 DIN 20px，主次按钮成组排列，奖章/评价与按钮间距 10–12px，棋盘边线从半透明层下隐约可见。"
    }
  ]
}
```
````

---

## 7. 本轮未完成/受阻项（如实说明）

- 未写根 `DESIGN.md`（任务要求只写本评审分文档，且 12 号文要求待主控拍板后统一改写）；第 6 节草稿可直接提取落盘。**已在 `/tmp/klotski-presearch/DESIGN.draft.md` 提取并实跑 `check-design.py`，返回 `{"ok": true, "errors": [], "scope": "handoff structure only; verify prose, images and rendered output separately"}`（EXIT=0，4 个 state 齐全、契约 JSON 合法）**；落根 `DESIGN.md` 后建议再跑一次（检查器以 DESIGN.md 父目录为 project_root，`assets:[]` 不依赖资源文件，移动目录不影响校验）。
- 追加需求（L01–L12 解锁/名局直通/重置、`btn-vibrate`、拖动 vs 点按滑牌）已同步进草稿的任务段、视觉方向、OpenCard 交互表与两档预算、MicroApp 工具排/选关弹层/320px 预算、验收清单及契约 4 个 state 文案；契约 schema 未新增字段（检查器不校验控件 id），控件 id/testid 仅写在正文与 state 描述中。
- 未执行任何上传/转存/背景/封面写操作；`/tmp/klotski-presearch/` 仅为本地预研产物（`bg-hero-16x9.png`、`bg-card-9x16.png`、`icon-512_seal.png`、`icon-512_notext.png`、`board-mock.png`、`make_samples.py`），**不是正式业务素材**，不进工程。
- 未做真机/宿主截图与两档实测（设计阶段无法运行宿主），所有几何/视觉验收项均标「待验证」；落地页 Tailwind/SDK 按钮导出与 OpenCard 实际渲染单位需实现侧按工程依赖与 rendering 规范复核。
- 未核查 `/home/user/Doubao/projects/shuzi-huarongdao`（按禁令完全未访问）。
