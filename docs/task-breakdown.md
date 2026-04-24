# Dudu 项目任务拆解 — 按专家角色分工

> 基于皮卡丘形象做内部原型，正式发布前替换为原创角色。
>
> ⚠️ **版权声明**：皮卡丘是任天堂/The Pokémon Company 的注册商标。
> 开发阶段仅作内部原型验证使用，不得用于公开发布。
> 正式版需替换为原创角色（可保留"电气小动物"风格）。

---

## 角色总览

| 角色 | 职责范围 | 技能要求 |
|------|---------|---------|
| 🎨 美术 | 角色设计、帧动画、UI 视觉 | Pixel Art / Spine / Lottie |
| 🖥️ 前端 | Tauri + React UI、动画引擎、交互 | TypeScript, React, CSS, Tauri v2 |
| ⚙️ Rust 后端 | 窗口管理、进程通信、系统集成 | Rust, Tauri Plugin, macOS API |
| 🤖 AI/Agent | Hermes 集成、性格系统、技能学习 | Python, LLM, Hermes-Agent |
| 🔊 音频 | 语音识别/合成、音效 | TTS/STT, macOS Audio API |
| 📦 DevOps | 打包、分发、CI/CD | cx_Freeze, Tauri Build, GitHub Actions |

---

## Phase 0：调研验证（2-3 天）

所有角色共同参与，验证各自领域的关键链路。

| 任务 | 负责 | 交付物 | 验收标准 |
|------|------|--------|---------|
| 0.1 跑通 Hermes-Agent CLI | 🤖 AI | 截图/录屏 | 能对话 + 调用 terminal/file/web_search |
| 0.2 Tauri 透明窗口 (dev) | 🖥️ 前端 | demo 项目 | 透明 + 穿透 + 拖拽 + 置顶 |
| 0.3 Tauri 透明窗口 (DMG) | 🖥️ 前端 | 打包后的 app | 打包后透明仍然生效 |
| 0.4 tauri-nspanel 验证 | ⚙️ Rust | demo 项目 | Stage Manager + 全屏 Space 下可见 |
| 0.5 AppleScript 工具链 | 🤖 AI | 测试脚本 | 5 秒超时 + 降级逻辑 |
| 0.6 WebSocket 双向通信 | ⚙️ Rust + 🤖 AI | demo | Tauri ↔ Python 双向消息 |
| 0.7 Python 打包验证 | 📦 DevOps | 打包产物 | cx_Freeze 打包成功，启动 < 10s |
| 0.8 Sidecar 生命周期 | ⚙️ Rust | demo | 启动/停止/崩溃重启 |
| 0.9 皮卡丘素材收集 | 🎨 美术 | 素材文件夹 | idle/walk/happy/think/sleep 5 组帧 |

---

## Phase 1：MVP — 能动能聊（2-3 周）

### 🎨 美术任务

| ID | 任务 | 规格 | 交付物 |
|----|------|------|--------|
| A1.1 | 皮卡丘 idle 动画 | 64×64px, 6-8 帧, 透明 PNG | `sprites/idle_*.png` |
| A1.2 | 皮卡丘 walk 动画 | 64×64px, 8 帧, 左右各一组 | `sprites/walk_*.png` |
| A1.3 | 皮卡丘 happy 动画 | 64×64px, 6 帧, 蹦跳 | `sprites/happy_*.png` |
| A1.4 | 皮卡丘 thinking 动画 | 64×64px, 4 帧, 歪头+问号 | `sprites/think_*.png` |
| A1.5 | 皮卡丘 speaking 动画 | 64×64px, 4 帧, 嘴巴张合 | `sprites/speak_*.png` |
| A1.6 | 皮卡丘 confused 动画 | 64×64px, 4 帧, 转圈+晕 | `sprites/confused_*.png` |
| A1.7 | 皮卡丘 sleepy 动画 | 64×64px, 4 帧, 打哈欠+Zzz | `sprites/sleep_*.png` |
| A1.8 | 蛋孵化动画 | 64×64px, 12 帧, 蛋裂开→皮卡丘出现 | `sprites/hatch_*.png` |
| A1.9 | 对话气泡 UI | 9-patch 或 SVG, 白底圆角 | `ui/bubble.svg` |
| A1.10 | 输入框 UI | Spotlight 风格, 毛玻璃背景 | `ui/command_palette.svg` |
| A1.11 | 应用图标 | 512×512 + 各尺寸, 精灵球风格 | `icons/` |

