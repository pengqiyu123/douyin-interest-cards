# 经典华容道（Klotski）· 视觉设计（DESIGN.md）

Surface: both

任务与核心交互：经典华容道 4 列 × 5 行滑块解谜：曹操 2×2 朱漆金边牌（右下金底朱字「魏」印）、关羽 2×1 黛绿横牌、张飞/赵云/马超/黄忠 1×2 胡桃木竖牌（姓名上下两个 Text）、四个 1×1 浅竹木「兵」牌；棋盘为深胡桃木框 + 宣纸暖米内底，底部中央两格开口为「华容道口」，曹操移至底部出口即胜利。OpenCard 卡面（343×300 小档 / 370×442 中档，兼容 375 屏宽约 343×436）呈现可看局面、HUD 与唯一「进入完整关卡」CTA，并支持**点按滑牌**（点选木牌（若可达落点唯一则直接滑走）后点合法落点，外层命中盒 0ms 瞬时落位、内层视觉光效过渡；卡内不做手指拖拽、不放震动开关）；完整对局在 MicroApp 落地页（WebView + Tailwind）完成：手指拖动木牌或点选落点、选关（L01–L11 通关依次解锁，L12「横刀立马」名局直通常驻开放）、模式、提示/悔棋/重开、震动反馈开关（`pc-btn-vibrate`）、步数与最少步、胜利结算与礼花，选关弹层内含锁定态、「名局直通」标识与「重置进度」入口。

## 视觉方向

**方向关键词**：国风漆器 · 刻字木牌 · 胡桃棋匣 · 鎏金出口 · 小井鱼陪阵

一套「深檀木褐页面 + 胡桃木棋匣 + 宣纸暖米盘面 + 朱漆/黛绿/胡桃/浅竹四色木牌 + 鎏金点睛」的国风机关棋匣视觉。不画任何三国人物人脸（零肖像版权风险），人物情绪全部交给已过审吉祥物「小井鱼」；所有牌面文字由真实 Text 刻字渲染，不用 AI 生成带字木牌。

- **主视觉**：棋盘。卡面里 4×5 胡桃木框棋盘占中部主体（343×300 档约 188×232，4:5 竖幅），宣纸暖米内底上四色木牌整齐排布，朱红曹操牌与金色「魏」印是第一眼焦点；落地页同一块棋盘放大到 320 宽档约 248×307、390 宽档约 349×433，成为首屏绝对主体。
- **构图**：卡面 = 中部棋盘 stage（flex:1 接收余高）+ 底部 44px 合并操作行（左 HUD 组：步数/最少步/重开；右唯一金色 CTA「进入完整关卡」128×44）；不设 Header（宿主已展示业务标题），不叠第二层卡片。落地页 = CustomNavSpace 连续深木背景 → 顶栏工具排（返回/模式 + 右侧「选关」与震动开关 `pc-btn-vibrate`，宿主原生返回优先，不重复自绘返回箭头）→ 关卡标题行（24px 鱼头像 + 关名 + 最少步 chip）→ HUD（步数/用时）→ 棋盘（含底部「华容道口」开口与铭牌，提示文案「拖动木牌或点选落点」）→ 鱼气泡行（34×44 立绘 + 奶油色气泡；窄矮屏隐藏）→ 提示/悔棋/重开三键 44px → 说明小字；选关弹层（L01–L11 顺序解锁、L12「名局直通」、锁定态、底部「重置进度」）与胜利 win-modal。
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

- 卡面（343×300 槽，p=5、g=5、pitch≈44.4、牌≈39）：曹操 16px/800 + 印章 8px；关羽 12px/700；四将每字 13px/800（上下两个 Text）；兵 15px/800；HUD chip 11–12px；CTA 14px/600（6 字文案「进入完整关卡」在 128px 内单行完整显示）。所有牌内文字 `line-height:1;text-align:center`，字距 2–4px。
- 落地页（设计基准 320×568 与 390×844，见 MicroApp）：320 档 pitch 59/牌 53，曹操 30px+印 11、关羽 20、将 22/字、兵 26；390 档 pitch≈84/牌 77，曹操 46px+印 14、关羽 30、将 32/字、兵 36。
- 数字（步数/用时/最少步）用 `font-family:"DIN Alternate","Bahnschrift","Roboto Mono",monospace` 回退，字重 700；禁止 WebFont。

## 素材计划

