# Dudu 系统架构详细设计

> **产品定位**：情感陪伴型 AI 桌面宠物，主打可玩性和持续成长。
> 详见 [product-vision.md](product-vision.md)。

## 1. 进程模型

Dudu 由两个进程组成：

```
┌──────────────────────────────┐     ┌──────────────────────────────┐
│     Tauri 主进程 (Rust)       │     │    Agent 进程 (Python)        │
│                              │     │                              │
│  ┌────────────────────────┐  │     │  ┌────────────────────────┐  │
│  │ 窗口管理               │  │     │  │ AIAgent 对话循环        │  │
│  │ - 透明窗口              │  │     │  │ - 消息收发              │  │
│  │ - 置顶/穿透             │  │     │  │ - 工具调用分发           │  │
│  │ - 系统托盘              │  │     │  │ - 上下文压缩            │  │
│  │                        │  │     │  │                        │  │
│  ├────────────────────────┤  │     │  ├────────────────────────┤  │
│  │ WebView (前端)          │  │     │  │ 工具注册表 Registry     │  │
│  │ - 角色动画渲染          │  │     │  │ - terminal 工具         │  │
│  │ - 对话气泡 UI           │  │     │  │ - file 工具            │  │
│  │ - 状态指示器            │  │     │  │ - web 搜索工具          │  │
│  │ - 用户输入              │  │     │  │ - MCP 外部工具          │  │
│  └────────────────────────┘  │     │  └────────────────────────┘  │
│                              │     │                              │
│  ┌────────────────────────┐  │     │  ┌────────────────────────┐  │
│  │ Tauri Sidecar 管理      │  │     │  │ 持久化层               │  │
│  │ - 启动/停止 Agent 进程   │  │     │  │ - SessionDB (SQLite)   │  │
│  │ - 健康检查              │  │     │  │ - MEMORY.md / USER.md  │  │
│  │ - 崩溃重启              │  │     │  │ - Skills 目录          │  │
│  └────────────────────────┘  │     │  └────────────────────────┘  │
└──────────┬───────────────────┘     └──────────┬───────────────────┘
           │                                     │
           └─────── WebSocket :8765 (token 认证) ──┘
```

> ⚠️ **2026-04 联网验证更新**：窗口层需使用 `tauri-nspanel` 将 NSWindow 转为 NSPanel，
> 以解决 macOS Stage Manager / 全屏 Space 下 `visibleOnAllWorkspaces` 不生效的问题。
> 详见 [tauri-desktop-pet.md](tauri-desktop-pet.md) 第 2.1 节。

### 为什么是双进程而不是单进程？

1. **Hermes-Agent 是纯 Python**，Tauri 后端是 Rust，无法直接调用
2. **Python 有 GIL**，Agent 循环是阻塞的，必须独立进程
3. **解耦**：Agent 崩溃不影响 UI，UI 崩溃不丢失对话状态
4. **热更新**：可以单独重启 Agent 不重启动画

### 进程间通信协议 (WebSocket)

消息格式统一为 JSON：

```json
{
  "version": "v1",
  "type": "user_message",
  "content": "帮我打开 Safari 访问 github.com",
  "timestamp": 1713888000
}
```

```json
{
  "version": "v1",
  "type": "agent_stream_delta",
  "content": "好的，马上帮你打开",
  "timestamp": 1713888001
}
```

```json
{
  "version": "v1",
  "type": "agent_status",
  "status": "thinking",
  "detail": "calling tool: terminal"
}
```

```json
{
  "version": "v1",
  "type": "agent_tool_call",
  "tool": "terminal",
  "args": {"command": "osascript -e 'tell application \"Safari\" to open location \"https://github.com\"'"},
  "result": "success"
}
```

```json
{
  "version": "v1",
  "type": "agent_response",
  "content": "已经帮你打开 Safari 并访问 github.com 了喵~",
  "timestamp": 1713888003
}
```