**美术规格说明**：
- 所有帧动画统一 64×64px（2x 为 128×128），透明背景 PNG
- 帧率 12fps（每帧约 83ms）
- 调色板统一：皮卡丘黄 `#F5D442`、腮红 `#E85D75`、眼睛 `#2D2D2D`
- 后期可升级为 Lottie JSON 或 Live2D

### 🖥️ 前端任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| F1.1 | Tauri v2 项目脚手架 | 无 | 可运行的空项目 |
| F1.2 | 透明窗口 + 无边框配置 | F1.1 | `tauri.conf.json` |
| F1.3 | Pet.tsx 角色组件 | A1.1 | 能显示 idle 动画的角色 |
| F1.4 | AnimationEngine.ts | A1.1-A1.7 | requestAnimationFrame 驱动的帧动画 |
| F1.5 | StateMachine.ts | F1.4 | idle↔walk↔think↔speak↔happy↔sleep 状态切换 |
| F1.6 | useDrag.ts 拖拽 Hook | F1.3 | 拖拽角色移动 |
| F1.7 | 点击穿透逻辑 | F1.3 | 角色区域可点击，透明区域穿透 |
| F1.8 | ChatBubble.tsx | A1.9 | 增量流式气泡（已有设计） |
| F1.9 | CommandPalette.tsx | A1.10 | ⌘+Shift+D 弹出输入框 |
| F1.10 | useAgent.ts Hook | R1.3 | WebSocket 连接 + 消息收发 + 重连 |
| F1.11 | 蛋孵化首次启动流程 | A1.8 | 首次打开 → 蛋动画 → 取名字 → Dudu 出现 |
| F1.12 | 点击角色反应 | F1.5 | 点击 → 随机播放 happy/歪头/打招呼 |

### ⚙️ Rust 后端任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| R1.1 | main.rs 入口 + NSPanel 初始化 | Phase 0.4 | 窗口正确创建为 NSPanel |
| R1.2 | pet_window.rs 窗口管理 | R1.1 | 穿透/置顶/全空间可见 |
| R1.3 | agent_bridge.rs WebSocket 客户端 | Phase 0.6 | 连接 Python Agent + token 认证 |
| R1.4 | 断线重连逻辑 | R1.3 | 3 次重试 + 指数退避 + 前端通知 |
| R1.5 | Python sidecar 进程管理 | Phase 0.8 | 启动/停止/崩溃检测/重启 |
| R1.6 | hotkeys.rs 全局快捷键 | 无 | ⌘+Shift+D 注册 |
| R1.7 | tray.rs 系统托盘 | 无 | 显示/隐藏/退出 |
| R1.8 | Tauri Command 桥接 | R1.3 | 前端 invoke → Rust → Agent 消息转发 |

### 🤖 AI/Agent 任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| G1.1 | agent/main.py WebSocket Server | Phase 0.6 | 启动监听 :8765 + token 认证 |
| G1.2 | AIAgent 嵌入 + 线程安全队列 | G1.1 | 回调 → 队列 → WebSocket 发送 |
| G1.3 | SOUL.md 性格定义 | 无 | 皮卡丘风格的性格提示词 |
| G1.4 | 情绪推断逻辑 | G1.2 | 对话内容 → emotion 消息 |
| G1.5 | 基础工具集配置 | 无 | terminal + file + web_search 启用 |
| G1.6 | pet_bridge.py 宠物工具 | G1.2 | pet_emotion / pet_action 工具 |
| G1.7 | 点击反应 prompt | G1.3 | 用户点击时的随机回复模板 |

