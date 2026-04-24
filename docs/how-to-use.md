# 如何运行 Dudu（开发 / 日常使用）

本文档给**开发或体验当前 MVP 版本**的同学用。生产打包（.dmg）的说明等后续 Phase 打包完成后再补。

---

## 目录

1. [前置依赖](#前置依赖)
2. [首次启动（一次性）](#首次启动一次性)
3. [日常启动](#日常启动)
4. [停止服务](#停止服务)
5. [与 Dudu 互动](#与-dudu-互动)
6. [常用调试命令](#常用调试命令)
7. [重新生成角色 PNG](#重新生成角色-png)
8. [常见问题](#常见问题)

---

## 前置依赖

首次使用前确保以下工具安装就绪。没装的按各自官方文档走即可。

| 工具 | 版本要求 | 作用 |
|---|---|---|
| macOS | 13+ （当前在 Tahoe 26.4.1 验证）| 系统 |
| Rust | 1.80+ | Tauri 编译 |
| Tauri CLI | 2.x | 前端 bundler |
| Node.js | 20+ | 前端构建 |
| npm | 10+ | 前端依赖 |
| Python | 3.11+ | Agent 运行时 |
| [uv](https://github.com/astral-sh/uv) | 0.4+ | Python 环境管理 |

在仓库根目录执行快速体检：

```bash
rustc --version && cargo tauri --version && node -v && npm -v
uv --version && python3 --version
```

---

## 首次启动（一次性）

### 1. 安装前端依赖

```bash
cd dudu/app
npm install
```

### 2. 同步 Python 虚拟环境

```bash
cd dudu/agent
uv sync
```

这会在 `dudu/agent/.venv/` 下创建独立的 Python 环境，装好 `websockets` 等依赖。

---

## 日常启动

**Dudu 需要两个进程同时跑**：Python Agent（大脑）+ Tauri 桌面应用（身体）。

开两个终端，顺序启动：

### 终端 1：Python Agent

```bash
cd dudu/agent
uv run python main.py --auth-token dev_token_dudu
```

启动成功会打印：

```
[agent] 启动 ws://localhost:8765
[agent] TOKEN=dev_token_dudu
AGENT_READY
```

> `--auth-token` 可以换任何字符串，但前端当前写死为 `dev_token_dudu`，保持一致即可。

### 终端 2：Tauri 桌面应用

```bash
cd dudu/app
npm run tauri dev
```

首次会编译 Rust（5–10 分钟），后续重启只需 10 秒左右。编译完成后会看到：

```
Finished `dev` profile [unoptimized + debuginfo] target(s) in X.XXs
Running `.../cargo-target/debug/dudu`
```

**这时候 Dudu 已经出现在你的桌面上了** —— 一只皮卡丘，会到处走。

---

## 停止服务

### 方法一：关窗口

- Python Agent 终端按 `Ctrl + C`
- Tauri 应用：直接右键 dock 图标关闭，或在启动终端按 `Ctrl + C`

### 方法二：一键清理（推荐，开发迭代时用）

```bash
ps -ef | grep -E '(target/debug/dudu|tauri dev|main\.py --auth|vite|esbuild)' \
  | grep -v grep | awk '{print $2}' | xargs -r kill -9 2>/dev/null
lsof -ti:1420,8765 2>/dev/null | xargs -r kill -9 2>/dev/null
```

（端口 1420 = Vite dev server，端口 8765 = Agent WebSocket）

---

## 与 Dudu 互动

### 基础操作

| 操作 | 效果 |
|---|---|
| 鼠标悬停到皮卡丘身上 | 暂停漫游，等你操作 |
| **拖拽** | 把它拖到屏幕任何位置 |
| **单击** | 随机打招呼 + 经验值 +5 |
| 鼠标离开 | 继续自己漫游 |

### 调出命令面板

按 **⌘ + Shift + D**（全局快捷键，任何时候都能触发），会弹出 Spotlight 风格的输入框：

- 回车发送问题给 Dudu
- Dudu 思考（姿势切到 thinking）→ 说话（气泡流式显示 + 姿势切到 speaking）

目前 Agent 用的是 Mock LLM，回复是预置的可爱文本。接入真正的 LLM 在 Phase 2。

### 首次启动：孵蛋

全新安装（或清掉 localStorage）会进入孵蛋序列：蛋在晃 → 裂开 → 皮卡丘出现 → 让你给它取名字 → 打招呼 → 进入日常。

想重走孵蛋流程：在开发者工具里执行 `localStorage.clear()`，然后重启 Tauri。

---

## 常用调试命令

### 看 Agent 日志

Agent 终端会直接打印 `[agent] ...` 日志。

### 看前端日志

在 Tauri 应用窗口上右键 → "Inspect Element" 打开 DevTools（macOS 原生 WebView）。

### 热更新

- 前端改 `.tsx / .ts / .css`：Vite HMR 秒级刷新，无需重启
- Rust 改 `app/src-tauri/src/*.rs`：Tauri 自动重编译重启
- Python 改 `agent/*.py`：需要手动 `Ctrl + C` + 重启 Agent

### 手动测试 WebSocket

```bash
cd dudu/agent
uv run python -c "
import asyncio, json, websockets
async def test():
    async with websockets.connect('ws://localhost:8765') as ws:
        await ws.send(json.dumps({'type':'auth','token':'dev_token_dudu','v':1}))
        print(await ws.recv())
        await ws.send(json.dumps({'type':'user_message','text':'你好','v':1}))
        for _ in range(20):
            print(await asyncio.wait_for(ws.recv(), timeout=2))
asyncio.run(test())
"
```

---

## 重新生成角色 PNG

Dudu 的皮卡丘形象存放在：

```
dudu/app/public/pikachu/
├── idle.png
├── walk.png        (当前 = idle.png)
├── happy.png
├── thinking.png
├── speaking.png
└── sleepy.png
```

如果想换一套新角色（用 AI 生图 → 抠 magenta 底 → 裁剪居中）：

1. 用 GPT-image / SDXL / MidJourney 等生成 5 张图，统一用 **纯 `#FF00FF` 品红底**
2. 放到 `assets/pikachu/source/` 目录（文件名参考 `agent/process_pikachu.py` 里的 `SOURCES`）
3. 执行：
    ```bash
    cd dudu/agent
    uv run python process_pikachu.py
    ```
   脚本会自动抠底、去粉边、裁到角色 bbox、居中到 512×512，写入 `app/public/pikachu/`。
4. Vite HMR 会自动加载新图，无需重启。

> 发布前请把 Pikachu 替换成原创形象，否则有版权风险。

---

## 常见问题

### Q1：启动时 `Port 1420 is already in use`

上次 Vite 进程没清干净。执行：

```bash
lsof -ti:1420 | xargs -r kill -9
```

再重启 Tauri。

### Q2：启动时 `Port 8765 is already in use`

上次 Agent 没退干净。执行：

```bash
lsof -ti:8765 | xargs -r kill -9
```

### Q3：窗口背景不透明 / 出现方格

这是 macOS 下 Tauri 的已知问题。当前代码已用 NSPanel + `set_opaque(false)` 强制透明，若仍出现：

1. 检查你的 macOS 版本（Tahoe 上多数情况 OK）
2. 看 `app/src-tauri/src/lib.rs` 里 NSPanel 初始化是否报错
3. 尝试重启 Tauri

### Q4：皮卡丘不能拖动

- 鼠标要**先悬停到角色本身**（让 `setIgnoreCursorEvents(false)` 生效），再开始按下拖动
- 如果 hover 没反应，可能是 `.dudu-char-img` 的 `pointer-events` 被 CSS 覆盖，检查 `DuduCharacter.css`

### Q5：Agent 连不上

前端控制台看下 WebSocket 错误。常见原因：

- Agent 没启动 → `lsof -i:8765` 应看到 Python 监听
- token 不一致 → 确认 Agent 启动时 `--auth-token` 和前端 `useAgent.ts` 里的值一致
- 防火墙 / 代理软件拦截 localhost 连接 → 临时关掉看看

### Q6：皮卡丘走路会闪 / 抖动

已知问题都在 Progress 文档的 "v0.3 抖动修复" 章节里详细说明。如果新出现抖动，录屏贴上来继续排。

---

## 下一步

体验完 MVP 后，想进一步开发请看：

- [product-vision.md](product-vision.md) — 产品要做成什么样
- [task-breakdown.md](task-breakdown.md) — 126 项任务拆解
- [development-phases.md](development-phases.md) — 分阶段路线图
- [progress-log.md](progress-log.md) — 实际做到哪儿了