| ID | 用途/消费页面 | 来源/生产方式 | 显示尺寸/比例 | 透明/朝向/锚点 | 状态 | 资源映射位置 |
| --- | --- | --- | --- | --- | --- | --- |
| `fish-front` | 落地页气泡行、胜利欢呼；中档卡面 HUD 可选 24px 头像 | 已下载并 `transfer-file` 转存到本卡名下（本卡 ext 目录、无时效 query、稳定 HTTPS，避免跨卡引用他卡资源；URL 仅写进 `src/lib/assets.ts` 代码常量，DESIGN 不写 URL） | 落地页 34×44（源 384×512）；卡面 24×24 | 透明 PNG，正面，底居中 | 可用（远端 200，待实现侧接入后读图） | 落地页 `src/lib/assets.ts`；卡面 `opencard/card-data/local-data.ts` 或业务常量 |
| `fish-think` | 提示/思考气泡 | 同上侧面立绘（源 304×512） | 34×44 | 透明，侧面 | 可用（同上） | 同上 |
| `bg-wood-9x16` | Feed 卡 `CardBackgroundUrl` | 已用 Pillow 程序化 2560×1440 胡桃木纹 hero 经 `asset card-background` 拼成 1440×2560 并转存审核，URL 与 `PrimaryColor:"#2b1b12"` 已写入 feed 并 push | 1440×2560（9:16） | 满幅不透明、无文字/UI/水印 | 已生产并入 feed（本卡 ext 稳定地址） | 仅写 `feed/feed-card.json`；本 DESIGN 不写 URL |
| `app-icon-512` | 发布图标（不进代码） | 已用 Pillow 绘制无文字几何版（深胡桃木框+朱漆金边曹操牌+绿横牌+四将竖牌+四兵+金出箭头），已转存并 `publish config --icon` 保存且 `iconApproved:true` | 512×512，≤2MB | 方图，安全边 ≥8% | 已生产并过审（iconApproved:true） | 已通过 `publish config --icon` 保存 |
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
  - Footer（`widget-footer`，真实动作组）：44px 合并行 = 左侧 HUD 组（步数 / 最少步 / 重开，总宽 ≤170px，chip 高 28、点按热区外扩至 ≥44px）+ 右侧唯一 CTA `id="btn-enter"` 128×44 金底深字「进入完整关卡」（全卡唯一 `navigateToMiniProgram`）。卡面**不放震动开关、不放选关/重置入口**（这些只在落地页），避免小档拥挤与重复入口。
- **组件字段**：HUD chip：`label`（步数/最少步）+ `value`（数字，DIN）+ 可选单位；重开为图标+文字小按钮（无图标资源时用文字「重开」）；CTA：`label="进入完整关卡"`、`action=navigateToMiniProgram`、`state=idle/pressed/disabled`（跳转中可禁用防重复）。文案预算：HUD 每 chip ≤6 字符，CTA 4 字，提示行 ≤18 个汉字。
- **变体与状态**：
  - 默认（initial）：标准开局局面（按策划默认关，棋子位置由卡数据/本地默认布局提供），CTA 可用。
  - 点按棋子：该牌 `scale(.97)` + 金描边，提示行显示「点下方『进入完整关卡』挑战 12 关」（不做卡内拖拽）。
  - 胜利（result）：曹操位于底部出口，金描边呼吸 + `scale(1.03)`，棋盘区内 ≤12 片礼花与「曹操脱困！」印章字（1.8s 内移除礼花）；**不弹模态、不新增第二个跳转入口，CTA 保持不变**；HUD 步数定格。
  - Loading/Empty/Error：沿用 `widget-state-message`（「棋盘摆好了…」/「暂无卡片内容」/错误原因 + 真实重试），保留底板与壳层，不增加状态卡或 spinner 插图。
- **状态信息**：当前任务（点按滑牌试走 / 点 CTA 进完整对局）、主要内容（棋盘与 HUD）、即时反馈（选中、平滑滑动、胜利光效）；完整步数、计时、选关与解锁、震动开关、重置进度、提示/悔棋、结算评价均在落地页，卡面不放置这些控件。
- **空间组织**：上—中—下骨架，Body 唯一接收余高；棋盘按 4:5 比例与实测 body 尺寸居中，两侧留白用木框投影/暗木纹收边；Footer 自然高度不收缩。
- **交互**：

| 区域 | 动作 | 可见反馈 |
| --- | --- | --- |
| 棋子（卡面点按滑牌） | 先点选木牌，再点合法落点/方向 | 选中牌金描边 + `scale(1.02)`；落点高亮；外层命中盒（挂 id/data-testid/onClick 的定位 View）`transition:none` 瞬时更新 left/top 落位，保证连续点击命中；内层非命中视觉木牌只做金边/光晕/透明度反馈，跟手拖动位移放在内层 transform 上，松手提交后由外层瞬时落位；非法落点轻抖/提示行说明；**卡内不绑定拖动/滑动手势**，热区按 pitch 透明外扩至 ≥44px |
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
- **背景（CardBackgroundUrl）**：按 widget.md 与 CLI `asset card-background` 流程生产 9:16 深胡桃木纹底图，URL 与 `PrimaryColor` 只写入 `feed/feed-card.json`（设计稿不写 URL、不写算色结果）；`PrimaryColor` 取 CLI/脚本输出的 `baseColor`（目标深檀褐 `#241509`，与底部 30% 同色相）；当前 feed 已替换为胡桃木纹 `CardBackgroundUrl` 与 `PrimaryColor:"#2b1b12"`（已 push 生效）。

## MicroApp（WebView 落地页）

