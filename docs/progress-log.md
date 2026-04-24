# Dudu 开发进展日志

> 记录实际做到哪儿、踩了哪些坑、每版关键决策。**只记录已落地的事实，不记规划**（规划看 `development-phases.md`）。

---

## 当前状态：Phase 0 + Phase 1 初版 MVP 已可运行

可以做的事：

- ✅ 桌面透明置顶窗口（NSPanel，Stage Manager 友好）
- ✅ 一只高质量皮卡丘在桌面上自己走来走去
- ✅ 5 种姿势（idle / walk / happy / thinking / speaking / sleepy）+ 每种姿势独立 CSS 动画
- ✅ 窗口点击穿透 + 鼠标悬停到角色才交互
- ✅ 拖拽移动
- ✅ 单击打招呼 + 经验值系统（`useGrowth`）
- ✅ 孵蛋序列（全新安装时的命名流程）
- ✅ Spotlight 风格命令面板（⌘ + Shift + D）
- ✅ 流式对话气泡
- ✅ Python Agent ↔ Tauri WebSocket 通信（带 token 认证、心跳、断线重连）
- ✅ Mock LLM（可插拔，后续接真实模型）

尚未实现：

- ⏳ 真实 LLM 接入（当前是 Mock）
- ⏳ 软件控制（AppleScript / MCP / 浏览器自动化）
- ⏳ 技能学习 / 长期记忆
- ⏳ 语音（TTS / ASR）
- ⏳ 打包成 .dmg 分发

---

## 版本时间线

### v0.1 — 骨架搭起来（2026-04 早期）

- Tauri v2 + React + TypeScript 项目初始化
- `tauri-nspanel` 集成，解决 macOS 始终置顶 + 多 Space 可见
- Python Agent 用 `websockets` 起了个 WS server，实现 auth / heartbeat / user_message / agent_response 四类消息
- 前端用 `useAgent` hook 管理连接

**踩坑**：

- Tauri bundle 后的 DMG 透明失效 → 用 `panel.set_opaque(false)` + `set_has_shadow(false)` 强制
- AppleScript 在 Tahoe 上偶发阻塞 → 加 5s 超时降级策略
- `pkill` 过滤不严差点误杀系统进程 → 统一用 `ps -ef | grep -E | awk | xargs kill` 精确匹配

### v0.2 — 角色 PNG 化 + 自主漫游（2026-04 中期）

**背景**：最初用 Pillow 画 64×64 像素皮卡丘，结果像"猫头"。改用 AI 生图。

- ✅ 用 **GPT-image 2** 生成 5 套 Pikachu 姿势（纯 magenta 底）
- ✅ 写 `agent/process_pikachu.py`：chroma key 抠底 + 去粉边 + 裁剪居中 → 512×512 透明 PNG
- ✅ 重写 `DuduCharacter` 组件：5 张 PNG 常驻 DOM，cross-fade 切换，每个 state 独立 CSS 动画
- ✅ 新增 `useScreenSize` 查询当前显示器尺寸
- ✅ 新增 `useWander`：按权重随机挑行为（idle / walk / happy / yawn / pondering / short_step），自主在桌面漫游
- ✅ 拖拽 / hover / agent 忙时自动暂停漫游

**CSS 活感**：

每种 state 一条独立 keyframes，所有关键帧都显式写 `transform`：

- `idle` — 3.6s 周期轻呼吸
- `walk` — 0.52s 周期上下弹 + 倾斜
- `happy` — 0.65s 周期跳跃 + 旋转
- `thinking` — 2.4s 周期缓慢摇头
- `speaking` — 0.7s 节奏点头
- `sleepy` — 4.8s 深呼吸

### v0.3 — 抖动修复（2026-04-24）

**问题**：移动开始和结束时窗口会"闪一下"。

**根因分析**（三层叠加）：

1. **Scale factor 量化**：`syncPosition` 读 physical 位置 ÷ scale → round 到 logical；`setPosition` 再 logical → physical。如果物理坐标是奇数（例 451），451 / 2 = 225.5 → round 226 → 下帧 setPosition(226) → physical 452。**每次开始都跳 1 物理像素**。

2. **`await` 污染帧时序**：原 `setPosition` 是 async，rAF 循环里 `await` 它，IPC 延迟（10–50ms 随机）直接决定下帧何时发。60Hz 显示 + 25fps 位置更新 + 延迟抖动 → 视觉上"一停一停"。

3. **每帧重新 `import()` + `getCurrentWindow()`**：虽然 ES 模块有缓存，每帧 new 一个 window proxy 仍有开销，60fps 下累积可见。

**修法**：

