# Tauri v2 桌面宠物 UI 实现指南

## 1. 为什么选 Tauri v2 而不是 Electron

| 维度 | Tauri v2 | Electron |
|------|----------|----------|
| 安装包大小 | **~5MB** | ~150MB+ |
| 空闲内存 | **~30MB** | ~150MB+ |
| 运行时内存 | **~120MB** | ~300MB+ |
| 渲染引擎 | 系统 WebView (macOS: WKWebView) | 打包 Chromium |
| 后端语言 | Rust | Node.js |
| 启动速度 | 快 | 慢 |
| 桌面宠物验证 | BongoCat (17k stars), CodeWalkers, Koi Pond | 较少 |
| 透明窗口 | 原生支持 | 需要配置 |

**结论**：桌面宠物需要 24/7 后台常驻，Tauri 的低资源占用是刚需。

## 2. Tauri v2 透明窗口配置

> ⚠️ **2026-04 联网验证发现**：Tauri v2 的 `transparent(true)` 在 `tauri dev` 下正常，
> 但 DMG 打包后可能变成白色不透明（[GitHub #13415](https://github.com/tauri-apps/tauri/issues/13415)，open 状态）。
> Phase 0 必须验证打包后的透明效果，不能只测 dev 模式。
>
> Workaround：设置 `ActivationPolicy::Accessory` + 手动 `setBackgroundColor` 为透明 + 关闭 shadow。

### 2.1 窗口方案：NSPanel（而非默认 NSWindow）

标准 `NSWindow` 的 `visibleOnAllWorkspaces` 在 macOS Stage Manager 和全屏 Space 下不生效
（[GitHub #11488](https://github.com/tauri-apps/tauri/issues/11488)）。
必须使用 [`tauri-nspanel`](https://github.com/ahkohd/tauri-nspanel) 插件将窗口转为 NSPanel。

```toml
# src-tauri/Cargo.toml
[dependencies]
tauri-nspanel = { git = "https://github.com/ahkohd/tauri-nspanel", branch = "v2.1" }
```

```rust
// src-tauri/src/main.rs
use tauri_nspanel::cocoa::appkit::NSWindowCollectionBehavior;
use tauri_nspanel::WebviewWindowExt;

fn setup(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let window = app.get_webview_window("pet").unwrap();
    let panel = window.to_panel().unwrap();

    // 关键：全空间可见 + 全屏辅助 + 固定位置
    panel.set_collection_behaviour(
        NSWindowCollectionBehavior::NSWindowCollectionBehaviorCanJoinAllSpaces
        | NSWindowCollectionBehavior::NSWindowCollectionBehaviorStationary
        | NSWindowCollectionBehavior::NSWindowCollectionBehaviorFullScreenAuxiliary
    );

    // 非激活状态也接收键盘事件
    panel.set_becomes_key_only_if_needed(true);
    // 浮动面板级别（高于普通窗口）
    panel.set_level(tauri_nspanel::panel_level::FLOATING);

    Ok(())
}
```

### tauri.conf.json

```json
{
  "productName": "Dudu",
  "version": "0.1.0",
  "identifier": "com.dudu.desktop-pet",
  "app": {
    "macOSPrivateApi": true,
    "withGlobalTauri": true,
    "windows": [
      {
        "label": "pet",
        "title": "Dudu",
        "width": 256,
        "height": 256,
        "x": 800,
        "y": 600,
        "decorations": false,
        "transparent": true,
        "alwaysOnTop": true,
        "skipTaskbar": true,
        "resizable": false,
        "shadow": false,
        "visibleOnAllWorkspaces": true,
        "url": "index.html"
      }
    ],
    "security": {
      "csp": null
    }
  },
  "plugins": {
    "ws": {
      "urls": ["ws://localhost:8765"]
    }
  }
}
```

### macOS 关键配置说明

| 配置项 | 作用 | 注意 |
|--------|------|------|
| `macOSPrivateApi: true` | 启用透明窗口的 alpha 通道 | 必须开启，否则透明不生效 |
| `transparent: true` | 窗口背景透明 | |
| `decorations: false` | 去掉标题栏 | |
| `alwaysOnTop: true` | 始终在最前面 | |
| `skipTaskbar: true` | 不在 Dock 栏显示 | 配合系统托盘使用 |
| `visibleOnAllWorkspaces: true` | 所有桌面空间都可见 | |

## 3. 点击穿透（最关键的技术点）

桌面宠物必须**不挡住底层窗口的操作**，但**宠物本身又需要能被点击**。

### 方案：动态切换 hit-test

```typescript
// src/hooks/useClickThrough.ts
import { getCurrentWindow } from '@tauri-apps/api/window'

const appWindow = getCurrentWindow()

// 默认点击穿透（不拦截鼠标事件）
await appWindow.setIgnoreCursorEvents(true)

// 鼠标悬停在角色上时关闭穿透（允许交互）
const petElement = document.getElementById('pet')

petElement.addEventListener('mouseenter', () => {
  appWindow.setIgnoreCursorEvents(false)
})

petElement.addEventListener('mouseleave', () => {
  appWindow.setIgnoreCursorEvents(true)
})
```

### macOS hit-test trick

macOS 对完全透明像素的 hit-test 行为不一致。需要给透明层加一个极低透明度的背景色：

```css
/* global.css */
html, body {
  background: rgba(255, 255, 255, 0.01);  /* 关键 trick */
  overflow: hidden;
  margin: 0;
  padding: 0;
}

#pet-container {
  position: absolute;
  /* 角色定位 */
}
```

## 4. 角色动画实现

### 方案 A：Sprite Sheet 帧动画（MVP 推荐）

最简单直接，用预渲染的图片序列。

```
assets/sprites/
├── idle/          # 待机动画帧
│   ├── frame_0.png
│   ├── frame_1.png
│   └── ...
├── thinking/      # 思考动画帧
├── speaking/      # 说话动画帧
├── working/       # 工作动画帧
└── happy/         # 开心动画帧
```

```typescript
// src/animations/AnimationEngine.ts
export class AnimationEngine {
  private currentAnimation: string = 'idle'
  private frameIndex: number = 0
  private lastFrameTime: number = 0
  private fps: number = 12
  private element: HTMLImageElement

  constructor(element: HTMLImageElement) {
    this.element = element
    this.loop()
  }

  // 关键：用 requestAnimationFrame + 直接操作 DOM，不用 React state
  private loop = () => {
    requestAnimationFrame(this.loop)
    const now = performance.now()
    if (now - this.lastFrameTime < 1000 / this.fps) return
    this.lastFrameTime = now

    const frames = ANIMATIONS[this.currentAnimation]
    this.frameIndex = (this.frameIndex + 1) % frames.length
    // 直接操作 src，不触发 React re-render
    this.element.src = frames[this.frameIndex]
  }

  play(animation: string) {
    if (this.currentAnimation === animation) return
    this.currentAnimation = animation
    this.frameIndex = 0
  }
}
```

### 方案 B：Lottie 矢量动画（Phase 2）

更高质量，支持状态过渡：

```bash
npm install lottie-web
```

```typescript
import lottie from 'lottie-web'

const anim = lottie.loadAnimation({
  container: document.getElementById('pet'),
  renderer: 'svg',
  loop: true,
  autoplay: true,
  path: '/animations/idle.json',
})

// 切换动画
function switchAnimation(name: string) {
  anim.destroy()
  // 加载新动画...
}
```

### 方案 C：Live2D（Phase 4，最终形态）

最高质量，类似 VTuber 效果。需要 `pixi-live2d-display` 库。

## 5. 动画状态机

```typescript
// src/animations/StateMachine.ts
type PetState =
  | 'idle'        // 待机，偶尔眨眼/小动作
  | 'listening'   // 用户在说话/打字
  | 'thinking'    // LLM 在推理
  | 'speaking'    // 宠物在说话（流式输出中）
  | 'working'     // 执行工具中
  | 'happy'       // 任务成功
  | 'confused'    // 需要澄清/出错
  | 'sleeping'    // 长时间无交互
  | 'walking'     // 在屏幕上走动

interface Transition {
  from: PetState
  to: PetState
  trigger: string
  animation: string
}

const TRANSITIONS: Transition[] = [
  { from: 'idle',      to: 'listening', trigger: 'user_start_input',  animation: 'perk_up' },
  { from: 'listening', to: 'thinking',  trigger: 'agent_start_think', animation: 'think_start' },
  { from: 'thinking',  to: 'working',   trigger: 'agent_tool_call',  animation: 'work_start' },
  { from: 'thinking',  to: 'speaking',  trigger: 'agent_stream',     animation: 'speak_start' },
  { from: 'working',   to: 'happy',     trigger: 'tool_success',     animation: 'happy' },
  { from: 'working',   to: 'confused',  trigger: 'tool_error',       animation: 'confused' },
  { from: 'speaking',  to: 'idle',      trigger: 'agent_done',       animation: 'idle_start' },
  { from: 'happy',     to: 'idle',      trigger: 'timeout_3s',       animation: 'idle_start' },
  { from: 'confused',  to: 'idle',      trigger: 'timeout_3s',       animation: 'idle_start' },
  { from: 'idle',      to: 'sleeping',  trigger: 'idle_5min',        animation: 'sleep_start' },
  { from: 'sleeping',  to: 'idle',      trigger: 'user_click',       animation: 'wake_up' },
  { from: 'idle',      to: 'walking',   trigger: 'random_walk',      animation: 'walk' },
  { from: 'walking',   to: 'idle',      trigger: 'walk_done',        animation: 'idle_start' },
]
```

## 6. 对话气泡 UI

> ⚠️ **2026-04 修正**：原方案的打字机效果基于完整 `text` prop 做逐字显示，
> 但 Hermes 流式输出会不断发送 `agent_stream_delta`，`text` 持续变化导致 `useEffect` 反复重置。
> 已改为增量追加模式。

```tsx
// src/components/ChatBubble.tsx — 增量追加模式（修正版）
import { useEffect, useRef, useState } from 'react'

interface ChatBubbleProps {
  isVisible: boolean
  isStreaming: boolean  // 是否正在流式接收
}

export function ChatBubble({ isVisible, isStreaming }: ChatBubbleProps) {
  const [displayedText, setDisplayedText] = useState('')
  const bufferRef = useRef('')  // 缓冲区：已收到但未显示的文字
  const timerRef = useRef<number | null>(null)

  // 外部调用：追加流式增量
  const appendDelta = (delta: string) => {
    bufferRef.current += delta
  }

  // 逐字从缓冲区取出显示
  useEffect(() => {
    if (!isVisible) {
      setDisplayedText('')
      bufferRef.current = ''
      return
    }

    timerRef.current = window.setInterval(() => {
      if (bufferRef.current.length > 0) {
        const nextChar = bufferRef.current[0]
        bufferRef.current = bufferRef.current.slice(1)
        setDisplayedText(prev => prev + nextChar)
      }
    }, 50)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [isVisible])

  // 流式结束时，立即显示剩余缓冲区
  useEffect(() => {
    if (!isStreaming && bufferRef.current.length > 0) {
      setDisplayedText(prev => prev + bufferRef.current)
      bufferRef.current = ''
    }
  }, [isStreaming])

  if (!isVisible) return null

  return (
    <div className="chat-bubble">
      <p>
        {displayedText}
        {(isStreaming || bufferRef.current.length > 0) && <span className="cursor">|</span>}
      </p>
    </div>
  )
}
```

```css
/* 对话气泡样式 */
.chat-bubble {
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  background: white;
  border-radius: 16px;
  padding: 12px 16px;
  max-width: 300px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  font-size: 14px;
  line-height: 1.5;
  pointer-events: none;
  animation: fadeIn 0.3s ease;
}

/* 气泡尾巴 */
.chat-bubble::after {
  content: '';
  position: absolute;
  bottom: -8px;
  left: 50%;
  transform: translateX(-50%);
  border-left: 8px solid transparent;
  border-right: 8px solid transparent;
  border-top: 8px solid white;
}

.cursor {
  animation: blink 1s infinite;
}

@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateX(-50%) translateY(10px); }
  to { opacity: 1; transform: translateX(-50%) translateY(0); }
}
```

## 7. 拖拽宠物

```typescript
// src/hooks/useDrag.ts
import { getCurrentWindow } from '@tauri-apps/api/window'
import { ref } from 'vue' // 或 React useRef

export function useDrag() {
  let startX: number, startY: number

  const onMouseDown = async (e: MouseEvent) => {
    // 先关闭点击穿透
    await getCurrentWindow().setIgnoreCursorEvents(false)
    startX = e.screenX
    startY = e.screenY
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }

  const onMouseMove = async (e: MouseEvent) => {
    const deltaX = e.screenX - startX
    const deltaY = e.screenY - startY
    startX = e.screenX
    startY = e.screenY
    await getCurrentWindow().setPosition(
      // 用 PhysicalPosition 做增量移动
    )
  }

  const onMouseUp = async () => {
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
    // 恢复点击穿透
    await getCurrentWindow().setIgnoreCursorEvents(true)
  }

  return { onMouseDown }
}
```

## 8. 系统托盘

```rust
// src-tauri/src/tray.rs
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Manager,
};

pub fn setup_tray(app: &tauri::App) {
    let show = MenuItem::with_id(app, "show", "显示 Dudu", true, None::<&str>);
    let hide = MenuItem::with_id(app, "hide", "隐藏 Dudu", true, None::<&str>);
    let quit = MenuItem::with_id(app, "quit", "退出", true, None::<&str>);

    let menu = Menu::with_items(app, &[&show, &hide, &quit]).unwrap();

    TrayIconBuilder::new()
        .icon(app.default_window_icon().unwrap().clone())
        .menu(&menu)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => { /* 显示窗口 */ }
            "hide" => { /* 隐藏窗口 */ }
            "quit" => { app.exit(0); }
            _ => {}
        })
        .build(app)
        .unwrap();
}
```

## 9. Rust 侧 Agent Bridge

```rust
// src-tauri/src/agent_bridge.rs
use futures_util::{SinkExt, StreamExt};
use tokio_tungstenite::{connect_async, tungstenite::Message};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

#[derive(Serialize, Deserialize)]
struct WsMessage {
    #[serde(rename = "type")]
    msg_type: String,
    content: Option<String>,
    status: Option<String>,
}

pub struct AgentBridge {
    url: String,
}

impl AgentBridge {
    pub fn new(port: u16) -> Self {
        Self {
            url: format!("ws://localhost:{}", port),
        }
    }

    pub async fn connect(&self, app_handle: AppHandle) {
        let (ws_stream, _) = connect_async(&self.url)
            .await
            .expect("Failed to connect to Agent");

        let (mut write, mut read) = ws_stream.split();

        // 监听 Agent 消息并转发到 WebView
        while let Some(msg) = read.next().await {
            match msg {
                Ok(Message::Text(text)) => {
                    // 转发到前端
                    let _ = app_handle.emit("agent-message", &text);
                }
                _ => {}
            }
        }
    }

    pub async fn send_user_message(&mut self, text: String) {
        // 发送用户消息到 Agent
    }
}
```

## 10. 性能优化要点

| 优化 | 做法 | 原因 |
|------|------|------|
| 动画不走 React State | 用 `ref` + `requestAnimationFrame` 直接操作 DOM | 避免 re-render 开销 |
| 图片预加载 | 启动时加载所有 sprite 帧 | 避免切换动画时卡顿 |
| WebSocket 单连接 | 全局一个连接复用 | 避免频繁建立连接 |
| 角色尺寸控制 | Sprite 图不超过 256x256 | 内存和渲染效率 |
| 透明层最小化 | 只有角色区域做 hit-test | 减少穿透判断范围 |

## 11. macOS 权限需求

| 权限 | 原因 | 如何获取 |
|------|------|---------|
| 辅助功能 (Accessibility) | 全局鼠标事件、点击穿透 | 系统设置 → 隐私与安全 → 辅助功能 |
| 屏幕录制 | Computer Use 截图（Phase 4） | 系统设置 → 隐私与安全 → 屏幕录制 |
| 通知 | 主动提醒 | UNUserNotificationCenter |
| 麦克风 | 语音输入（Phase 4） | 系统设置 → 隐私与安全 → 麦克风 |