- **风格**：与卡面同一套国风漆器木牌语言（深檀木褐页面、胡桃棋匣、宣纸盘面、朱/绿/木/竹四色牌、鎏金），不重置为白底后台风；页面是可滚动的页面而非卡片集合，主内容左对齐，同页主容器最多 1–2 种表面样式，不卡片套卡片。
- **页面结构（竖屏优先，320×568 紧凑 / 390×844 标准，兼容 375 宽）**：
  1. `CustomNavSpace`（透明占位，置于含页面背景的根容器内，背景连续一体；中间导航区留给官方关注组件，不放标题；宿主原生返回箭头存在时不重复自绘返回）。
  2. 顶栏工具排 32–36px：左侧返回/模式（闯关态为「‹ 返回 / 第 N 关 · 关名」，标题在 320 档缩短为「华容道」）；右侧工具组依次为「选关」胶囊按钮与震动开关胶囊 **`id="pc-btn-vibrate"` 且 `data-testid="pc-btn-vibrate"`**，可见文案严格为 **`震动：开` / `震动：关`**（11–12px，胶囊高 28–32px、min-width 约 72–80px，带一个震动/静音小图标，图标用 SDK 图标或位图，不用 emoji）；两控件同排、总宽 ≤140px，320px 窄屏不与标题重叠，必要时把「选关」降为纯图标+「选关」小字、震动胶囊去掉图标只留文案。「重置进度」不占顶栏，收进选关弹层底部（见第 10 项）。
  3. 关卡标题行 24–28px：24px 鱼头像（紧凑档并入此行）+ 关名 + 最少步 chip。
  4. HUD 34–44px：步数 / 用时（裸排数字，DIN 字族），闯关可加进度条。
  5. 棋盘区：4:5 棋盘居中，`s=min((W-2p)/4,(H-2p)/5)`；320 档约 248×307（p=6,g=6,s=59），390 档约 349×433（p=7,g=7,s≈84）；木框 + 宣纸内底 + 凹槽 + 底部出口开口/黑金箭头/「华容道口」铭牌（朱底金字 10–11px，置于开口下方框外居中；窄屏可缩为箭头+小字）。操作提示条常驻文案 **「拖动木牌或点选落点」**（11px、单行省略，可与鱼台词复用同一行）：落地页同时支持手指拖动（跟手 `transform`、松手吸附到合法格位，拖动中禁用页面滚动冲突）与「唯一直滑单击或点选木牌→点落点」两种方式，共用同一移动/合法性/步数逻辑，落子动画 180–220ms 仅用 transform。
  6. 鱼气泡行 44–52px：34×44（宽屏 39×52）透明鱼立绘 + 奶油底鎏金描边气泡（13–14px、行高 1.4），尖角指向鱼；320 紧凑档隐藏整行，台词复用棋盘下提示条。
  7. 操作三键 44px：提示 / 悔棋 / 重开（图标 16px + 13px 文字；悔棋不可用 `opacity:.42` 但可点并给原因提示）；选关与震动开关在顶栏工具排，不与三键挤同一行。
  8. 说明小字 11–12px：玩法一句话（如「拖动木牌或点选落点，让曹操从底部华容道口脱出」）。
  9. 胜利 `win-modal`：步数 / 最少步参考 / 评价 + 下一关 / 重玩 / 选关；闯关通关显示奖章与礼花；弹窗内按钮固定 44px、内容可滚动且 `flex-shrink:0`；震动开启时胜利/落子调用平台震动（不支持时静默降级，不阻塞操作）。
  10. 选关弹层（同页覆盖层，非新页面）：标题「选择关卡」+ 进度「已解锁 X / 12」；关卡网格建议 3 列（320 档）/4 列（≥390），每卡显示关号、关名、规格（如 `3×2 · 简单`）与状态：
      - **L01–L11 顺序解锁**：前一关通关后下一关才可点；未解锁关显示锁图标 + 关号/关名置灰（`--text-disabled`），点击给「先通过上一关」轻提示，不进入；
      - **L12「横刀立马」名局直通**：常驻开放、不受 L11 通关限制，卡片用鎏金描边 + 「名局直通」金色小徽标（与普通关明确区分，不可显示为锁定态），点击直接进入；
      - 已通关关显示金色对勾/最佳步数；当前关高亮；
      - 弹层底部固定「重置进度」文字按钮（危险色 `--status-error` 或暗红），点击先弹二次确认（「将清空 L01–L11 通关记录与最佳步数，L12 仍可直通」），确认后清空本地解锁/成绩并刷新网格；取消则关闭确认。重置仅清本地进度，不影响 L12 直通。
