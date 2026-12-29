---
name: interest-card-html-preview-to-platform-runtime
description: 兴趣卡 HTML 预览获用户确认后进入正式开发时，必须按抖音官方 Skill 与真实运行环境重新设计，不能直接照搬 HTML 代码
metadata:
 type: work_experience
 source: harness
 created_at: 2026-12-29
 tags: [兴趣卡, HTML预览, 运行环境, OpenCard, Taro]
---
## 适用场景
兴趣卡可交互 HTML 预览已获用户确认，准备拉取工程、正式实现并提审发布时。
## 关键做法
把 HTML 预览仅作为玩法与视觉确认依据；正式设计前先读取 `pull` 进工程的官方 Skill 与约束文档，按抖音卡面（OpenCard）和落地页（Taro/Lynx 等）的真实组件、样式、存储、交互与跳转规则重新设计，并在平台沙箱环境完成验收。用户明确要求团队看清抖音规则与环境后再设计，因为正式版「会和 HTML 有很大不一样」。
## 踩过的坑
（无）
## 可复用的产物或模板
入口 Skill 路径示例：`/home/user/.agents/skills/douyin-interest-card-cli/SKILL.md`（每次以当前工程实际安装版本和 pull 返回的 skill 路径为准）。