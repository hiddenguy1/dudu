# Dudu - AI 桌面宠物

一只住在你桌面上的 AI 小宠物，能陪你聊天、帮你跑腿、越养越聪明。

开源项目，模型 API 自行配置。

## 项目愿景

Dudu 是一只生活在 macOS 桌面上的 AI 小宠物。它不是助手，是伙伴：

- 🐾 在屏幕上走来走去，有自己的动画、表情和小脾气
- 💬 跟你聊天，用撒娇的语气，不是冷冰冰的"已完成"
- 📈 越养越聪明 — 基于 Hermes 技能学习，能记住你教它的一切
- 🎭 性格由你塑造 — 经常聊天变话痨，经常忽略变傲娇
- 🔍 帮你搜东西，然后跑到浏览器旁边用小爪子指给你看
- 🎤 能听能说，戴着耳机就能跟它语音聊天
- 🎨 完全开源 — 模型、皮肤、语音、技能全部可换

## 核心技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| 桌面 UI | Tauri v2 + React + TypeScript | 透明置顶窗口，~5MB 包体 |
| 窗口层 | tauri-nspanel (NSPanel) | 解决 Stage Manager / 全屏 Space 兼容性 |
| 角色动画 | Sprite Sheet / Lottie / Live2D | 渐进升级 |
| AI Agent | Hermes-Agent (Python) | 工具调用循环 + 技能学习 + 记忆 |
| 进程通信 | WebSocket (localhost + token 认证) | Tauri(Rust) ↔ Python Agent |
| 软件控制 | AppleScript + MCP + Computer Use | 分层策略，按需升级（加超时降级） |
| 持久化 | SQLite + 文件系统 | 会话/记忆/技能 |
| Python 打包 | cx_Freeze（目录模式） | 启动快于 PyInstaller onefile |

## 整体架构

```
┌──────────────────────────────────────────────────────┐
│         Desktop Pet UI (Tauri v2 + NSPanel)           │
│  ┌───────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │ 角色渲染   │  │ 对话气泡  │  │ 状态/表情动画    │  │
│  │ Sprite/   │  │ 增量流式  │  │ idle/thinking/   │  │
│  │ Lottie    │  │ 语音气泡  │  │ working/speaking  │  │
│  └───────────┘  └──────────┘  └──────────────────┘  │
│         ↕ WebSocket (localhost:8765 + token 认证)     │
├──────────────────────────────────────────────────────┤
│           Agent Core (Hermes-Agent 嵌入)              │
│  ┌──────────┐ ┌───────────┐ ┌──────────────────┐   │
│  │ 对话循环  │ │ 工具注册   │ │ 技能/记忆系统    │   │
│  │ AIAgent  │ │ Registry  │ │ Skill/Memory     │   │
│  └──────────┘ └───────────┘ └──────────────────┘   │
│         ↕ 工具调用 (tool_calls)                       │
├──────────────────────────────────────────────────────┤
│              软件控制层 (MCP + 原生工具)                │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────┐ │
│  │AppleScript│ │Playwright│ │CLI-Any-  │ │Computer│ │
│  │ /JXA     │ │MCP(浏览器)│ │thing     │ │ Use API│ │
│  │ L1:系统   │ │ L2:Web  │ │ L3:开源  │ │ L4:兜底│ │
│  │ (5s超时)  │ │          │ │          │ │        │ │
│  └──────────┘ └──────────┘ └──────────┘ └────────┘ │
└──────────────────────────────────────────────────────┘
```

## 文档索引

| 文档 | 内容 |
|------|------|
| [docs/how-to-use.md](docs/how-to-use.md) | **🚀 如何启动、停止、与 Dudu 互动（日常操作手册）** |
| [docs/progress-log.md](docs/progress-log.md) | **📋 最新开发进展 / 版本时间线 / 已做 vs 未做** |
| [docs/product-vision.md](docs/product-vision.md) | 产品定位、用户场景、成长系统、交互设计 |
| [docs/task-breakdown.md](docs/task-breakdown.md) | 任务拆解 — 按专家角色分工（126 项任务） |
| [docs/dev-environment.md](docs/dev-environment.md) | 开发环境搭建指南（uv + Tauri + Rust） |
| [docs/architecture.md](docs/architecture.md) | 系统架构详细设计 |
| [docs/hermes-agent-integration.md](docs/hermes-agent-integration.md) | Hermes-Agent 核心架构和集成方式 |
| [docs/tauri-desktop-pet.md](docs/tauri-desktop-pet.md) | Tauri 桌面宠物 UI 实现细节 |
| [docs/software-control.md](docs/software-control.md) | 软件控制层：5 种方式详解 |
| [docs/development-phases.md](docs/development-phases.md) | 分阶段开发计划和里程碑 |
| [docs/pitfalls-and-gotchas.md](docs/pitfalls-and-gotchas.md) | 踩坑预警和注意事项 |
| [docs/reference-projects.md](docs/reference-projects.md) | 参考项目和资源链接 |

## 快速开始

**现在就想试一下？** → 看 [docs/how-to-use.md](docs/how-to-use.md)

**想了解目前做到哪儿了？** → 看 [docs/progress-log.md](docs/progress-log.md)

**想规划后续工作？** → 看 [docs/development-phases.md](docs/development-phases.md)

## 开发环境前置

- macOS Tahoe 26.4.1 (Apple Silicon)
- Rust 1.95.0 ✅
- Tauri CLI 2.10.1 ✅
- Node.js v25.9.0 ✅
- Python 3.13.13 (uv 管理) ✅
- uv 0.11.7 ✅

详见 [docs/dev-environment.md](docs/dev-environment.md)。

## License

MIT