- **控件空间预算（320px 窄屏不挤）**：顶栏工具排右侧仅「选关」+ `pc-btn-vibrate` 两枚控件（合计 ≤140px、高 28–32px）；「重置进度」放选关弹层底部，不占顶栏；震动开关文案固定 `震动：开`/`震动：关` 不缩写（约 4 个全角字符 + 冒号，11–12px 下胶囊宽约 72–84px），状态切换只换文字与图标、不改变控件宽度（预留 `min-width` 防跳动）；HUD 行（步数/用时）与工具排分行，避免一行塞四类信息；320×568 高度紧张时优先隐藏鱼气泡行与说明小字，顶栏工具排与三键 44px 不压缩。
- **色彩（页面作用域变量，不直接套 OpenCard token）**：沿用 `--page-bg:linear-gradient(180deg,#2A1A10 0%,#1C110B 55%,#120B07 100%)`、`--text-primary:#F6EBD6`、`--text-secondary:rgba(246,235,214,.74)`、`--gold:#F2C879`、`--win-gold:#FFD76A`、`--success-jade:#35E0C8`、`--cta-bg:linear-gradient(180deg,#FFE6AE,#F0B45C)`、`--cta-fg:#3A2412`，以及棋盘/棋子业务变量（同 OpenCard 表）；落地页可使用 WebView 支持的多层阴影、radial-gradient 与 `filter`，但保持克制（同屏阴影 ≤2 层、避免大面积 blur）。
- **字体角色**：品牌/胜利标题 26–28px 粗体鎏金（渐变文字降级纯金 + 单层 text-shadow）；棋盘字按 320/390 表（曹操 30/46px）；正文 13–15px；数字 DIN Alternate；系统字体栈，不加载 WebFont。
- **首屏背景关系**：导航避让区、标题行与首屏棋盘属于同一深檀木视觉面——页面根容器（含 `CustomNavSpace`）统一挂 `--page-bg` 与 9:16 背景图（`background-size:cover`、`background-position:top center` 或由动态 inline style 注入），仅用局部表面（HUD chip、气泡、弹窗）建立层级，不做高对比整宽头部；`src/app.config.ts` 与 `src/pages/index/index.config.ts` 的 `navigationBarTextStyle` 由 `black` 改为 `white`、`navigationBarBackgroundColor` 改为 `#1C110B`（`navigationStyle:'custom'` 下主要作用于状态栏与兜底）。
- **Tailwind 适配（实现约束）**：静态样式优先 Tailwind className（布局/间距/字号/圆角/颜色/状态），**禁止固定 px 任意值**（如 `w-[248px]`、`text-[30px]`、`p-[16px]`），用标准字号/间距类与 rem；`src/base.css` 的 `html{font-size:4vw!important}` 使 1rem 随屏宽变化（375 宽=15px），字号/间距用 rem/标准类，棋盘 pitch 与动态定位用 `createSelectorQuery` 实测后经内联 style 注入（运行时动态值允许）；主列表用 `View` 自然滚动，不用 `ScrollView` 承载主列表；落地页按钮优先使用 `@open-dy/vibecoding-sdk-taro/ui/button`（实现侧先核对已安装版本与导出，禁止从 `@tarojs/components` 导入 `Button`），通过 className/主题变量覆盖为国风金底。
- **导航与安全区**：`CustomNavSpace` 高度以 `useCustomNavLayout` 实测为准（不写死 64/88）；鱼、气泡、操作键、弹窗均在安全区下方，底部手势区留 ≥8px；320×568 等矮屏允许页面自然滚动，禁止裁按钮。
- **状态与导航**：默认对局态、拖动/点选操作态、提示高亮态、悔棋/重开反馈、胜利 modal、选关弹层（同页状态切换，含锁定/直通/重置确认）；解锁进度、最佳步数与 `pc-btn-vibrate` 震动开关偏好本地持久化（固定 storage key 为 `klotski_save_v1`（schema 含 `v/unlocked/starsByLevel/bestSteps/totalWins/achievements/vibrateOn`））；震动能力按平台 API 可用性静默降级；卡内 CTA 进入落地页后默认呈现对应关卡/开局，卡内不要求进度无缝延续（以实现契约为准）。
- **与兴趣卡共享的主题和组件**：共享色板、棋子命名与刻字排版、出口/胜利视觉、小井鱼形象与气泡语言；两端布局独立（卡面预览 vs 落地页完整对局），不复制同一布局。

## 适配方案（双端差异汇总）

- **OpenCard**：实色深檀底板 + 完整 token 表；343×300 收敛为棋盘+合并 HUD/CTA，隐藏鱼与说明；370×442/343×436 由棋盘接收余高并展开目标提示；单位以宿主槽实测与 OpenCard 渲染规范为准，覆盖模板 vh/vw 壳层业务值，保留壳层类与 FMP。
- **MicroApp**：WebView + Tailwind 标准类 + rem（4vw 基线）+ 实测 pitch；深色连续首屏背景与 white 导航前景；完整 HUD/鱼气泡/三键/win-modal/选关；可使用 WebView 质感能力但克制。
- **素材**：鱼两端共用同一稳定 URL（或转存本卡后的地址）；背景图仅 feed 使用，落地页可用同图做页面背景但不写进 DESIGN URL；图标/封面为平台资产，不进代码与卡内。

## 背景

