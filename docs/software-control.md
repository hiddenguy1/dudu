# 软件控制层：5 种方式详解

Dudu 操控软件的策略是**分层路由**：优先用最快最可靠的方式，只在必要时升级到更昂贵的方式。

## 分层策略总览

```
┌────────────────────────────────────────────┐
│  L1: AppleScript / JXA                     │  即时、零成本
│  → Finder, Safari, Mail, Calendar, Music   │
│  → 系统设置, 通知, WiFi, Bluetooth          │
├────────────────────────────────────────────┤
│  L2: Playwright MCP                        │  快速、低成本
│  → Gmail, Google Docs, Notion              │
│  → 所有 Web 应用                            │
├────────────────────────────────────────────┤
│  L3: CLI-Anything                          │  快速、零成本
│  → GIMP, Blender, LibreOffice, OBS        │
│  → 65+ 开源桌面应用                          │
├────────────────────────────────────────────┤
│  L4: Anthropic Computer Use API            │  慢、高成本
│  → 任何无自动化接口的应用                      │
│  → 截图 → 分析 → 点击/输入 → 验证            │
├────────────────────────────────────────────┤
│  L5: Hammerspoon + Accessibility API       │  细粒度控制
│  → 窗口管理, 菜单操作, UI 元素交互            │
└────────────────────────────────────────────┘
```

---

## L1: AppleScript / JXA — 系统级控制

