# 踩坑预警和注意事项

## 1. Tauri 相关

### 1.1 透明窗口在 macOS 上不生效

**现象**：配置了 `transparent: true` 但窗口背景是白色或不透明。

**原因**：macOS 需要同时开启 `macOSPrivateApi: true`。

**解决**：

```json
{
  "app": {
    "macOSPrivateApi": true,
    "windows": [{
      "transparent": true
    }]
  }
}
```

### 1.2 点击穿透后无法恢复

**现象**：调用 `setIgnoreCursorEvents(true)` 后宠物无法被点击。

**原因**：必须在鼠标离开宠物区域时设置穿透，进入时取消穿透。如果整个窗口都设置穿透且没有恢复逻辑，就"锁死"了。

**解决**：确保有事件监听器在 `mouseenter`/`mouseleave` 时切换。同时在 Rust 侧加一个安全恢复机制（比如按快捷键强制取消穿透）。

### 1.3 macOS hit-test 问题

**现象**：透明区域的像素仍然拦截鼠标事件。

**解决**：给 body 一个极低透明度的背景色：

```css
html, body {
  background: rgba(255, 255, 255, 0.01);
}
```

### 1.4 visibleOnAllWorkspaces 不生效

**原因**：仅设置 `alwaysOnTop: true` 不够。标准 NSWindow 在 macOS Stage Manager 和全屏 Space 下仍然不可见。

**解决（2026-04 更新）**：必须使用 `tauri-nspanel` 将窗口转为 NSPanel，设置 `canJoinAllSpaces` + `stationary` + `fullScreenAuxiliary`。详见 [tauri-desktop-pet.md](tauri-desktop-pet.md) 第 2.1 节。

### 1.5 ⚠️ 透明窗口 DMG 打包后失效（2026-04 新发现）

**现象**：`transparent(true)` 在 `tauri dev` 下正常，但 DMG 打包后变成白色不透明。