- Feed `CardBackgroundUrl`：9:16（成品 1440×2560）深胡桃木纹 + 暖金微光 + 底部低纹理深檀褐，无文字/UI/水印/设备框；按 widget.md 四步或 CLI `asset card-background` 生产、转存，URL 与 `PrimaryColor` 只写 `feed/feed-card.json`（设计稿不写 URL）；`PrimaryColor` 以取色输出为准（目标 `#241509`，与底部 30% 同色相）；当前 feed 已生效 `PrimaryColor:"#2b1b12"` 与本卡胡桃木纹背景。
- 应用图标：512×512 PNG（≥200、≤2MB、不放文字为平台硬规则；推荐无文字几何版，魏字印章版备选），随 `publish config --icon` 保存。
- 封面：1080×1920，走 `cover anchor` 本地排版管线，`cover save` 后写 coverUrl；与 Feed 背景分别管理。

## 验收交接

- **功能/几何（待实现侧运行验证，本轮未运行）**：① 卡面 343×300 与 370×442（含 343×436）无溢出/裁切/重叠，CTA 唯一且跳转真实，重开/点按反馈可用，Loading/Empty/Error 保留底板；② 落地页 320×568、375×812（参考 390×844）棋盘 4:5 完整、出口与铭牌可见、三键与 modal 可点、安全区无遮挡、页面可自然滚动；③ 胜利判定与出口位置一致（视觉开口为底部第 4–5 行第 2–3 列；引擎胜利坐标以玩法实现为准，任务书给定判定点 (3,1)）；④ feed 两字段回读生效，背景/图标/封面分别就位。
- **视觉（需同状态并排截图人工核对）**：小档棋子字清晰、无窄扁棋盘与挤出文字；中档无大块空带；卡面与落地页木色/鎏金/鱼形象语言连续；背景不抢字、底板与背景分层可辨；鱼不进导航安全区；胜利光效只放在非命中内层节点的 opacity/box-shadow，外层命中盒不做过渡、不做无限 scale 呼吸，连续点击几何不抖动。
- **交互（追加需求，需真机/模拟器走查）**：① 选关弹层 L01–L11 未通关显示锁态且不可进、通关后解锁下一关；L12「横刀立马」常驻可进且带「名局直通」金标；「重置进度」有二次确认，确认后回到仅 L01 解锁 + L12 直通（重置范围以主控/策划确认为准）；② 落地页 `#pc-btn-vibrate`（同时有 `data-testid="pc-btn-vibrate"`）文案在 `震动：开`/`震动：关` 间切换，320px 顶栏不挤、控件宽度不随文案跳动，关闭后无震动调用，平台不支持时静默降级；③ 落地页可拖动木牌（跟手 + 松手吸附/非法回弹）与点选落点，提示条文案为「拖动木牌或点选落点」；卡面仅点按滑牌（外层命中盒 0ms 瞬时落位、内层非命中视觉层光效过渡，连续点击不错位），无拖拽手势、无震动开关、无选关/重置入口。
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

## 实现契约补充（主控定稿硬约束）

以下条款优先于本文件其他段落中的概括描述，业务实现与自动化验收以本节为准：

1. **统一测试锚点（每个锚点同时写 `id` 与 `data-testid` 同值，用 helper `dt(t)` 返回 `{ id: t, 'data-testid': t }` 展开传入 JSX 以兼容 SDK Button 的 TS 类型；沙箱 `id:` 选择器只匹配 `[data-testid]`）**：
   - 卡面（`--in card`）：`card-board`、棋子 `card-piece-cao/guan/v1/v2/v3/v4/s1/s2/s3/s4`、落点 `card-land-{r}-{c}`（`{r}=0..3,{c}=0..3`，仅选中态且多落点时渲染）、重开 `card-btn-restart-demo`、提示状态行 `card-status-tip`、胜利提示 `card-win-tip`、**全卡唯一跳转** `btn-enter`（文案「进入完整关卡」，调 `navigateToMiniProgram(taro,{ path:"pages/index/index?from=card&level=12" })`，省略 appId，不用 `appId:""`）。卡面棋子固定用 `cao/guan/v1..v4/s1..s4` 字符串 id（张飞 v1、赵云 v2、马超 v3、黄忠 v4；关羽 guan；曹操 cao；兵 s1..s4）。
   - 落地页（`--in landing`）：棋盘 `pc-board`、棋子 `pc-piece-{id}`（id 同卡面 10 枚集合）、落点 `pc-land-{r}-{c}`、按钮 `pc-btn-hint`、`pc-btn-undo`、`pc-btn-restart`、`pc-btn-levels`（打开选关弹层）、`pc-btn-vibrate`（文案严格 `震动：开` 或 `震动：关`，全角冒号）、选关弹层 `pc-levels-modal` 与关闭 `pc-btn-close-levels`、关卡项 `pc-level-1`..`pc-level-12`（锁定项 `data-locked="true"`，未锁 `data-locked="false"`；L12 渲染「名局直通」金标文字）、重置进度 `pc-btn-reset-progress`（在选关弹层内）→ 二次确认层 `pc-reset-modal` 内 `pc-btn-confirm-reset` 与 `pc-btn-cancel-reset`；胜利层 `pc-win-overlay`（含可见文本「曹操脱困」「★★★」或对应星级「★★☆」「★☆☆」及步数/最少步文本）与按钮 `pc-btn-next`（`level<12` 时渲染，进下一关）、`pc-btn-again`（重玩本关）、`pc-btn-close-win`（关闭结算层）、`pc-btn-win-levels`（从结算层打开选关弹层）；提示高亮横幅 `pc-hint-banner`（含文本 `剩 {dist} 步`，并自动选中提示棋子、只渲染 `pc-land-{tr}-{tc}` 一个最优落点圆点，玩家点该圆点完成移动；乱走后提示始终有效）；选关弹层底部内嵌八项奖章墙 `pc-achievements-panel`，每枚奖章 `pc-ach-first-win`、`pc-ach-no-undo`、`pc-ach-star3`、`pc-ach-star3-5`、`pc-ach-win-5`、`pc-ach-win-hengdao`、`pc-ach-win-all`、`pc-ach-all-star`（另在工具排右侧「选关」旁加一枚紧凑奖章小按钮 `pc-btn-achievements` 直接打开选关弹层并定位到奖章区，或复用选关弹层入口——以 `pc-achievements-panel` 在选关弹层内可直接查看为准，顶栏不加第三个按钮以守 ≤140px 预算）。HUD 文本：关卡标签独立 Text 节点渲染精确子串 `第 {n} 关`（id/data-testid `pc-hud-level`），步数独立 Text 节点渲染精确子串 `步数 {moves}`（id/data-testid `pc-hud-moves`），最少步渲染 `最少 {minSteps} 步`。
