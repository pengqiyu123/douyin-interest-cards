# 抖音兴趣卡合集 · Agent Skills（8 个）

本目录是抖音 AI 工坊兴趣卡（`cardType: post` 个人页作品）开发的可复用 Agent Skill 合集：**5 个迁移自「水井棋围线对战」实战仓**（布局、关卡、角色、实测、发布），**3 个为合集仓原创沉淀**（选品源码核查、HTML 预览门禁、单层卡面规范）。每个 Skill 是一个独立目录，内含带 YAML frontmatter（`name` + `description`）的 `SKILL.md`，复制到 agent 的 skills 目录即可按触发场景自动加载。

> 平台组件白名单、API、槽位尺寸、包体与审核规则会更新；各 Skill 为实战提炼，正式开发以当前工程下发的官方 OpenCard/CLI 文档与 `interest-card-cli verify`、沙箱实测结果为准。

## 一、Skills 索引（按开发工作流排序）

| # | Skill | 一句话用途 | 适用阶段 |
| --- | --- | --- | --- |
| 1 | [interest-card-source-verify](interest-card-source-verify/SKILL.md) | 选品前源码级核查真实玩法（不能只看文件名，如「华容道.html」实为 1–15 数字滑块）、准入风险筛查与已有品类矩阵去重，输出候选对比表和主推/备选结论 | 选品 / 立项（编码前） |
| 2 | [interest-card-html-preview-gate](interest-card-html-preview-gate/SKILL.md) | 进平台沙箱前先出红蓝对抗纪要 + 高保真标注草图 PNG + 可玩单文件 HTML 原型，Playwright 真玩 0 console.error，用户试玩确认后才建卡/push/发布 | 设计 / 原型确认（进沙箱前） |
| 3 | [interest-card-card-only-single-layer](interest-card-card-only-single-layer/SKILL.md) | 玩法做在单层卡面直接玩：onClick 边界、useCardTaro 实例存储与 ready 时序、凹槽开始键+时间戳计时、100% 可解打乱、按档双纪录、唯一合规入口与兜底页、图床与包体控制 | 开发 / OpenCard 卡面编码 |
| 4 | [interest-card-portrait-layout](interest-card-portrait-layout/SKILL.md) | 竖屏棋盘为主体的自适应布局：竖盘转置、实测尺寸公式、flex 余高三件套、宿主胶囊安全区四级降级、结算浮层防裁切与验收规程 | 开发 / 布局适配 |
| 5 | [interest-card-level-design](interest-card-level-design/SKILL.md) | 闯关关卡与 AI 难度设计：尺寸递进、困难只放人机、由 `LEVELS.length` 派生 UI、增减关卡全局同步清单与逐关可通关验收 | 开发 / 关卡与难度 |
| 6 | [interest-card-character-ip](interest-card-character-ip/SKILL.md) | 卡通角色吉祥物版权审查与「同画风结构变种」：开源许可红线、部件拆解变种流程、全量替换旧形象残留排查、素材转存引用 | 美术 / 角色与素材 |
| 7 | [interest-card-ai-playtest-gate](interest-card-ai-playtest-gate/SKILL.md) | 发布前最后验收：AI 在沙箱浏览器从第 1 关逐关实打通关、截图留证、按钮点通、结算成就与控制台零报错，再 precheck/publish | 测试 / 发布前验收 |
| 8 | [interest-card-release-ops](interest-card-release-ops/SKILL.md) | 校验、截图、预检、发布标准顺序与沙箱故障处置：503/504/RPC 超时、登录过期、首发确认链接、封面锁定、版本在审等 | 发布 / 运维排障 |

### 按场景快速定位

