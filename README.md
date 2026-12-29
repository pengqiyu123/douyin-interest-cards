# 抖音 AI 工坊兴趣卡合集（douyin-interest-cards）

抖音 AI 工坊「兴趣卡 / 个人页作品（`cardType: post`）」开源合集仓：**完整项目业务源码 + 实战复盘经验 + 可复用 Agent Skills**。

本仓由原单卡开源仓 [`shuijingqi-interest-card`](https://github.com/pengqiyu123/shuijingqi-interest-card) 迁移升级而来：旧仓只放核心摘录，本仓直接收录每张兴趣卡的**完整文本工程源码与配置**，并横向汇总多张卡的设计、对抗评审、求解器、沙箱实测与发布踩坑经验。

## 一、兴趣卡作品导航

| 目录 | 作品名称 | 核心玩法与形态 | 状态（截至迁移时） | 关键配置与素材 |
| --- | --- | --- | --- | --- |
| [`cards/shuijingqi-card/`](cards/shuijingqi-card/) | **水井棋围线对战**（围线棋 / Dots and Boxes） | 点阵轮流连线围格得分；落地页含人机对战（简单/中等/困难）、本地双人、9 关闯关（1×1→5×4），卡面为 2×2 迷你盘演示 + 比分；青墨鎏金国风，原创角色「小井鱼」 | V1.0.0 已上线；projectId `card_7724300138918906675_ext` | `DESIGN.md`、`feed/feed-card.json`、`config/card-routing.json`；官方图床与分享链接见 [docs/ASSETS_URLS.md](docs/ASSETS_URLS.md) |
| [`cards/huarongdao-card/`](cards/huarongdao-card/) | **经典华容道**（Klotski 曹操脱困） | 经典 4×5 木块滑块（曹操横刀立马等 12 关，最少步 13–81 步），BFS 最少步求解 + 离线编码提示表，三星最少步判定、撤销/重开/提示、关卡解锁与振动反馈；国风木漆视觉 | V1.0.0 已上线；projectId `card_7724616846107855656_ext` | `docs/klotski-ref/` 求解与编码脚本、`docs/playtest/` 实测 JSON；素材链接见 [docs/ASSETS_URLS.md](docs/ASSETS_URLS.md) |
| [`cards/pintu-card/`](cards/pintu-card/) | **萌宠滑块拼图** | 纯单层卡面速玩、零关卡：外层卡面直接滑块拼图，2×2 / 3×3 / 4×4 / 5×5 四档自定义块数，12 张原创萌宠插画随机图池，凹槽「开始」键开局 + 全程无暂停计时，按档独立记录最快时间与最少步数 | V1.0.0 已提交、平台审核中；projectId `card_7724577896995736362_ext` | `docs/assets-pool-12.json`（12 张官方图床 URL）、`docs/playtest/` 几何与实测证据；素材链接见 [docs/ASSETS_URLS.md](docs/ASSETS_URLS.md) |

每张卡的分享页、`AppID` / `CardAppID`、背景图、BGM、立绘与萌宠图池链接均汇总在 **[`docs/ASSETS_URLS.md`](docs/ASSETS_URLS.md)**。

## 二、仓库目录结构

```text
douyin-interest-cards/
├── cards/                          # 三张兴趣卡完整业务源码与配置
│   ├── shuijingqi-card/
│   ├── huarongdao-card/
│   └── pintu-card/
├── experience/                     # 复盘与经验文档
│   ├── shuijingqi-retro/           # 原 shuijingqi-interest-card 的 3 篇核心复盘（原文迁移）
│   │   ├── PROJECT_RETRO.md
│   │   ├── LAYOUT_NOTES.md
│   │   └── AI_PLAYTEST_BEFORE_PUBLISH.md
│   ├── notes/                      # 10 篇实战即时经验笔记（原文收录）
│   ├── HTML_TO_PLATFORM_ADAPTATION.md  # 新撰：HTML 预览到 OpenCard 运行环境适配差异
│   ├── KLOTSKI_SOLVER_AND_PLAYTEST.md  # 新撰：华容道 BFS 最少步/提示表与全关实测
│   └── PINTU_SINGLE_LAYER_CARD.md      # 新撰：萌宠单层卡面速玩与合规兜底页设计
├── skills/                         # 8 个可复用 Agent Skills（索引见 skills/README.md）
└── docs/
    └── ASSETS_URLS.md              # 全部官方 CDN 图片/音频/分享链接汇总
```

### 源码目录说明（每张卡通用）

- `opencard/src/`：外层 OpenCard 卡面源码（Lynx / Taro 运行时，仅 `onClick` 交互）。
- `src/`：内层落地页 Taro（React + TypeScript）源码与游戏核心纯逻辑 `src/lib/`、`src/game/`。
- `feed/feed-card.json`：信息流卡片配置（`CardBackgroundUrl`、`BgMusicUrl`、按钮文案、推荐理由前后缀、分享页 URL 等）。
- `config/card-routing.json`：`cardType: "post"` 与 `server_deploy_mode: "none"`（纯前端无后端）。
- `DESIGN.md`：视觉规范、设计 Token、布局预算与组件约束。
- `server/`、`closed-domain-server/`、`config/`、`scripts/`、`patches/`、`package.json`、`tsconfig.json`：模板自带工程骨架与构建配置（三张卡均为纯前端本地玩法，业务逻辑不依赖服务端）。

## 三、经验文档清单

- **原单卡仓经典复盘**：`experience/shuijingqi-retro/PROJECT_RETRO.md`（玩法演进、15 条踩坑、难度实测）、`LAYOUT_NOTES.md`（竖盘转置与自适应公式、宿主安全区 4 级降级）、`AI_PLAYTEST_BEFORE_PUBLISH.md`（发布前 AI 自己逐关打通的门禁）。
- **即时经验笔记 `experience/notes/`**：选品源码核实与 HTML 预览门禁、HTML 预览转平台运行时差异、卡面单层与落地页入口、游戏布局红蓝对抗、吉祥物换形象全量替换、形象版权变种与先草稿后发布、AI 实测通关再发布、宿主安全区避让、开源素材选择、解谜游戏不做长线运营创意（`puzzle-game-no-liveops-ideas.md`）等 10 篇。
- **进阶专题复盘（本仓新撰）**：HTML→平台适配差异、经典华容道求解与实测、萌宠单层卡面设计各一篇。

## 四、可复用 Agent Skills（8 个）

全部索引与安装说明见 **[`skills/README.md`](skills/README.md)**。覆盖：发布前 AI 实测门禁、竖屏布局、关卡难度曲线、角色 IP 变种、发布运维排障、开源游戏源码核查、HTML 预览确认门禁、单层卡面速玩设计。

## 五、复现与开发环境说明

1. **运行与工具链**：Node.js + `pnpm@10.4.1`（见各工程 `package.json` 的 `packageManager`），官方开发 CLI 为 `interest-card-cli`（抖音 AI 工坊兴趣卡 CLI）。三张卡均按 `cardType: "post"`、`server_deploy_mode: "none"` 运行。
2. **官方技能 `.agents/skills/` 不在本仓打包**：各工程开发期拉取的 `douyin-interest-card-*` 官方规范包由官方 `interest-card-cli` 初始化/拉取工程时自动下发与更新。本地复现时请通过官方 CLI `pull` 官方工程骨架或按官方技能安装流程获取，以平台最新规范为准，避免使用本仓快照中的过期规则。
3. **依赖安装与校验**：参考官方 skill 约束，沙盒/平台工程内不要贸然本地裸跑 `pnpm install` 改变锁文件；在兴趣卡沙盒环境用 `interest-card-cli push --caller-agent=doubao`、`verify` 做构建与静态/运行时校验（含 `validate-feed-card`、OpenCard API 白名单、Lynx CSS 检查）。
4. **浏览器实测再发布**：所有核心交互设 `id` 与 `data-testid`（沙箱选择器优先 `css:#<id>`），在 `interest-card-cli` 沙箱浏览器中真实点击通关并核对几何与安全区、控制台零报错后，再执行 `precheck` 与 `publish submit`。`publish submit` 若返回 `awaiting_confirmation`，必须由账号本人打开 `confirmUrl` 确认发布。
5. **本地起 HTML 原型**：部分 `docs/preview/*.html` 或历史预览页为单文件原生 HTML，可直接用浏览器打开体验；若引用了外部图片 URL 需联网加载官方 CDN 素材。

## 六、收录边界与已排除项（如实说明）

为保证 GitHub 仓库干净可读、适配文本上传通道，本仓统一做了以下裁剪：

- **已排除目录/文件**：`node_modules/`、`dist*`、构建缓存（`.turbo`、`.cache`、`.home`、`.tmp`）、`.git/`、`.dycard/`（沙盒与浏览器临时产物）、`.agents/skills/` 与 `.claude/`（官方自动下发技能包）、`config-creator.json`。
- **二进制素材不入库**：所有 `*.png` / `*.jpg` / `*.webp` / `*.gif` / `*.zip` / `*.mp4` / `*.m4a` / `.pyc` 等一律不直接上传，真实线上地址改录于 `docs/ASSETS_URLS.md`；本地工程内 `.artifacts/` 中的角色草图/封面过程稿仅保留文本 JSON。
- **自动生成的依赖锁文件**：`pnpm-lock.yaml`（含 `server/`、`opencard/`、`closed-domain-server/` 子包）未随仓分发（体积大且可由 `package.json` + `packageManager: pnpm@10.4.1` 重新生成），正式开发请以官方 CLI 拉取的工程骨架锁文件为准。
- **巨型文本与中间编码字典裁剪**：超过 800KB 的单文件不上传（实际跳过 `huarongdao-card/docs/preview-klotski-reference.html` 约 904KB 预览页）。离线提示表的中间编码文本 `klotski-hints-packed.txt`（约 720KB）与 `hints-k1c1-base64.txt`（约 220KB）未重复收录。原单行 225,936 字符 Base64 预计算提示表通过纯文本 MCP 传输时发生少量字符转录漂移，因此远端 `main` 的 `src/game/klotski-hints.data.ts` 默认导出空字符串（提示加载有完整异常兜底，不影响走棋、计步、悔棋、星级、存档与奖章等全部核心玩法），需要完整离线提示表时在本地运行 `docs/klotski-ref/encode_hints_k1c1.py` 重新生成并替换该文件中的 `HINTS_B64` 即可（6 分片无损拆分方案已在本地完整保留）。另参考大文件 `docs/klotski-ref/klotski-levels.json`（121.8KB，含离线 BFS solution 冗余字段的原始导出）未重复收录——游戏运行所需完整 12 关定义保留在 `src/game/levels.ts`，离线验证数据在 `docs/klotski-ref/level-verification.json`，完整重新生成/编码脚本在 `docs/klotski-ref/generate_levels.py`、`encode_hints_k1c1.py`、`klotski_solver.py`。
- **旧数字拼图草稿归档目录**：`pintu-card/docs/archive-number-puzzle/`（由数字华容道草稿转向萌宠滑块前的旧版图片、HTML 预览与重复历史设计稿，约 1.2MB 文本 + 图片）整目录未复制进合集；其演化决策与红蓝对抗结论已在 `experience/PINTU_SINGLE_LAYER_CARD.md` 与 `cards/pintu-card/docs/team/` 中完整沉淀。
- **安全审查**：全部待传文本在本地经多类密钥正则（GitHub Token / AWS Key / 私钥头 / JWT / Cookie / Authorization / 手机号等）与 NUL 二进制字节扫描，结果 0 命中；另尝试调用 GitHub `run_secret_scanning`，因公开新仓未启用 GitHub Advanced Security 返回仓库级不可用提示（如实说明，未伪造扫描通过结论）。文件中出现的 `process.env.MYSQL_PASSWORD` 等仅为环境变量引用，`feed-card.json` 的 AppID 与公开分享 `token=` 参数为平台公开标识。

## 七、许可与声明

- 本仓原创业务代码、复盘文档与 Skills 采用 **MIT** 许可，欢迎学习、修改与二次分发并保留出处。
- 角色「小井鱼」与萌宠插画为本项目原创设计，托管于抖音官方图床；**不要将**早期参考过的开源 OC「大肥鱼」（CC BY-NC-SA 4.0，禁商用）素材直接用于公开或商业作品。
- 抖音、抖音兴趣卡 / AI 工坊名称与平台模板代码版权归其权利人所有。