2. **八项奖章（严格沿用用户预览 HTML 定义与 id）**：`first-win` 初出茅庐（首次通关任意关，印）、`no-undo` 一往无前（本局零悔棋通关任意关，锋）、`star3` 妙手三星（任意关三星，★）、`star3-5` 五阵全优（累计 5 关三星，伍）、`win-5` 连破五关（累计曹操脱困达 5 次，捷）、`win-hengdao` 名局破阵（通关 L12 横刀立马，刀）、`win-all` 十二阵全通（12 关均至少通关一次即 `starsByLevel` 1..12 均 ≥1，冠）、`all-star` 金印宗师（12 关全部三星，尊）。存储在 `klotski_save_v1.achievements`（字符串 id 数组）。
3. **解锁与页面参数定稿**：存档键固定 `klotski_save_v1`。开放集合 `{1, 12} ∪ {n+1 | 第 n 关已通关}`（实现为 `unlocked` 初始 1，通关第 `n<=11` 关后 `unlocked=max(unlocked,min(11,n+1))`；L12 恒开，弹层标「名局直通」金标；L12 胜利不改 `unlocked` 但正常记 `starsByLevel[12]`/`bestSteps[12]`/成就）。`useLoad(options)` 解析 query：合法 `level` 满足 `1<=n<=12` 且 `(n===12 || n<=unlocked)` 时本次直达第 n 关（`from=card` 仅来源标记，直达动作本身不修改 `unlocked`；在该关正常通关仍正常解锁/记星）；否则默认直接开局**当前最高已解锁关**（`unlocked` 本身，如初始 L01；首屏直接展示棋盘可玩，不强制先弹选关遮罩）。URL `level` 正则校验 `/^(?:[1-9]|1[0-2])$/`。
4. **点击与滑牌统一状态机（卡面与落地页同一纯函数）**：`reachableSquares(board, pieceId)` 用四邻平移+碰撞做当前棋子单枚连通遍历（O(20)），去掉起点后的格子即 bend 可达落点（连滑/拐弯落点均算 1 步）。`tapPiece`：若该棋可达落点集合大小 **恰好 1 个**，直接滑到该唯一落点（计 1 步、不产生落点圆点，触发一次短震若开关开）；若 **>1 个**，仅选中该棋并渲染全部可达格 `pc-land-{r}-{c}` / `card-land-{r}-{c}` 圆点（再点已选棋取消选中、点别的棋切换选中）。`tapLanding(r,c)`：若 `(r,c)` 在选中棋的可达集合内，按 bend 一次滑到 `(r,c)` 计 **1 步**（检查落点可直达性由连通集合保证，不拆格计步）。移动命中盒外层 `transition:none`（0ms），不写 infinite scale 动画，保证沙箱连续点击与 `stable` 断言准确。
5. **落地页手指拖动增强（双模式共用 `attemptMove`）**：仅落地页 `src/` 棋子 `View` 挂 `onTouchStart/onTouchMove/onTouchEnd/onTouchCancel`（用模板 `src/lib/pointer.ts` 的 `getPointerPoint` 读触点；不使用 `catchTouchMove` 以免 TS 属性名在 node_modules 安装后报错，改用 CSS `touch-action:none` 内联或类作用在棋盘容器防整页滚动抢占——内联样式允许放 CSS 兼容补丁）；位移阈值 >10px 判定为拖动，在 `onTouchMove` 中只改**内层非命中视觉牌**的 `transform: translate3d(...)` 跟手（限幅到棋盘内），`onTouchEnd` 根据 `dx,dy` 选择沿位移主轴方向最匹配且距离合理的 `reachableSquares` 落点（要求主轴位移投影达到至少 0.35 格），命中则调用 `attemptMove` 提交 1 次 bend 移动并同步触发一次 `vibrateShort`，未命中只回弹内层 transform；拖动提交/取消后设置 `suppressClickRef=true` 并在约 350ms 后清除，`onClick` 入口检测该标记则吞掉一次防重复触发（纯鼠标/CDP click 无 touch 事件不受影响）。若沙箱 `verify` 静态检查对 `src/` 触摸属性报错，立即移除 touch props 降级纯点选并在评审记录中如实说明。
6. **按钮与弹层实现**：普通按钮统一用 `import { Button } from '@open-dy/vibecoding-sdk-taro/ui/button'`，通过 `className` + `style` 写国风木色样式（`style` 只做动态/主题 token 补丁，静态宽高优先 Tailwind 标准类或 rem 任意值，禁 `w-[340px]` 等固定 px）；`disabled` 在 View 分支不自动拦截，业务回调内部必须自行判断禁用（如悔棋栈为空时点击给提示并不改状态）。弹层（胜利、选关、重置确认）用绝对定位 `View` 遮罩 + `View` 面板（`absolute inset-0` 或 `fixed inset-0` 视口居中，z-index 高层），不用 `ScrollView`，弹层内容用 `View` 自然布局；棋子、落点圆点、棋子木牌姓名文本用 `@tarojs/components` 的 `View`/`Text`。图标用 `@open-dy/lucide-taro`（如 `Lightbulb, Undo2, RotateCcw, Grid3x3, Lock, Check, Trophy` 等，仅选该包确定导出的常见图标）或纯文字按钮，不引 SVG 文件。
7. **小井鱼素材与兜底**：两张立绘已转存到本卡 ext 名下，URL 写在 `src/lib/assets.ts`（`FISH_FRONT_URL` 正面 341×512、`FISH_THINK_URL` 侧面 304×512），用 `Image` 展示时容器固定宽高 + `mode="aspectFit"` + `onError` 隐藏图片或降级为文字徽章，绝不白屏/破图。导航顶部背景连续：`<CustomNavSpace />` 作为页面根容器第一个子元素（根容器挂深木色渐变背景 class），`src/app.config.ts` 与 `src/pages/index/index.config.ts` 均设 `navigationStyle:'custom'`、`navigationBarTextStyle:'white'`、`navigationBarBackgroundColor:'#1C110B'`、`navigationBarTitleText:'经典华容道'`。卡面与落地页均保留各自模板壳层（卡面 `.widget-root`、`.widget-body` 上唯一 `__lynx_timing_flag="__lynx_timing_actual_fmp"` 属性、沿用 `resolveCardData` 壳并将 `opencard/card-data/local-data.ts` 的 `localCardData` 填为符合 `CardData` 类型的非空对象，不改 `types.ts` 与 server 骨架；卡面禁一切 touch/pointer/mouse/drag/scroll 事件与 `overflow:auto/scroll` 及 `@media`，棋盘外框尺寸用 `useCardTaro` 内 `createSelectorQuery` 量 `.widget-body` 兜底 px，棋子百分比定位）。落地页接入 `first-screen.md` 的 `useActualTti`（内联实现该 hook，`ready = 棋盘已渲染且可操作`，try/catch 守卫不阻断交互）；BGM 只由 `feed/feed-card.json` 宿主播放，代码里绝不写音频播放器。振动封装在 `src/lib/klotski/vibrate.ts`：`vibrateOn` 为真时在用户手势同步栈内调 `Taro.vibrateShort`，类型按 `Taro as unknown as { vibrateShort?: (o?: { fail?: (e: unknown) => void }) => void }` 守卫，fail/异常一律 `console.warn('[klotski] vibrate unavailable')`（禁 `console.error`），每 60ms 内最多触发一次防连震。
8. **提示表懒加载**：将 `docs/klotski-ref/hints-k1c1-base64.txt`（225,936 字符）写成 `src/game/klotski-hints.data.ts`（`export const HINTS_B64 = "..."`），解码器用 `docs/klotski-ref/hint-codec-reference.ts`（已 Node 实测 46,085 条零差异）放 `src/game/hints-codec.ts`（若 `Taro.base64ToArrayBuffer` 可用优先用，异常回退参考实现内置纯 JS base64 表），首次点 `pc-btn-hint` 或首屏 `setTimeout`（≥1500ms，组件卸载 clearTimeout）空闲预热 `await import('./klotski-hints.data')` 并缓存 `Promise<Map>`；解码/加载失败 `console.warn` 并 toast 可重试，正常本地交互 0 条业务日志、0 条网络请求。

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
      "focalContent": "中部胡桃木框宣纸底 4×5 棋盘展示默认开局：朱红金边曹操牌（金魏印）、黛绿关羽横牌、四将竖牌与四个兵牌清晰可辨，底部中央出口缺口与金色箭头；底部 44px 合并行左侧为步数/最少步/重开 HUD，右侧 128×44 金色 CTA「进入完整关卡」。卡面支持点按滑牌（唯一直滑单击：该棋可达落点集合去重后恰为 1 个时点棋子直接滑过；否则点选显示落点再点落点；外层命中盒 0ms 落位、内层视觉光效过渡），不做拖拽手势、不放震动/选关/重置控件。",
      "assetIds": [],
      "small": "343×300：root padding 8px 12px，棋盘 188×232（p=5、g=5、牌约 39px，曹操字 16px+印 8px、将字 13px、兵 15px）水平居中，两侧暗木留白；隐藏鱼头像/气泡与说明小字，HUD 压缩为步数/最少步/重开（≤170px，chip 28px、热区外扩），CTA 128×44 完整不裁切；点按滑牌复用棋盘区、不新增按钮行与高度；总高严格 300，不出现滚动与溢出。",
      "larger": "370×442 及 343×436：widget-body 以 flex:1 1 0;min-height:0 接收余高，棋盘按实测 pitch 等比放大（343×436 参考约 259×320、s≈61），棋盘下方展开一行目标对照/提示（「将曹操移至华容道口」），HUD 与 CTA 自然贴底，余高由棋盘与目标区消费，禁止大块空带与写死小尺寸。"
    },
    {
      "surface": "OpenCard",
      "state": "result",
      "focalContent": "曹操牌移至底部出口开口（视觉占第 4–5 行第 2–3 列），内层红漆提亮、金色描边一次性高亮光晕，出口金光增强；棋盘区内播放 ≤12 片金/朱/米/青玉礼花与「曹操脱困！」印章字，HUD 步数定格；不弹模态、不新增跳转入口，CTA「进入完整关卡」保持不变。",
      "assetIds": [],
      "small": "343×300：礼花与印章字严格限制在棋盘 stage 内（印章字 ≤20px，1.8s 内移除礼花），不挤占底部 44px 合并行；棋盘保持 188×232 等比完整，CTA 不被挤出或覆盖，结果信息不新增行高。",
      "larger": "370×442/343×436：棋盘放大后胜利光效与礼花同比舒展，目标对照区可替换为一句结果文案（如「曹操已脱困」），CTA 仍在底部合并行；不出现额外面板、空带或第二个入口。"
    },
    {
      "surface": "MicroApp",
      "state": "initial",
      "focalContent": "落地页首屏为放大的 4×5 棋盘（320 宽约 248×307、390 宽约 349×433），上方是自定义导航连续深木背景与顶栏工具排（左侧返回/模式，右侧「选关」胶囊与 id/data-testid 均为 pc-btn-vibrate 的震动开关，文案「震动：开」/「震动：关」），其下为关卡标题行（24px 鱼头像+关名+最少步）与步数/用时 HUD；棋盘支持拖动木牌或点选落点，下方是鱼气泡行、提示/悔棋/重开三键与玩法说明；选关弹层中 L01–L11 通关依次解锁、L12「横刀立马」带「名局直通」金标常驻开放，未解锁关显示锁定态，弹层底部有「重置进度」入口（二次确认）。",
      "assetIds": [],
      "small": "320×568 紧凑档：隐藏鱼气泡整行（台词并入棋盘下提示条，提示文案保留「拖动木牌或点选落点」）与说明小字，间距收紧，棋盘按 s=min((W-2p)/4,(H-2p)/5) 取约 248×307（p=6、g=6、曹操字 30px）；顶栏右侧仅「选关」+「震动：开/关」两枚胶囊（合计 ≤140px、高 28–32px，开关预留 min-width 防文案切换跳动），「重置进度」收在选关弹层底部不占顶栏；三键 44px 完整可点，页面可自然滚动，安全区与 CustomNavSpace 不被遮挡。",
      "larger": "390×844 及以上：棋盘约 349×433（p=7、s≈84、曹操字 46px），鱼气泡行 44–52px 恢复，顶栏工具排/HUD/三键/说明按 12–16px 间距舒展，选关弹层用 4 列关卡网格并完整展示锁定/名局直通/最佳步数与重置入口；棋盘宽度受限时由高度约束，余高分配给气泡行与说明，不出现顶部/中部空带。"
    },
    {
      "surface": "MicroApp",
      "state": "result",
      "focalContent": "胜利后棋盘上覆盖深檀半透明 win-modal：眉题关卡名、鎏金「曹操脱困！」结果大字、步数与最少步参考、评价文案，主按钮「下一关」（可晋级时）或「再来一局」，次按钮「重玩」「选关」；背景棋盘保留出口金光与礼花，小井鱼切换欢呼立绘并显示气泡；若 pc-btn-vibrate 为「震动：开」则落子/胜利给平台震动反馈，不支持时静默降级。",
      "assetIds": [],
      "small": "320×568：modal 与棋盘同宽、内部可滚动，结果大字 22–24px、步数 16px、按钮固定 44px，所有操作在安全区内完整可见，不遮挡下方三键；礼花不超出棋盘区域。",
      "larger": "390×844 及以上：modal 随放大棋盘舒展，结果大字 26–28px 鎏金、数字 DIN 20px，主次按钮成组排列，奖章/评价与按钮间距 10–12px，棋盘边线从半透明层下隐约可见。"
    }
  ]
}
```