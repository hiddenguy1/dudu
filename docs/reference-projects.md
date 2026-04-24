# 参考项目和资源链接

## 桌面宠物参考项目

### BongoCat
- **Stars**: 17k+
- **技术**: Tauri
- **亮点**: 最成熟的 Tauri 桌面角色项目，透明窗口、动画、macOS 原生
- **参考价值**: ★★★★★ — Tauri 透明窗口 + 动画的最佳参考
- **链接**: [GitHub Topics: desktop-pet](https://github.com/topics/desktop-pet)

### CodeWalkers
- **Stars**: 新项目
- **技术**: Tauri v2 + React + TypeScript
- **亮点**: AI 编程桌面宠物，集成了 Copilot/Gemini CLI，透明 overlay
- **参考价值**: ★★★★★ — 最接近 Dudu 的项目，AI + 桌面宠物
- **链接**: [GitHub](https://github.com/you-want/CodeWalkers)
- **文章**: [dev.to/rain9](https://dev.to/rain9/tired-of-boring-ai-assistants-i-built-a-desktop-pet-copilot-that-wanders-around-your-screen-and-52pg)

### Koi Pond
- **Stars**: 活跃
- **技术**: Tauri v2 + SolidJS + Rust
- **亮点**: CrabNebula 官方桌面宠物教程项目
- **参考价值**: ★★★★★ — 完整教程，透明穿透、帧动画、跨平台打包
- **链接**: [GitHub](https://github.com/crabnebula-dev/koi-pond)
- **教程**: [CrabNebula Blog](https://crabnebula.dev/blog/building-a-desktop-pet-with-tauri/)

### kkclaw
- **Stars**: 140+
- **技术**: Electron
- **亮点**: 67 像素流体玻璃球，38 种空闲表情，鼠标追踪，语音克隆
- **参考价值**: ★★★★ — 动画系统和表情设计参考
- **文章**: [dev.to/xadenai](https://dev.to/xadenai/giving-an-ai-a-body-building-a-desktop-companion-avatar-for-macos-5el9)

### Agentic-Desktop-Pet
- **技术**: Godot 4 + Python FastAPI
- **亮点**: LLM 集成，知识图谱，情感系统，Mod 支持
- **参考价值**: ★★★ — 情感系统和 LLM 集成参考
- **链接**: [GitHub Topics: desktop-pet](https://github.com/topics/desktop-pet)

### Peekoo AI（2026-04 联网新发现）
- **Stars**: 活跃，已发布 30+ 版本（v0.1.30）
- **技术**: Tauri v2 + React 18 + TypeScript + Rust
- **亮点**: 最接近 Dudu 的已发布产品。透明 always-on-top 窗口，AI 聊天，任务管理，番茄钟。Agent Runtime 用 Rust 实现（`pi_agent_rust`）
- **参考价值**: ★★★★★ — 证明 Tauri v2 桌面宠物路线可行，架构参考价值极高
- **链接**: [GitHub](https://github.com/feed-mob/peekoo-ai)
- **与 Dudu 的区别**: Peekoo 用纯 Rust Agent，Dudu 用 Python Hermes-Agent（更强大的工具生态）

### OpenPawz（2026-04 联网新发现）
- **技术**: Tauri v2 + Rust
- **亮点**: 离线优先的桌面 AI 平台，支持本地模型和远程 Provider，混合记忆系统，n8n 社区集成
- **参考价值**: ★★★★ — 隐私优先设计和混合记忆系统参考
- **链接**: [GitHub](https://github.com/OpenPawz/openpawz)

### OpenFlux（2026-04 联网新发现）
- **技术**: 桌面 AI Agent
- **亮点**: 开源桌面 AI 助手框架
- **参考价值**: ★★★ — Agent 框架设计参考
- **链接**: [GitHub](https://github.com/EDEAI/OpenFlux)

### Mate-Engine
- **技术**: Unity
- **亮点**: VRM 3D 模型，任务栏栖息，头部追踪，本地 AI 聊天
- **参考价值**: ★★★ — 3D 角色和高级交互参考
- **链接**: [GitHub Topics: desktop-pet](https://github.com/topics/desktop-pet)

### Shijima-Qt
- **技术**: C++/Qt
- **亮点**: 跨平台 Shimeji 替代品，支持数百种已有 mascots
- **参考价值**: ★★★ — 经典桌面宠物动画模式参考
- **链接**: [Reddit 帖子](https://www.reddit.com/r/opensource/comments/1ivtjfb/shijimaqt_open_source_app_for_running_shimeji/)

### PetClaw AI
- **技术**: OpenClaw 框架
- **亮点**: 本地运行的 AI 桌面宠物，具有 agent 能力和长期记忆
- **参考价值**: ★★★ — AI 桌面宠物的竞品参考
- **文章**: [Medium Review](https://medium.com/@eddyenos1/petclaw-ai-review-2026-the-best-desktop-ai-assistant-that-runs-locally-a6517ff15f66)

## AI Agent 参考

### Hermes-Agent (Nous Research)
- **Stars**: 10k+ (一天内获得)
- **技术**: Python 3.11+
- **亮点**: 自我改进 AI Agent，内置学习循环，27 个平台适配器
- **参考价值**: ★★★★★ — Dudu 的 Agent 核心引擎
- **链接**: [GitHub](https://github.com/nousresearch/hermes-agent)
- **本地路径**: `/Users/duguangjin/Projects/harness_engineering/hermes-agent/`

### Harness (Gitness)
- **技术**: Go + React
- **亮点**: DevOps 平台，Google Wire DI，事件系统，Job 调度器
- **参考价值**: ★★★ — 架构模式参考（DI、事件驱动、分层）
- **链接**: [GitHub](https://github.com/harness/gitness)
- **本地路径**: `/Users/duguangjin/Projects/harness_engineering/harness/`

### Open Interpreter
- **技术**: Python
- **亮点**: 开源桌面 Agent，能运行代码控制软件
- **参考价值**: ★★★ — 代码执行控制软件的另一种思路
- **链接**: [GitHub](https://github.com/openinterpreter/open-interpreter)

## 软件控制工具

### tauri-nspanel（2026-04 新增，必需）
- **提供者**: ahkohd
- **亮点**: 将 Tauri 窗口转为 macOS NSPanel，解决 Stage Manager / 全屏 Space 兼容性
- **参考价值**: ★★★★★ — Dudu 窗口层的核心依赖
- **链接**: [GitHub](https://github.com/ahkohd/tauri-nspanel)（v2.1 分支）

### tauri-sidecar-manager（2026-04 新增）
- **提供者**: radical-data
- **亮点**: Tauri sidecar 进程生命周期管理（启动/停止/重启/健康检查）
- **参考价值**: ★★★★ — Python Agent 进程管理参考
- **链接**: [GitHub](https://github.com/radical-data/tauri-sidecar-manager)

### CLI-Anything
- **提供者**: HKUDS (香港大学)
- **亮点**: 自动为 65+ 桌面应用生成 CLI 接口
- **参考价值**: ★★★★★ — L3 控制层的核心工具
- **链接**: [GitHub](https://github.com/HKUDS/CLI-Anything)
- **Hub**: [clianything.cc](https://clianything.cc/)

### Playwright MCP
- **提供者**: Microsoft
- **亮点**: 浏览器自动化 MCP Server
- **参考价值**: ★★★★★ — L2 Web 应用控制的核心工具
- **链接**: [GitHub](https://github.com/microsoft/playwright-mcp)
- **文档**: [Playwright MCP Docs](https://playwright.dev/docs/getting-started-mcp)

### Hammerspoon
- **技术**: Lua + macOS API
- **亮点**: macOS 自动化框架，窗口管理，UI 控制
- **参考价值**: ★★★★ — L5 细粒度 UI 控制
- **链接**: [官方网站](https://www.hammerspoon.org/)

## 技术文档

### Tauri
- 官方文档: https://v2.tauri.app/
- 透明窗口讨论: https://github.com/tauri-apps/tauri/discussions/7130
- AlwaysOnTop: https://github.com/tauri-apps/tauri/issues/9987

### MCP (Model Context Protocol)
- 官方文档: https://modelcontextprotocol.info/
- awesome-mcp-servers: https://github.com/punkpeye/awesome-mcp-servers
- MCP 完整指南 2026: https://abmedia.io/what-is-mcp-model-context-protocol-complete-guide-2026

### AppleScript / macOS 自动化
- Apple 官方指南: https://support.apple.com/guide/terminal/automate-tasks-using-applescript-and-terminal-trml1003/mac
- macOS 自动化指南: https://timingapp.com/blog/mac-automation/
- Osascript MCP Server: https://mcpmarket.com/server/osascript

### Anthropic Computer Use
- 官方介绍: https://www.anthropic.com/news/3-5-models-and-computer-use
- 工具文档: https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
- API 指南: https://www.digitalapplied.com/blog/anthropic-computer-use-api-guide

## 动画资源

### Sprite Sheet 工具
- Aseprite (像素画编辑器): https://www.aseprite.org/
- TexturePacker (打包工具): https://www.codeandweb.com/texturepacker

### Lottie 动画
- LottieFiles (动画资源): https://lottiefiles.com/
- lottie-web 库: https://github.com/airbnb/lottie-web

### Live2D
- Cubism Editor: https://www.live2d.com/
- pixi-live2d-display: https://github.com/guansss/pixi-live2d-display

## 社区

- Claude Code Reddit: https://www.reddit.com/r/ClaudeCode/
- Desktop Pet GitHub Topic: https://github.com/topics/desktop-pet
- Tauri Discord: https://discord.com/invite/tauri