```json
{
  "version": "v1",
  "type": "pet_emotion",
  "emotion": "happy"
}
```

完整消息类型：

> 所有消息必须包含 `"version": "v1"` 字段，用于后续协议升级兼容。

| type | 方向 | 说明 |
|------|------|------|
| `user_message` | UI → Agent | 用户输入的文本 |
| `user_voice` | UI → Agent | 语音识别后的文本 |
| `user_click` | UI → Agent | 用户点击了宠物 |
| `agent_stream_delta` | Agent → UI | 流式输出增量文字 |
| `agent_response` | Agent → UI | 最终完整回复 |
| `agent_status` | Agent → UI | 状态变更（thinking/working/speaking） |
| `agent_tool_call` | Agent → UI | 工具调用过程（用于动画） |
| `emotion` | Agent → UI | 情绪状态，UI 自行映射到动画 |
| `agent_error` | Agent → UI | 错误信息 |
| `ping` / `pong` | 双向 | 心跳 |
| `reconnect` | UI → Agent | 断线重连请求，携带上次 session_id |
| `shutdown` | UI → Agent | 关闭 Agent 进程 |

> ⚠️ 原方案中 `agent_emotion` 和 `pet_emotion` 语义重叠，已合并为 `emotion`。
> Agent 负责推断情绪，UI 负责映射到具体动画状态。

## 2. 目录结构设计

```
dudu/
├── src-tauri/                  # Tauri Rust 后端
│   ├── Cargo.toml
│   ├── tauri.conf.json         # 透明窗口配置
│   ├── src/
│   │   ├── main.rs             # 入口 + NSPanel 初始化
│   │   ├── agent_bridge.rs     # WebSocket 客户端（token 认证）
│   │   ├── pet_window.rs       # 窗口管理（穿透、置顶、拖拽）
│   │   ├── tray.rs             # 系统托盘
│   │   └── hotkeys.rs          # 全局快捷键（⌘+Shift+D）
│   └── icons/
│
├── src/                        # React 前端
│   ├── App.tsx
│   ├── main.tsx
│   ├── components/
│   │   ├── Pet.tsx             # 宠物角色组件
│   │   ├── ChatBubble.tsx      # 对话气泡（增量流式）
│   │   ├── CommandPalette.tsx   # Spotlight 风格输入框
│   │   ├── GrowthPanel.tsx     # 成长面板（等级、技能树）
│   │   ├── StatusIndicator.tsx  # 状态指示（思考中...）
│   │   └── Settings.tsx        # 设置面板
│   ├── animations/
│   │   ├── sprites/            # 帧动画资源
│   │   ├── AnimationEngine.ts  # 动画引擎（requestAnimationFrame）
│   │   └── StateMachine.ts     # 动画状态机
│   ├── systems/
│   │   ├── GrowthSystem.ts     # 经验值、等级、进化
│   │   ├── PersonalitySystem.ts # 性格维度计算
│   │   └── IdleBehavior.ts     # 空闲行为（走动、追蝴蝶、打瞌睡）
│   ├── hooks/
│   │   ├── useAgent.ts         # WebSocket 连接管理
│   │   ├── useDrag.ts          # 拖拽宠物
│   │   └── useGrowth.ts       # 成长数据管理
│   └── styles/
│       └── global.css
│
├── agent/                      # Python Agent
│   ├── main.py                 # Agent 入口 + WebSocket Server（token 认证）
│   ├── pet_bridge.py           # 自定义工具：宠物表情控制
│   ├── personality.py          # SOUL.md 加载、性格管理
│   ├── growth.py               # 经验值计算、等级判定
│   └── requirements.txt
│
├── config/                     # 用户配置
│   └── default.yaml            # 默认配置模板
│
├── docs/                       # 调研文档
├── assets/                     # 角色素材
│   └── sprites/
└── README.md
```

## 3. 核心数据流

### 3a. 用户聊天流程