---

## Phase 2：性格养成 + 成长系统（2-3 周）

### 🎨 美术任务

| ID | 任务 | 规格 | 交付物 |
|----|------|------|--------|
| A2.1 | 空闲行为动画：追蝴蝶 | 64×64, 8 帧 | `sprites/chase_butterfly_*.png` |
| A2.2 | 空闲行为动画：打瞌睡 | 64×64, 6 帧 | `sprites/nap_*.png` |
| A2.3 | 空闲行为动画：坐 Dock 晃脚 | 64×64, 6 帧 | `sprites/sit_dock_*.png` |
| A2.4 | 空闲行为动画：自言自语 | 64×64, 4 帧 | `sprites/mumble_*.png` |
| A2.5 | 升级特效动画 | 128×128, 12 帧, 光效+星星 | `sprites/level_up_*.png` |
| A2.6 | 成长面板 UI | 技能树/等级条/性格雷达图 | `ui/growth_panel/` |
| A2.7 | 蝴蝶 Sprite | 16×16, 4 帧 | `sprites/butterfly_*.png` |
| A2.8 | 表情气泡图标 | ❤️💢💤❓❗💡 各 24×24 | `ui/emotion_icons/` |

### 🖥️ 前端任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| F2.1 | GrowthSystem.ts | 无 | 经验值计算 + 等级判定 + 本地存储 |
| F2.2 | PersonalitySystem.ts | 无 | 互动统计 → 性格维度计算 |
| F2.3 | GrowthPanel.tsx | A2.6 | 等级条 + 技能卡片 + 性格雷达图 |
| F2.4 | IdleBehavior.ts | A2.1-A2.4 | 空闲行为随机触发 + 路径规划 |
| F2.5 | 鼠标追踪 | F1.3 | Dudu 眼睛/头部朝向鼠标 |
| F2.6 | Dock 栏交互 | A2.3 | 检测 Dock 位置，Dudu 坐上去 |
| F2.7 | 升级动画播放 | A2.5, F2.1 | 升级时全屏特效 |
| F2.8 | 表情气泡 | A2.8 | 头顶冒出 ❤️💤❓ 等小图标 |

### 🤖 AI/Agent 任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| G2.1 | personality.py 性格引擎 | 无 | 互动数据 → 性格维度 → System Prompt 动态注入 |
| G2.2 | growth.py 成长引擎 | 无 | 经验值事件处理 + 等级计算 |
| G2.3 | MEMORY.md 持久记忆 | 无 | Hermes 内置记忆系统配置 |
| G2.4 | USER.md 用户画像 | 无 | 自动记录用户习惯/喜好 |
| G2.5 | Cron 主动行为 | G2.1 | 早上打招呼 / 提醒休息 / 深夜关怀 |
| G2.6 | 性格影响回复风格 | G2.1 | 话多/粘人/傲娇等不同 prompt 模板 |
| G2.7 | 记忆引用 | G2.3, G2.4 | "昨天你说想学 Rust" 类引用 |

---

## Phase 3：轻度效率 + "跑过去指"（2-3 周）

### 🎨 美术任务

| ID | 任务 | 规格 | 交付物 |
|----|------|------|--------|
| A3.1 | 跑步动画（快跑） | 64×64, 6 帧 | `sprites/run_*.png` |
| A3.2 | 指向动画（伸爪子） | 64×64, 4 帧 | `sprites/point_*.png` |
| A3.3 | 翻书/搜索动画 | 64×64, 6 帧 | `sprites/search_*.png` |
| A3.4 | 学会新技能动画 | 64×64, 8 帧, 灯泡亮起 | `sprites/learned_*.png` |
| A3.5 | 技能卡片 UI | 卡片模板 + 图标 | `ui/skill_card.svg` |
| A3.6 | 高亮指示器 | 箭头/光圈动画 | `ui/pointer_highlight/` |

