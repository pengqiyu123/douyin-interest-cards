---
name: interest-card-card-only-play-with-hidden-entry
description: 用户要求兴趣卡只在卡面直接玩、不做内外两层进内层时，如何在满足抖音卡面+落地页硬规则前提下做兜底内页与低存在感入口
metadata:
 type: work_experience
 source: harness
 created_at: 2026-12-29
 tags: [兴趣卡, OpenCard, 卡面游戏, 落地页, 平台规则]
---
## 适用场景
做抖音兴趣卡（cardType=post 个人页作品）时，用户希望小游戏直接在 Feed 外层卡面完成游玩，不想设计关卡、选关或让玩家点进内层落地页。
## 关键做法
- 先读入口 Skill 与 `references/common/post-card-differences.md` 核实硬规则：兴趣卡要求「卡面+落地页一体交付」，且卡面必须有且仅有 1 个跳落地页入口，不能缺失。
- 用户认可的做法：把拼图/玩法、参数切换、计时和本机纪录（用 `useCardTaro` 的 `getStorageSync/setStorageSync`，禁 localStorage）全部放在 OpenCard 卡面；内层落地页只放一页简洁干净的兜底展示页（如萌宠画廊：几张图+温馨短句，不空白、无「测试/占位」字样，防止审核判低质）。
- 唯一入口做成视觉存在感极低的小胶囊/小字（低饱和色、与棋盘拉开距离、独立 handler 防误触），但保持真实可见可点，不用 `display:none` 或 `opacity:0`。
## 踩过的坑
用户提议「落地页随便填、入口隐藏」时，不能照搬成空白/占位文案页或彻底隐藏 DOM 入口，会撞低质审核和「无有效落地页入口」预检；小屏卡槽塞大棋盘（如 5×5）要优先保证不超高、不重叠，单格触控偏小须向用户说明后再按其决定执行。
## 可复用的产物或模板
规则核对路径：工程内 `.agents/skills/douyin-interest-card-generate/references/common/post-card-differences.md` 与 `references/opencard/api.md`。