```
用户输入文字
    → WebView 捕获输入
    → Tauri invoke 发送到 Rust
    → Rust WebSocket 客户端转发到 Python Agent
    → Agent 构建 messages，调用 LLM API
    → LLM 流式返回
    → Agent 通过 WebSocket 发送 stream_delta
    → Rust 转发到 WebView
    → 前端逐字显示在气泡中，同时播放说话动画
    → LLM 返回 stop → Agent 发送 agent_response
    → 前端完成气泡显示
```

### 3b. 工具调用流程

```
LLM 返回 tool_calls
    → Agent 设置状态为 "working"
    → Agent 通过 WebSocket 发送 agent_status(working) + agent_tool_call
    → 前端播放"工作"动画（敲键盘等）
    → Agent 执行工具（如 terminal 命令）
    → 工具返回结果
    → Agent 继续循环，可能再次调用工具或给出最终回答
```

### 3c. 主动行为流程

```
Cron 定时器触发
    → Agent 构造合成消息（如 "提醒用户该喝水了"）
    → Agent 通过 WebSocket 发送 agent_response
    → 前端显示气泡 + 播放动画
    → 用户点击宠物或回复后进入正常对话
```

## 4. WebSocket 安全认证（2026-04 新增）

localhost 端口任何本地进程都能连接，必须加认证机制：

```
启动流程：
1. Tauri (Rust) 启动时生成随机 token: uuid::Uuid::new_v4()
2. 通过 sidecar 启动参数传给 Python Agent: --auth-token <token>
3. Python WebSocket Server 在握手时验证 token
4. 后续消息不需要重复携带 token（连接级认证）
```

```python
# Python 侧验证
async def handler(websocket, path):
    # 第一条消息必须是认证
    auth_msg = await asyncio.wait_for(websocket.recv(), timeout=5)
    data = json.loads(auth_msg)
    if data.get("type") != "auth" or data.get("token") != EXPECTED_TOKEN:
        await websocket.close(4001, "Unauthorized")
        return
    # 认证通过，进入正常消息循环
    ...
```

## 5. 断线重连策略（2026-04 新增）

```
Agent 进程崩溃 / WebSocket 断开：
1. Rust 侧检测到连接断开
2. 前端显示"嘟嘟睡着了..."动画
3. Rust 侧尝试重启 Python sidecar（最多 3 次，间隔 2s/4s/8s）
4. 重启成功后发送 reconnect 消息，携带 session_id
5. Agent 从 SQLite 恢复上下文
6. 前端显示"嘟嘟醒来了！"动画

用户正在对话中断开：
1. 前端缓存未发送的消息到 localStorage
2. 重连后自动重发
3. 如果 3 次重启都失败，显示"嘟嘟需要休息一下"+ 手动重启按钮
```

## 6. 关键设计决策

| 决策 | 选择 | 理由 |
|------|------|------|
| UI 框架 | Tauri v2 (不用 Electron) | 5MB vs 150MB，30MB 内存 vs 150MB |
| Agent 方案 | 直接嵌入 Hermes AIAgent (不用 Gateway) | MVP 够用，避免过度架构 |
| 窗口类型 | NSPanel (tauri-nspanel) | 解决 Stage Manager / 全屏 Space 兼容性 |
| 进程通信 | WebSocket localhost + token 认证 | 简单可靠，防止未授权连接 |
| 动画方案 | Sprite Sheet 优先 | 最简单，MVP 够用，后期可升级 Lottie |
| 软件控制 | AppleScript 优先（加超时降级） | macOS 原生，但需防 Tahoe 超时 |
| 记忆系统 | Hermes 内置 MEMORY.md + SQLite | 不用自建，Hermes 已完善 |
| 模型选择 | Claude Sonnet | 性价比最优，支持工具调用 |
| Python 打包 | cx_Freeze（目录模式）优先 | 启动快于 PyInstaller onefile |