### 🖥️ 前端任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| F3.1 | 角色移动到目标窗口 | A3.1 | 平滑移动动画（贝塞尔曲线） |
| F3.2 | 窗口位置检测 | 无 | Accessibility API 获取窗口坐标 |
| F3.3 | 高亮指示器组件 | A3.6 | 在目标位置显示箭头/光圈 |
| F3.4 | "跑过去指"完整流程 | F3.1-F3.3, A3.2 | 搜索→跑过去→指→解释 |
| F3.5 | 技能面板 UI | A3.5 | 已学技能列表 + 快捷触发 |

### ⚙️ Rust 后端任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| R3.1 | Accessibility API 桥接 | 无 | 获取任意窗口位置/大小 |
| R3.2 | 窗口信息 Tauri Command | R3.1 | 前端可调用获取窗口坐标 |

### 🤖 AI/Agent 任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| G3.1 | Hermes Skill 系统启用 | 无 | 技能学习 + 持久化 |
| G3.2 | 预置技能包 | G3.1 | 打开应用/搜索文件/控制音乐 |
| G3.3 | control_software 路由工具 | 无 | AppleScript(5s超时) → CLI → 降级 |
| G3.4 | 搜索+定位工具 | 无 | 搜索 → 返回结果 + 窗口位置信息 |
| G3.5 | 技能学习触发 | G3.1 | 新操作 → 自动创建技能 → 通知前端 |
| G3.6 | 插件接口定义 | 无 | 社区工具插件规范文档 |

---

## Phase 4：语音交互 + 社区化（3-4 周）

### 🎨 美术任务

| ID | 任务 | 规格 | 交付物 |
|----|------|------|--------|
| A4.1 | 听模式动画（竖耳朵） | 64×64, 4 帧 | `sprites/listen_*.png` |
| A4.2 | 说话嘴型动画（精细版） | 64×64, 6 帧, 多种嘴型 | `sprites/talk_*.png` |
| A4.3 | 社区皮肤模板 | 文档 + PSD/Figma 模板 | `templates/skin_template` |
| A4.4 | 2-3 套备选皮肤 | 猫/狗/龙 | `skins/` |

### 🖥️ 前端任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| F4.1 | 语音输入 UI | A4.1 | 按住说话 + 波形显示 |
| F4.2 | 语音输出同步嘴型 | A4.2 | TTS 播放时同步嘴巴动画 |
| F4.3 | 皮肤加载系统 | A4.3 | 动态加载社区皮肤包 |
| F4.4 | 设置面板完善 | 无 | 模型配置/皮肤选择/语音风格 |

### ⚙️ Rust 后端任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| R4.1 | macOS 音频权限请求 | 无 | 麦克风权限引导 |
| R4.2 | 音频流桥接 | R4.1 | 麦克风 → Agent 音频流 |

### 🤖 AI/Agent 任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| G4.1 | STT 集成 | 无 | Whisper / macOS SFSpeechRecognizer |
| G4.2 | TTS 集成 | 无 | macOS say / 第三方 TTS API |
| G4.3 | 语音风格配置 | G4.2 | cute / cool / calm 可选 |
| G4.4 | 多模型适配 | 无 | Anthropic/OpenAI/Ollama/自定义 endpoint |
| G4.5 | config.yaml 加载 | G4.4 | 用户配置文件解析 + 热重载 |

### 🔊 音频任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| S4.1 | 音效设计：点击反馈 | 无 | `sounds/click.wav` |
| S4.2 | 音效设计：升级 | 无 | `sounds/level_up.wav` |
| S4.3 | 音效设计：学会技能 | 无 | `sounds/skill_learned.wav` |
| S4.4 | 音效设计：打招呼 | 无 | `sounds/greeting.wav` |
| S4.5 | 音效设计：出错 | 无 | `sounds/error.wav` |
| S4.6 | 背景音：空闲时轻哼 | 无 | `sounds/idle_hum.wav` |

---

## Phase 5：打磨 + 分发（1-2 周）