- **「帮我从开源项目挑个游戏做卡」** → 1 `source-verify`
- **「先出原型/草图/红蓝辩论，别着急写正式代码」** → 2 `html-preview-gate`
- **「玩法直接在卡面玩，不要进落地页」** → 3 `card-only-single-layer`
- **棋盘太挤 / 被胶囊挡住 / 按钮点不到 / 布局返工** → 4 `portrait-layout`
- **改关数、调难度、加关卡** → 5 `level-design`
- **做角色、参考开源形象、版权自查、换吉祥物** → 6 `character-ip`
- **「你自己先玩通关再发布」** → 7 `ai-playtest-gate`
- **verify/precheck/publish 报错、沙箱繁忙、首发确认** → 8 `release-ops`

## 二、安装

### 项目级（推荐，随工程版本管理）

```bash
# 在兴趣卡工程根目录（含 .dycard/project.json 或 .agents/skills/ 的工程）
mkdir -p .agents/skills
cp -r skills/interest-card-source-verify .agents/skills/
# 按需复制其余 7 个，或整目录复制：
# cp -r skills/interest-card-* .agents/skills/
```

### 全局 Agent 技能目录（豆包 / 兼容 agent）

```bash
mkdir -p ~/.doubao/agent_mode/workspace/.skills
cp -r skills/interest-card-* ~/.doubao/agent_mode/workspace/.skills/
```

复制后新开会话或重新加载技能，agent 会依据每个 `SKILL.md` frontmatter 中的 `description` 在对应场景自动触发；也可以在对话中显式要求「按 `interest-card-xxx` 技能执行」。

## 三、推荐组合工作流

1. **新立项一张卡**：`source-verify` 选品核查与去重 → `html-preview-gate` 红蓝纪要 + 草图 + 可玩原型并拿到用户确认。
2. **正式开发**：`card-only-single-layer`（单层速玩卡）或 `portrait-layout`（含落地页/多模式布局）→ `level-design`（闯关类）→ `character-ip`（有角色时）。
3. **发布前**：`ai-playtest-gate` 逐关/全闭环实玩 → `release-ops` 走校验、预检、首发确认与发布。
4. **改已有卡**：布局问题走 `portrait-layout`；改关走 `level-design`；换形象走 `character-ip`；改完一律 `ai-playtest-gate` 回归，再 `release-ops` 发布。

## 四、维护约定

- 每个 Skill 一个目录、一个 `SKILL.md`；frontmatter 必须含 `name`（与目录名一致）和 `description`（写清**触发场景**，便于自动路由）。
- 正文中文撰写、结构化高密度、步骤具体可执行；优先给检查单、模板、命令与反模式表。
- 内容为原创提炼：可参考官方规范与实战复盘，但**不得大段复制官方专有文本**；引用平台规则时标注「以当前官方文档/CLI 为准」。
- 安全红线：Skill 与示例中**不得写入**任何凭证、Token、Cookie、Authorization、真实 AppID/ProjectID、内部 media URL；示例 ID 一律用占位符。
- 平台能力（组件白名单、存储、跳转、图床域名、包体、槽位尺寸）变更后，优先更新对应 Skill 并在变更记录中说明核查日期与来源。
- 旧仓迁移的 5 个 Skill 保持实战原文沉淀；如与最新平台规范冲突，以官方文档和沙箱实测为准并修订。

## 五、目录结构

```text
skills/
├── README.md
├── interest-card-source-verify/          # 原创：选品源码核查
│   └── SKILL.md
├── interest-card-html-preview-gate/      # 原创：HTML 预览确认门禁
│   └── SKILL.md
├── interest-card-card-only-single-layer/ # 原创：单层卡面规范
│   └── SKILL.md
├── interest-card-portrait-layout/        # 迁移自水井棋仓
│   └── SKILL.md
├── interest-card-level-design/           # 迁移自水井棋仓
│   └── SKILL.md
├── interest-card-character-ip/           # 迁移自水井棋仓
│   └── SKILL.md
├── interest-card-ai-playtest-gate/       # 迁移自水井棋仓
│   └── SKILL.md
└── interest-card-release-ops/            # 迁移自水井棋仓
    └── SKILL.md
```