**原因**：Tauri v2 已知 bug（[GitHub #13415](https://github.com/tauri-apps/tauri/issues/13415)，截至 2026-04 仍 open）。

**解决**：
- 设置 `ActivationPolicy::Accessory`
- 手动 `setBackgroundColor` 为透明
- 关闭 window shadow
- Phase 0 必须验证打包后效果，不能只测 dev 模式

### 1.6 WebView 渲染性能

**注意**：Tauri 使用系统 WebView（macOS 是 WKWebView）。复杂 CSS 动画可能不如 Chromium 流畅。

**建议**：
- 动画用 `transform` 和 `opacity`（GPU 加速）
- 避免触发 layout reflow 的属性（width, height, top, left）
- 用 `requestAnimationFrame` 不用 `setInterval`

### 1.7 Tauri v2 的 sidecar 机制

Tauri v2 支持将外部二进制作为 sidecar 运行：

```json
// tauri.conf.json
{
  "plugins": {
    "shell": {
      "sidecars": ["dudu-agent"]
    }
  }
}
```

但 Python 脚本不能直接做 sidecar，需要先打成二进制。MVP 阶段建议用 `Command::new("python")` 手动管理进程。

### 1.8 ⚠️ Python 打包是高风险项（2026-04 新发现）

**原方案风险评估**："中概率/低影响" — 这严重低估了。

**联网验证结果**：
- PyInstaller onefile 模式打包大型项目启动极慢（可达 50 秒），因为要解压到临时目录
- Hermes-Agent 有 65+ 工具文件 + 大量依赖，打包后体积可达 500MB+
- PyInstaller 只知道 bootloader PID，Tauri 无法正确 kill 实际 Python 进程
- Tauri sidecar 的 `Fatal Python error` 在停止时是已知问题

**修正后的方案**：
1. 开发阶段：直接用 Python 解释器运行，不打包
2. 分发阶段：优先用 cx_Freeze（目录模式），启动速度远快于 PyInstaller onefile
3. 备选：Nuitka 编译为原生代码（启动最快，但构建时间长）
4. 进程管理：考虑用 `tauri-sidecar-manager` 插件处理生命周期
5. Phase 0 必须验证打包链路

**风险等级修正**：中概率/**高影响**

### 1.9 ⚠️ AppleScript macOS Tahoe 超时（2026-04 新发现）

**现象**：macOS Tahoe (26) 上 AppleScript 随机超时，基本命令可能挂起 2 分钟。

**解决**：所有 AppleScript 调用加 5 秒超时，超时后自动降级。详见 [software-control.md](software-control.md)。

## 2. Hermes-Agent 相关

### 2.1 AIAgent 是同步的

**关键**：`AIAgent.run_conversation()` 是**同步阻塞方法**，会阻塞当前线程直到对话完成。

**影响**：WebSocket Server 必须在线程中运行 agent 调用。

```python
import asyncio
import websockets
from run_agent import AIAgent

async def handle_connection(websocket):
    agent = AIAgent(model="anthropic/claude-sonnet-4", quiet_mode=True)

    async for message in websocket:
        data = json.loads(message)

        # Agent.run_conversation 是同步的，必须放到线程中
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(
            None,
            lambda: agent.run_conversation(user_message=data["content"])
        )

        await websocket.send(json.dumps({
            "type": "agent_response",
            "content": result["final_response"]
        }))
```

### 2.2 流式回调也是同步的

`stream_delta_callback`、`status_callback` 等回调在 Agent 同步循环中被调用。如果需要在异步上下文中使用，需要线程安全队列：

```python
import queue
import threading

stream_queue = queue.Queue()

def stream_callback(delta):
    stream_queue.put(("stream_delta", delta))

def status_callback(status):
    stream_queue.put(("status", status))

# 在 WebSocket 写协程中消费队列
async def forward_to_ui(websocket):
    while True:
        try:
            msg_type, content = stream_queue.get_nowait()
            await websocket.send(json.dumps({"type": msg_type, "content": content}))
        except queue.Empty:
            await asyncio.sleep(0.05)
```

### 2.3 工具发现需要正确的 PYTHONPATH

Hermes 的工具发现用 AST 扫描 `tools/*.py`，需要 hermes-agent 目录在 Python 路径中：

```python
import sys
sys.path.insert(0, "/Users/duguangjin/Projects/harness_engineering/hermes-agent")
```

或者设置环境变量：

```bash
export PYTHONPATH="/Users/duguangjin/Projects/harness_engineering/hermes-agent:$PYTHONPATH"
```

### 2.4 Session 持久化位置

默认在 `~/.hermes/` 目录下。确保有写权限。

### 2.5 不要修改 Hermes 源码

**原则**：通过插件、自定义工具、配置来扩展，不直接改 hermes-agent 源码。

原因：
- 方便后续升级 hermes-agent 版本
- 保持代码解耦

### 2.6 Anthropic Prefix Cache

Hermes 的 System Prompt 使用冻结快照模式来最大化 Anthropic prefix cache 命中率。不要在回调中尝试修改 system prompt，这会破坏缓存。

## 3. macOS 权限相关

### 3.1 辅助功能权限 (Accessibility)

几乎所有操控软件的方式都需要这个权限。

**获取路径**：系统设置 → 隐私与安全性 → 辅助功能 → 添加你的应用

**注意**：
- Debug 模式下运行时，可能需要给 Terminal / VS Code / Tauri 开发版分别授权
- 权限变更后需要重启应用
- `osascript` 执行时如果没有权限会报错 `Not allowed to send keystrokes`

### 3.2 自动化权限

首次用 AppleScript 控制其他应用时，macOS 会弹窗要求授权。

**注意**：在开发阶段频繁重新编译可能需要反复授权。

### 3.3 屏幕录制权限

Computer Use API（L4）截图功能需要屏幕录制权限。

**获取路径**：系统设置 → 隐私与安全性 → 屏幕录制

### 3.4 完全磁盘访问

某些文件操作可能需要完全磁盘访问权限。

## 4. AppleScript 相关

### 4.1 应用名称必须精确

```bash
# ✅ 正确
osascript -e 'tell application "Google Chrome" to activate'

# ❌ 错误 - 不是 "Chrome"
osascript -e 'tell application "Chrome" to activate'
```

获取正确名称的方法：
```bash
osascript -e 'tell application "System Events" to get name of every process'
```

### 4.2 超时问题

AppleScript 默认超时 2 分钟。复杂操作可能需要更长：

```applescript
with timeout of 300 seconds
    tell application "Safari" to open location "https://example.com"
end timeout
```

### 4.3 中文路径问题

AppleScript 对中文路径处理有问题。用 POSIX path：

```applescript
tell application "Finder"
    open POSIX file "/Users/用户/文档/file.txt"
end tell
```

### 4.4 AppleScript 未来不确定性

Apple 已经多年没有积极更新 AppleScript。社区担忧其未来。但短期内（2026-2028）仍然是 macOS 自动化的最佳选择。

**建议**：关键操作同时准备 JXA（JavaScript for Automation）版本作为后备。

## 5. LLM API 相关

### 5.1 工具调用 token 消耗

每次工具调用都消耗 input + output token。一个典型对话（用户提问 → Agent 调用 1 个工具 → 返回结果）大约消耗 2,000-5,000 token。

**建议**：
- 使用 Claude Sonnet（不是 Opus），性价比更优
- 启用 Anthropic prompt caching 减少重复 token
- 工具结果设置 `max_result_size_chars` 避免过长输出

### 5.2 幻觉问题

LLM 可能编造不存在的命令或工具。应对：
- 在 System Prompt 中明确列出可用工具
- 工具参数用 JSON Schema 严格约束
- terminal 工具的结果会反馈给 LLM 自我纠正

### 5.3 上下文窗口溢出

长对话会超出上下文窗口。Hermes 有自动压缩机制，但压缩可能导致信息丢失。

**建议**：对重要信息使用 `memory` 工具持久化到 MEMORY.md。

## 6. 安全相关

### 6.1 终端命令执行安全

terminal 工具可以执行任意 shell 命令，这是最大的安全风险。

**建议**：
- 实现"危险命令确认"机制（rm -rf、sudo 等）
- Hermes 已有内置的危险命令检测列表
- 在 `check_fn` 中增加额外过滤

### 6.2 API Key 保护

- API Key 不要硬编码，用环境变量
- Tauri 不应该直接持有 API Key，由 Python Agent 管理
- 配置文件权限设为 600

### 6.3 截图隐私

Computer Use API 截图可能包含敏感信息（密码、私人消息等）。

**建议**：
- 截图前提示用户
- 考虑对截图做脱敏处理（模糊特定区域）
- 不自动保存截图到磁盘

## 7. 开发环境

### 7.1 Rust 工具链

```bash
# 安装 Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Tauri 依赖
rustup target add aarch64-apple-darwin  # Apple Silicon
# 或
rustup target add x86_64-apple-darwin   # Intel
```

### 7.2 Python 版本

Hermes-Agent 要求 Python 3.11+。

```bash
python3 --version  # 确认版本 >= 3.11
```

### 7.3 Node.js 版本

Tauri v2 需要 Node.js 18+。

```bash
node --version  # 确认版本 >= 18
```

## 8. 调试技巧

### 8.1 Tauri 开发者工具

开发模式下可以用 `Cmd+Option+I` 打开 WebView 开发者工具。

### 8.2 Python Agent 调试

```python
# 设置环境变量开启详细日志
export HERMES_LOG_LEVEL=DEBUG

# 或在 AIAgent 中关闭 quiet_mode
agent = AIAgent(quiet_mode=False, ...)
```

### 8.3 WebSocket 调试

用 `websocat` 在终端直接测试 WebSocket 通信：

```bash
# 安装
brew install websocat

# 连接
websocat ws://localhost:8765
```

### 8.4 AppleScript 调试

```bash
# 直接在终端执行看报错
osascript -e 'tell application "Safari" to activate'

# 编辑脚本文件
osascript script.applescript
```