### 🎨 美术任务

| ID | 任务 | 规格 | 交付物 |
|----|------|------|--------|
| A5.1 | ⚠️ 原创角色设计 | 替换皮卡丘，保留风格 | 全套原创 Sprite |
| A5.2 | 首次启动引导 UI | 3-5 步引导页 | `ui/onboarding/` |
| A5.3 | DMG 安装背景图 | 600×400 | `installer_bg.png` |
| A5.4 | 官网/README 宣传图 | 1200×630 OG Image | `promo/` |

### 🖥️ 前端任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| F5.1 | 首次启动引导流程 | A5.2 | 权限授权→模型配置→取名→孵化 |
| F5.2 | 全屏模式自动隐藏 | 无 | 检测全屏 → 缩小/隐藏 |
| F5.3 | 演示模式 | 无 | 快捷键完全隐藏 |
| F5.4 | 性能优化 | 无 | 空闲时 CPU < 2%, 内存 < 80MB |

### ⚙️ Rust 后端任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| R5.1 | 开机自启动 | 无 | macOS Login Items |
| R5.2 | 自动更新 | 无 | Tauri Updater 插件 |
| R5.3 | API Key 安全存储 | 无 | macOS Keychain 集成 |

### 📦 DevOps 任务

| ID | 任务 | 依赖 | 交付物 |
|----|------|------|--------|
| D5.1 | Tauri DMG 打包 | 全部 | 可安装的 .dmg |
| D5.2 | Python Agent cx_Freeze 打包 | 全部 | 打包后的 Agent 二进制 |
| D5.3 | GitHub Actions CI/CD | 无 | 自动构建 + Release |
| D5.4 | README + 贡献指南 | 无 | 开源文档 |
| D5.5 | 社区皮肤包规范文档 | 无 | CONTRIBUTING.md |

---

## 任务统计

| Phase | 🎨 美术 | 🖥️ 前端 | ⚙️ Rust | 🤖 AI | 🔊 音频 | 📦 DevOps | 合计 |
|-------|--------|---------|---------|-------|--------|----------|------|
| 0 | 1 | 2 | 3 | 2 | 0 | 1 | 9 |
| 1 | 11 | 12 | 8 | 7 | 0 | 0 | 38 |
| 2 | 8 | 8 | 0 | 7 | 0 | 0 | 23 |
| 3 | 6 | 5 | 2 | 6 | 0 | 0 | 19 |
| 4 | 4 | 4 | 2 | 5 | 6 | 0 | 21 |
| 5 | 4 | 4 | 3 | 0 | 0 | 5 | 16 |
| **合计** | **34** | **35** | **18** | **27** | **6** | **6** | **126** |

## 关键依赖链

```
美术 A1.1-A1.8 ──→ 前端 F1.3-F1.5（角色动画必须先有素材）
                      ↓
Rust R1.1-R1.5 ──→ 前端 F1.10（WebSocket 必须先通）
                      ↓
AI G1.1-G1.3 ────→ 前端 F1.8（Agent 必须能回消息）
                      ↓
                   Phase 1 完成
                      ↓
              Phase 2/3 可并行启动
              （美术做 Phase 2 素材，AI 做 Phase 3 技能系统）
```

## 并行开发建议

Phase 1 中可以并行的工作流：

```
Week 1:
  🎨 美术：画 idle/walk/happy 帧动画
  ⚙️ Rust：NSPanel + WebSocket + sidecar
  🤖 AI：WebSocket Server + SOUL.md

Week 2:
  🎨 美术：画剩余动画 + 蛋孵化 + UI
  🖥️ 前端：Pet.tsx + AnimationEngine + StateMachine（用美术 Week 1 交付的素材）
  🤖 AI：情绪推断 + 工具集 + 点击反应

Week 3:
  🖥️ 前端：ChatBubble + CommandPalette + 孵化流程 + 联调
  ⚙️ Rust：快捷键 + 托盘 + 联调
  全员：端到端测试
```
