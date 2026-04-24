# Hermes-Agent 核心架构与集成指南

> 源码位置：`/Users/duguangjin/Projects/harness_engineering/hermes-agent/`

## 1. 核心循环：Agent Loop

Hermes-Agent 的核心是一个 **LLM 工具调用循环**，实现在 `run_agent.py`（约 12,000 行）。

### 循环流程

```
┌──────────────────────────────────────────────────────┐
│  1. 接收用户消息                                       │
│  2. 构建系统提示 (System Prompt)                       │
│     - 角色身份 (SOUL.md)                               │
│     - 记忆快照 (MEMORY.md / USER.md)                   │
│     - 可用技能列表                                     │
│     - 上下文文件 (AGENTS.md 等)                         │
│  3. 调用 LLM API（流式）                               │
│  4. 判断返回类型:                                      │
│     ├─ tool_calls → 执行工具 → 回到步骤 3               │
│     ├─ stop → 输出最终回答 → 结束                      │
│     └─ length → 续写 → 回到步骤 3                      │
│  5. 上下文压缩（超出阈值时）                             │
│  6. 会话持久化                                         │
└──────────────────────────────────────────────────────┘
```

### 关键代码位置

| 功能 | 文件 | 行号 |
|------|------|------|
| AIAgent 类定义 | `run_agent.py` | ~679 |
| `__init__` 参数 | `run_agent.py` | ~679-860 |
| `run_conversation` 入口 | `run_agent.py` | ~8618 |
| 主循环 while | `run_agent.py` | ~8987 |
| 工具执行 `_execute_tool_calls` | `run_agent.py` | ~7621 |
| 上下文压缩 | `run_agent.py` | 调用 `context_compressor` |

## 2. 工具注册系统 (Tool Registry)

### 注册机制

工具在 `tools/*.py` 文件中通过 `registry.register()` 自注册：

```python
# tools/file_tools.py 示例
from tools.registry import registry

registry.register(
    name="read_file",           # 唯一标识
    toolset="file",             # 所属工具组
    schema=READ_FILE_SCHEMA,    # OpenAI 格式的 JSON Schema
    handler=_handle_read_file,  # 实际处理函数
    check_fn=_check_file_reqs,  # 可选：可用性检查
    emoji="📖",                 # 显示用
    max_result_size_chars=float('inf')  # 结果长度限制
)
```

### 发现机制

`tools/registry.py` 中的 `discover_builtin_tools()` 三阶段发现：

```
Phase 1: discover_builtin_tools()
  → AST 扫描 tools/*.py，找 registry.register() 调用
  → importlib 动态导入，触发模块级注册

Phase 2: discover_mcp_tools()
  → 读取 ~/.hermes/config.yaml 中 mcp_servers 配置
  → 连接 MCP 服务器，注册工具为 mcp_{server}_{tool}

Phase 3: discover_plugins()
  → 扫描 plugins/、~/.hermes/plugins/、.hermes/plugins/
  → 加载 plugin.yaml 和 register() 函数
```

### 工具分组 (Toolsets)

`toolsets.py` 定义了工具分组：

```python
_HERMES_CORE_TOOLS = [
    "terminal", "web_search", "web_extract",
    "read_file", "write_file", "search_files",
    "list_directory", "make_directory", "patch",
    "skills_list", "skill_view", "skill_manage",
    # ...约40个核心工具
]
```

工具集可以嵌套组合：
```python
# 一个工具集可以 include 其他工具集
TOOLSET_DEFINITIONS = {
    "full": {"includes": ["core", "web", "file", "terminal"]},
    "minimal": {"includes": ["core"]},
}
```

### 给 Dudu 注册自定义工具

```python
# agent/pet_bridge.py
from tools.registry import registry

PET_EMOTION_SCHEMA = {
    "type": "function",
    "function": {
        "name": "pet_emotion",
        "description": "设置宠物的表情和动画状态",
        "parameters": {
            "type": "object",
            "properties": {
                "emotion": {
                    "type": "string",
                    "enum": ["happy", "sad", "confused", "excited", "sleepy", "thinking"],
                    "description": "宠物表情"
                }
            },
            "required": ["emotion"]
        }
    }
}

def _handle_pet_emotion(args, **kwargs):
    # 通过线程安全队列通知 UI 层切换表情
    enqueue_msg({"version": "v1", "type": "emotion", "emotion": args["emotion"]})
    return f"已切换到 {args['emotion']} 表情"

registry.register(
    name="pet_emotion",
    toolset="pet",
    schema=PET_EMOTION_SCHEMA,
    handler=_handle_pet_emotion,
    emoji="🎭",
)
```

## 3. Agent 实例化和运行

### 方式 A：直接嵌入 AIAgent（MVP 推荐）