> ⚠️ **2026-04 联网验证发现 — AppleScript 在 macOS Tahoe 上的兼容性问题**：
>
> 1. **随机超时**：macOS Tahoe (26) 上 AppleScript 出现随机超时，Apple Mail 等应用的基本命令
>    可能挂起 2 分钟（[博客报告](https://mjtsai.com/blog/2025/09/17/tahoe-applescript-timeouts/)）
> 2. **旧脚本不兼容**：macOS 26.4 的 Script Editor 无法打开某些旧格式脚本
>    （[TidBITS](https://tidbits.com/2026/03/27/macos-26-4s-script-editor-wont-open-some-older-applescripts/)）
> 3. **长期趋势**：Apple 新应用不再支持 AppleScript，这是一个衰退中的技术
>
> **应对策略**：
> - 所有 AppleScript 调用加 5 秒超时（默认 30 秒太长）
> - 超时后自动降级到 L3 (CLI) 或 L4 (Computer Use)
> - 长期规划中用 JXA (JavaScript for Automation) 逐步替代 AppleScript
> - 风险等级从"低影响"上调为"中影响"

### 自动降级路由（2026-04 新增）

```python
async def execute_applescript(script: str, timeout: float = 5.0) -> tuple[bool, str]:
    """执行 AppleScript，超时自动降级"""
    try:
        proc = await asyncio.create_subprocess_exec(
            'osascript', '-e', script,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        stdout, stderr = await asyncio.wait_for(
            proc.communicate(), timeout=timeout
        )
        if proc.returncode == 0:
            return True, stdout.decode()
        else:
            return False, stderr.decode()
    except asyncio.TimeoutError:
        proc.kill()
        logger.warning(f"AppleScript 超时 ({timeout}s)，降级到 CLI/Computer Use")
        return False, "TIMEOUT"
```

### 适用范围

几乎所有 macOS 原生应用和系统功能。

### 核心命令

```bash
# 打开应用
osascript -e 'tell application "Safari" to activate'

# 打开 URL
osascript -e 'tell application "Safari" to open location "https://github.com"'

# 操作 Finder
osascript -e 'tell application "Finder" to open folder "Documents"'

# 发送 iMessage
osascript -e 'tell application "Messages" to send "你好" to buddy "xxx@icloud.com"'

# 控制音量
osascript -e 'set volume output volume 50'
osascript -e 'set volume output muted true'

# 创建日历事件
osascript -e 'tell application "Calendar" to make new event at end of calendar "Calendar" with properties {summary:"会议", start date:date "2026-04-24 10:00", end date:date "2026-04-24 11:00"}'

# 设置提醒事项
osascript -e 'tell application "Reminders" to make new reminder with properties {name:"买咖啡"}'

# 切换 Dark Mode
osascript -e 'tell application "System Events" to tell appearance preferences to set dark mode to true'

# 锁屏
osascript -e 'tell application "System Events" to keystroke "q" using {control down, command down}'

# 获取剪贴板
osascript -e 'the clipboard'

# 截图
osascript -e 'do shell script "screencapture -x /tmp/screenshot.png"'
```

### JXA (JavaScript for Automation) 写法

```bash
# 用 JavaScript 语法代替 AppleScript
osascript -l JavaScript -e '
  var Safari = Application("Safari");
  Safari.activate();
  Safari.Document().make();
  Safari.windows[0].tabs[0].url = "https://github.com";
'
```

### 常用应用 AppleScript 名称对照

| 应用 | AppleScript 名称 | 说明 |
|------|-----------------|------|
| Safari | `"Safari"` | 直接用 |
| Chrome | `"Google Chrome"` | 需全名 |
| VS Code | `"Visual Studio Code"` | 需全名 |
| 微信 | `"WeChat"` | |
| 钉钉 | `"DingTalk"` | |
| 飞书 | `"Lark"` | 不是 "Feishu" |
| Figma | `"Figma"` | 有限支持 |
| Notion | 无原生支持 | 需要用 L2 Web 方式 |
| Typora | `"Typora"` | |
| iTerm2 | `"iTerm"` | 注意名称 |
| Terminal | `"Terminal"` | |

### 限制

- 部分应用不支持 AppleScript（Notion、Figma 等 Web 包装应用）
- AppleScript 语法古怪，调试困难
- 需要辅助功能权限
- Apple 未来可能弱化支持

---

## L2: Playwright MCP — 浏览器和 Web 应用控制

### 适用范围

所有运行在浏览器中的 Web 应用：Gmail、Google Docs、Notion、Jira、GitHub Web 等。

### 安装配置

在 `~/.hermes/config.yaml` 中添加：

```yaml
mcp_servers:
  playwright:
    command: "npx"
    args: ["-y", "@anthropic-ai/mcp-playwright"]
    timeout: 120
```

或用 Microsoft 官方版本：

```yaml
mcp_servers:
  playwright:
    command: "npx"
    args: ["-y", "@playwright/mcp"]
    timeout: 120
```

### 工具列表

Playwright MCP 暴露的工具：

| 工具 | 功能 |
|------|------|
| `browser_navigate` | 打开 URL |
| `browser_click` | 点击元素 |
| `browser_type` | 输入文字 |
| `browser_screenshot` | 截图 |
| `browser_select` | 选择下拉选项 |
| `browser_hover` | 鼠标悬停 |
| `browser_evaluate` | 执行 JS |

### 使用场景示例

```
用户：帮我在 Notion 里创建一个新页面

Dudu → 调用 Playwright MCP:
1. browser_navigate("https://notion.so/workspace")
2. browser_click("New page")
3. browser_type("页面标题")
4. browser_type("页面内容")
```

### 限制

- 只能控制浏览器中的内容，无法操作原生应用
- 需要 Web 应用已登录（Cookie/Session 保持）
- 复杂 UI 可能需要多步操作

---

## L3: CLI-Anything — 开源桌面应用 CLI

### 适用范围

65+ 开源桌面应用（GIMP、Blender、LibreOffice、OBS、Draw.io 等）。

### 工作原理

CLI-Anything 分析目标应用的源代码，自动生成 Python CLI 接口。AI Agent 直接调用 CLI 命令。

### 安装

```bash
# 安装特定应用的 CLI（如 GIMP）
pip install cli-gimp

# 安装 Blender CLI
pip install cli-blender
```

### 使用示例

```bash
# GIMP：批量调整图片大小
cli-gimp batch-resize --input ./photos --output ./resized --width 800

# Blender：渲染场景
cli-blender render --scene scene.blend --output render.png

# LibreOffice：转换文档格式
cli-libreoffice convert --input doc.docx --output pdf
```

### 通过 Hermes terminal 工具调用

Dudu 的 Agent 通过 `terminal` 工具执行这些 CLI 命令：

```python
# Agent 自动选择正确的 CLI 和参数
terminal(command="cli-gimp batch-resize --input ~/Desktop/photos --width 800")
```

### 限制

- 只适用于开源软件（需要源代码分析）
- 不支持商业软件（Adobe、Microsoft Office 等）
- 生成的 CLI 可能不覆盖所有功能
- 需要单独安装每个应用的 CLI

### 官方资源

- GitHub: https://github.com/HKUDS/CLI-Anything
- CLI Hub: https://clianything.cc/

---

## L4: Computer Use API — 视觉兜底方案

### 适用范围

**任何**应用——即使没有任何自动化接口。通过截图 + AI 视觉分析 + 模拟操作实现。

### 工作原理

```
1. 截图 → 发送给 Claude
2. Claude 分析屏幕内容，决定操作（点击/输入/滚动）
3. 执行操作
4. 再次截图验证
5. 重复直到任务完成
```

### 成本和速度

| 维度 | 估算 |
|------|------|
| 单次操作耗时 | 3-10 秒 |
| 单次操作成本 | ~$0.01-0.05 |
| 简单任务（打开应用） | 1-2 次截图 |
| 复杂任务（编辑文档） | 10+ 次截图 |

### 通过 Hermes 集成

```python
# 方案 1：使用 Anthropic 官方 computer-use 工具
# 在 hermes config 中启用 computer_use 工具集

# 方案 2：自己写一个截图+操作工具
from tools.registry import registry

COMPUTER_USE_SCHEMA = {
    "type": "function",
    "function": {
        "name": "computer_control",
        "description": "通过截图分析并操作桌面应用",
        "parameters": {
            "type": "object",
            "properties": {
                "action": {
                    "type": "string",
                    "enum": ["screenshot", "click", "type", "scroll", "hotkey"],
                },
                "x": {"type": "integer"},
                "y": {"type": "integer"},
                "text": {"type": "string"},
            },
            "required": ["action"]
        }
    }
}

def _handle_computer_control(args, **kwargs):
    import subprocess
    action = args["action"]
    if action == "screenshot":
        subprocess.run(["screencapture", "-x", "/tmp/dudu_screen.png"])
        return "[截图已保存]"
    elif action == "click":
        # 使用 cliclick 或 pyautogui
        import pyautogui
        pyautogui.click(args["x"], args["y"])
        return f"已点击 ({args['x']}, {args['y']})"
    # ...
```

### 限制

- **慢**：每步操作需要一次 API 调用
- **贵**：每次截图消耗大量 token
- **不精确**：可能点错位置
- **隐私风险**：截图可能包含敏感信息
- **仅作兜底**：只在 L1-L3 无法解决时使用

---

## L5: Hammerspoon + Accessibility API — 细粒度 UI 控制

### 适用范围

需要精确操作应用 UI 元素的场景（点击特定按钮、输入特定字段、操作菜单）。

### Hammerspoon 配置

```lua
-- ~/.hammerspoon/init.lua

-- HTTP Server 供 Agent 调用
hs.httpserver.new():setPort 8766 :setCallback(function(method, path, headers, body)
    local cmd = hs.json.decode(body)

    if cmd.action == "launch" then
        hs.application.launchOrFocus(cmd.app)
        return hs.json.encode({success = true})
    elseif cmd.action == "click_menu" then
        local app = hs.application.find(cmd.app)
        app:selectMenuItem(cmd.menu_path)
        return hs.json.encode({success = true})
    elseif cmd.action == "window_position" then
        local win = hs.window.find(cmd.title)
        win:moveToUnit(cmd.position)  -- e.g. {x=0, y=0, w=0.5, h=0.5}
        return hs.json.encode({success = true})
    elseif cmd.action == "get_uielements" then
        local win = hs.window.find(cmd.title)
        local elements = win:allChildElements()
        -- 返回 UI 元素树
        return hs.json.encode({elements = elements})
    end
end):start()
```

### 通过 Hermes terminal 调用

```bash
# Agent 通过 curl 调用 Hammerspoon HTTP Server
curl -X POST http://localhost:8766/ \
  -H "Content-Type: application/json" \
  -d '{"action": "click_menu", "app": "Safari", "menu_path": ["File", "New Tab"]}'
```

### macOS Accessibility API (Python)

```python
# 通过 pyobjc 使用 Accessibility API
import ApplicationServices
import Quartz

def get_window_list():
    """获取所有窗口列表"""
    window_list = Quartz.CGWindowListCopyWindowInfo(
        Quartz.kCGWindowListOptionAll,
        Quartz.kCGNullWindowID
    )
    return window_list

def get_ui_elements(app_name):
    """获取应用的 UI 元素树"""
    from ApplicationServices import AXUIElementCreateApplication, AXUIElementCopyAttributeValue
    # ...
```

### 限制

- 需要辅助功能权限
- UI 元素树可能随应用更新而变化
- 不同应用暴露的可访问性信息质量差异大
- 需要额外安装 Hammerspoon

---

## 工具路由策略实现

给 Hermes 注册一个智能路由工具：

```python
# agent/software_control.py
from tools.registry import registry

APP_CONTROL_STRATEGY = {
    # L1: AppleScript 直接控制
    "Safari": {"layer": "L1", "method": "applescript"},
    "Mail": {"layer": "L1", "method": "applescript"},
    "Calendar": {"layer": "L1", "method": "applescript"},
    "Music": {"layer": "L1", "method": "applescript"},
    "Notes": {"layer": "L1", "method": "applescript"},
    "Reminders": {"layer": "L1", "method": "applescript"},
    "Finder": {"layer": "L1", "method": "applescript"},
    "Messages": {"layer": "L1", "method": "applescript"},
    "Terminal": {"layer": "L1", "method": "applescript"},
    "iTerm": {"layer": "L1", "method": "applescript"},
    "System Preferences": {"layer": "L1", "method": "applescript"},

    # L2: Playwright MCP 控制
    "Gmail": {"layer": "L2", "method": "playwright"},
    "Google Docs": {"layer": "L2", "method": "playwright"},
    "Notion": {"layer": "L2", "method": "playwright"},
    "Jira": {"layer": "L2", "method": "playwright"},
    "GitHub Web": {"layer": "L2", "method": "playwright"},

    # L3: CLI-Anything 控制
    "GIMP": {"layer": "L3", "method": "cli-anything", "cli": "cli-gimp"},
    "Blender": {"layer": "L3", "method": "cli-anything", "cli": "cli-blender"},
    "LibreOffice": {"layer": "L3", "method": "cli-anything", "cli": "cli-libreoffice"},
    "OBS": {"layer": "L3", "method": "cli-anything", "cli": "cli-obs"},

    # L4: Computer Use 兜底
    "_default": {"layer": "L4", "method": "computer_use"},
}

def _handle_control_software(args, **kwargs):
    app = args.get("app")
    action = args.get("action")

    strategy = APP_CONTROL_STRATEGY.get(app, APP_CONTROL_STRATEGY["_default"])

    if strategy["layer"] == "L1":
        return _execute_applescript(app, action, args)
    elif strategy["layer"] == "L2":
        return _execute_playwright(app, action, args)
    elif strategy["layer"] == "L3":
        return _execute_cli(strategy["cli"], action, args)
    else:
        return _execute_computer_use(app, action, args)
```

## 常用操作速查表

### 系统操作

| 操作 | 命令 |
|------|------|
| 打开应用 | `osascript -e 'tell application "{app}" to activate'` |
| 关闭应用 | `osascript -e 'tell application "{app}" to quit'` |
| 调音量 | `osascript -e 'set volume output volume {0-100}'` |
| 静音 | `osascript -e 'set volume output muted to true'` |
| 锁屏 | `pmset displaysleepnow` |
| 截图 | `screencapture -x /tmp/screenshot.png` |
| 打开文件 | `open {path}` |
| 打开 URL | `open {url}` |
| 通知中心 | `osascript -e 'display notification "{msg}" with title "{title}"'` |
| Dark Mode | `osascript -e 'tell application "System Events" to tell appearance preferences to set dark mode to {true/false}'` |

### 文件操作

| 操作 | 命令 |
|------|------|
| 打开 Finder | `open {path}` |
| 显示文件信息 | `mdls {path}` |
| 搜索文件 | `mdfind "kMDItemFSName == '*.pdf'"` |
| 压缩 | `ditto -c -k --sequesterRsrc --keepParent {src} {dst}.zip` |
| 解压 | `ditto -x -k {src}.zip {dst}` |