| 项目 | 前 | 后 |
|---|---|---|
| 位置坐标系 | 逻辑像素 | **物理像素**全程，绕过 scale factor 舍入 |
| API 坐标类 | `LogicalPosition` | **`PhysicalPosition`** |
| `setPosition` | `async` + 内部 `await` | **同步函数**，`.catch(()=>{})` 挂 Promise |
| Tauri API | 每帧 `import` + `getCurrentWindow` | **`tauriRef` 缓存**，一次加载 |
| 帧率 | 25fps throttle | **60fps（每 rAF）**，fire-and-forget |
| 走路速度 | 90 逻辑 px/s | **260 物理 px/s** |
| Idle 期间 | ±1.5px 微漂 | **窗口完全静止**（活感交给 CSS）|
| CSS 动画 | 多条 transform 叠加 | **每 state 只一条**，所有 keyframe 显式 transform |
| 状态 cross-fade | 0.25s ease | **0.08s linear**（减少双图叠影）|

**分层原则**（重要）：

- **Window 层** 只管"从 A 平滑走到 B"，纯直线 + ease-in-out，不做任何垂直摆动
- **CSS 层** 只管"角色自身活感"，呼吸 / 脚步弹跳 / 点头都在 img 上做

两层互不打架，才是正确分工。

---

## 代码位置速查

### 前端（Tauri / React）

```
dudu/app/
├── public/pikachu/                 # 5 张高清皮卡丘 PNG
├── src/
│   ├── App.tsx                     # 主容器，协调 agent / drag / wander
│   ├── components/
│   │   ├── Pet.tsx                 # 宠物容器
│   │   ├── DuduCharacter.tsx       # 角色 = 5 张 PNG cross-fade
│   │   ├── DuduCharacter.css       # 角色 CSS 动画（每 state 独立 keyframes）
│   │   ├── ChatBubble.tsx          # 流式对话气泡
│   │   ├── CommandPalette.tsx      # ⌘ + Shift + D Spotlight 面板
│   │   └── HatchSequence.tsx       # 孵蛋序列
│   └── hooks/
│       ├── useAgent.ts             # WebSocket 连接 + 事件流
│       ├── useDrag.ts              # 拖拽 + 鼠标穿透管理
│       ├── useGrowth.ts            # 经验值 / 等级
│       ├── useScreenSize.ts        # 显示器尺寸（物理像素）
│       └── useWander.ts            # 自主漫游 + 行为调度
└── src-tauri/
    ├── src/lib.rs                  # Rust 入口，NSPanel 初始化
    ├── src/agent_bridge.rs         # WS client → 前端事件
    ├── src/sidecar.rs              # Python Agent 子进程管理
    └── capabilities/default.json   # 窗口权限白名单
```

### Agent（Python）

```
dudu/agent/
├── main.py                         # WS server 入口
├── protocol.py                     # 消息协议 v1
├── mock_llm.py                     # 当前用的 Mock LLM
├── soul.py / SOUL.md               # 性格系统
├── process_pikachu.py              # 角色 PNG 处理脚本
└── pyproject.toml                  # uv 管理
```

---

## 关键决策回顾

| 决策 | 为什么 |
|---|---|
| **用 PNG 不用 SVG** | AI 生图质量远超手搓 SVG；SVG 写不出 Pokemon 官图那种笔触 |
| **用 PhysicalPosition 不用 LogicalPosition** | 绕过 scale factor 舍入导致的 1px 跳动 |
| **Window 移动 + CSS 动画分层** | 两层叠 transform 会互相打架，分清职责才不抖 |
| **60fps fire-and-forget 不 await** | IPC 延迟不稳定，await 会污染帧时序 |
| **tauri-nspanel 而不是普通 Window** | Tauri Window 在 macOS Stage Manager / 全屏 Space 下会消失 |
| **cx_Freeze 而不是 PyInstaller** | cx_Freeze 目录模式启动比 PyInstaller onefile 快 3–5 倍 |
| **Mock LLM 先跑通** | 先把链路、UI、交互全调通，再接真实模型成本低 |

---

## 最近一次验证的运行情况

- **OS**: macOS Tahoe 26.4.1 (Apple Silicon)
- **显示器**: Retina 2x scale
- **Agent**: `ws://localhost:8765`, token `dev_token_dudu`, 稳定监听
- **Tauri**: 编译 ~8s（增量），冷启动 ~10min（首次）
- **帧率**: 移动期间稳定 60fps，IPC 延迟均值 ~8ms
- **内存**: Tauri ~180MB，Python Agent ~45MB

---

## 下一步（按优先级）

1. **真实 LLM 接入** —— OpenAI / Anthropic / Ollama 三选一，用户可配置
2. **语音模块** —— macOS 系统 TTS + Whisper.cpp 本地 ASR
3. **L1 软件控制** —— AppleScript 打开浏览器、发消息，带 5s 超时降级
4. **技能学习** —— Hermes-Agent 的 skill memory 接入
5. **打包 .dmg** —— cx_Freeze + Tauri bundle，全套签名

详见 [development-phases.md](development-phases.md)。