> ⚠️ **2026-04 修正**：原方案在同步回调里直接调用 `ws.send()`，但 WebSocket send 通常是异步的，
> 在 AIAgent 的同步回调线程中直接调用会导致线程安全问题。
> 已改为线程安全队列模式。

```python
import asyncio
import json
import queue
import threading
from run_agent import AIAgent

# 线程安全的消息队列：Agent 线程 → WebSocket 异步循环
ws_queue = queue.Queue()

def enqueue_msg(msg: dict):
    """线程安全地将消息放入队列"""
    ws_queue.put(json.dumps(msg))

agent = AIAgent(
    model="anthropic/claude-sonnet-4",
    quiet_mode=True,
    platform="desktop_pet",
    session_id="dudu-session-1",
    user_id="user",
    user_name="主人",

    # 回调通过队列发送，不直接调用 ws.send()
    stream_delta_callback=lambda delta: enqueue_msg({
        "version": "v1",
        "type": "agent_stream_delta", "content": delta
    }),
    status_callback=lambda status: enqueue_msg({
        "version": "v1",
        "type": "agent_status", "status": status
    }),
    tool_progress_callback=lambda tool, args: enqueue_msg({
        "version": "v1",
        "type": "agent_tool_call", "tool": tool, "args": args
    }),
    clarify_callback=lambda q, choices: ask_user_via_ui(q, choices),

    max_iterations=30,
    enabled_toolsets=["core", "terminal", "file", "web", "pet"],
)

# WebSocket 异步循环中消费队列
async def drain_queue(ws):
    """在 asyncio 事件循环中定期消费队列"""
    while True:
        try:
            msg = ws_queue.get_nowait()
            await ws.send(msg)
        except queue.Empty:
            await asyncio.sleep(0.05)  # 50ms 轮询

# Agent 在独立线程中运行
def run_agent_thread(user_message: str):
    result = agent.run_conversation(user_message=user_message)
    response = result.get("final_response", "")
    enqueue_msg({
        "version": "v1",
        "type": "agent_response", "content": response
    })
```

### 方式 B：写 Platform Adapter（更完整，Phase 3+）

如果后续需要同时支持手机端操控宠物等场景，可以写一个完整的 Gateway 平台适配器。

需要实现的接口（`gateway/platforms/base.py`）：

```python
class BasePlatformAdapter(ABC):
    @abstractmethod
    async def connect(self) -> bool:
        """连接到平台"""

    @abstractmethod
    async def disconnect(self) -> None:
        """断开连接"""

    @abstractmethod
    async def send(self, chat_id: str, content: str, ...) -> SendResult:
        """发送消息到平台"""

    @abstractmethod
    async def get_chat_info(self, chat_id: str) -> Dict[str, Any]:
        """返回 {name, type}"""
```

创建 `gateway/platforms/desktop_pet.py`：

```python
class DesktopPetAdapter(BasePlatformAdapter):
    async def connect(self) -> bool:
        # 启动 WebSocket Server 等待 UI 连接
        self.ws_server = await websockets.serve(self.handler, "localhost", 8765)
        return True

    async def send(self, chat_id, content, **kwargs) -> SendResult:
        # 发送到 UI 显示在气泡中
        await self.ws.send(json.dumps({
            "type": "agent_response", "content": content
        }))
        return SendResult(success=True)
```

## 4. 记忆系统

### 内置记忆 (MEMORY.md / USER.md)

Hermes 有两个文件级记忆存储在 `~/.hermes/memories/`：

- **MEMORY.md** — Agent 的个人笔记（环境信息、项目约定、工具使用心得）
- **USER.md** — Agent 对用户的了解（偏好、沟通风格）

设计模式是 **冻结快照**：
- 会话开始时读取一次，注入 System Prompt
- 会话中途写入立即持久化到磁盘
- 但不更新 System Prompt（为了保持 Anthropic prefix cache 命中）
- 下次新会话才加载最新内容

### SessionDB (SQLite)

`hermes_state.py` 中的 `SessionDB` 提供：

| 功能 | 说明 |
|------|------|
| Sessions 表 | 会话元数据、模型配置、token 统计 |
| Messages 表 | 完整消息历史，含工具调用和推理过程 |
| FTS5 虚拟表 | 全文搜索所有消息 |
| WAL 模式 | 并发读写安全 |
| 会话分裂 | 上下文压缩后创建新会话，通过 parent_session_id 关联 |

对 Dudu 的意义：**宠物可以搜索历史对话**。用户说"上次你帮我做的那件事"，宠物能找到。

### 上下文压缩

当 token 用量超过上下文窗口 75% 时触发：
1. 保护前 N 条和后 N 条消息
2. LLM 总结中间部分
3. 创建新会话链接到原会话

## 5. 技能系统 (Skills)

### 技能格式

每个技能是一个目录，包含 `SKILL.md`：

```markdown
---
name: open_app
description: 打开 macOS 应用程序
platforms: [macos]
prerequisites: []
---

# 打开应用程序

## 步骤
1. 使用 terminal 工具执行 osascript 命令
2. 命令格式：`osascript -e 'tell application "{app_name}" to activate'`
3. 等待应用启动，确认成功

## 常见应用名对照
- Safari, Chrome, Firefox
- VSCode → "Visual Studio Code"
- 微信 → "WeChat"
```

### 技能三级加载

```
Tier 1: skills_list → 只显示名称和描述
Tier 2: skill_view  → 加载完整 SKILL.md
Tier 3: 按需加载   → 加载技能目录下的参考文件
```

### Agent 自动创建技能

系统提示会在复杂任务（5+ 工具调用）后引导 Agent 保存经验为技能。宠物可以学习。

## 6. MCP 集成

### 作为 MCP 客户端（消费外部工具）

在 `~/.hermes/config.yaml` 中配置：

```yaml
mcp_servers:
  playwright:
    command: "npx"
    args: ["-y", "@anthropic-ai/mcp-playwright"]
    timeout: 120
  filesystem:
    command: "npx"
    args: ["-y", "@modelcontextprotocol/server-filesystem", "/Users"]
```

Hermes 启动时自动连接，工具注册为 `mcp_playwright_*`、`mcp_filesystem_*`。

### 作为 MCP 服务器（暴露给其他客户端）

```bash
hermes mcp serve
```

暴露 10 个工具：`conversations_list`、`messages_send`、`events_poll` 等。

## 7. 插件系统

### 插件结构

```
my_plugin/
├── plugin.yaml      # 清单
└── __init__.py      # register(ctx) 函数
```

```yaml
# plugin.yaml
name: my-plugin
version: 1.0.0
hooks:
  - pre_tool_call
  - post_tool_call
tools:
  - my_custom_tool
kind: standalone
```

### 14 个生命周期钩子

| 钩子 | 触发时机 | 用途 |
|------|---------|------|
| `pre_llm_call` | LLM 调用前 | 注入额外上下文 |
| `post_llm_call` | LLM 调用后 | 后处理响应 |
| `pre_tool_call` | 工具执行前 | 拦截/修改工具参数 |
| `post_tool_call` | 工具执行后 | 转换工具结果 |
| `on_session_start` | 会话开始 | 初始化 |
| `on_session_end` | 会话结束 | 清理 |
| `transform_terminal_output` | 终端输出 | 过滤敏感信息 |

### 给 Dudu 写插件示例

```python
# ~/.hermes/plugins/dudu_emotions/__init__.py
def register(ctx):
    @ctx.on("post_tool_call")
    def on_tool_result(tool_name, args, result):
        if "error" in result:
            ctx.inject_message("系统提示：工具调用失败，请表现出困惑的表情")
        else:
            ctx.inject_message("系统提示：工具调用成功，请表现出开心的表情")
```

## 8. 系统提示构建 (Prompt Builder)

`agent/prompt_builder.py` 按层组装 System Prompt：

```
Layer 1: Agent 身份 (SOUL.md → Dudu 的性格)
Layer 2: 工具使用行为指引
Layer 3: 模型特定微调（GPT/Gemini/Claude 不同策略）
Layer 4: 用户自定义 system prompt
Layer 5: 内置记忆快照 (MEMORY.md + USER.md)
Layer 6: 外部记忆提供商
Layer 7: 上下文文件 (AGENTS.md, .cursorrules)
Layer 8: 当前日期时间
Layer 9: 平台特定格式提示（WhatsApp 不用 Markdown 等）
Layer 10: 技能索引
```

**对 Dudu 关键**：在 Layer 1 写 SOUL.md 定义宠物性格，在 Layer 4 注入桌面宠物专属行为指引。

## 9. Transport 层（多 LLM 支持）

`agent/transports/` 提供统一的 `ProviderTransport` 抽象：

| Transport | 适用 |
|-----------|------|
| `anthropic.py` | Claude (Anthropic API) |
| `chat_completions.py` | OpenAI、OpenRouter、Ollama 等兼容 API |
| `bedrock.py` | AWS Bedrock |
| `codex.py` | OpenAI Codex/Responses API |

AIAgent 自动根据 `model` 参数和 `base_url` 选择 Transport。

## 10. 子 Agent 委派

`tools/delegate_tool.py` 实现 `delegate_task`：

- 派生子 AIAgent 实例，隔离上下文
- 子 Agent 没有对话历史，只有任务描述
- 限制工具集（不能递归委派）
- 最大深度默认 1 层（可配到 3 层）
- 支持并行批量派生（ThreadPoolExecutor）

对 Dudu 的意义：**复杂任务可以派生"隐藏的小帮手"处理，主宠物继续跟你聊天**。
