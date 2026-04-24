# 分阶段开发计划

## Phase 0：调研验证（2-3 天）— ✅ 已完成

> 2026-04-24 全部验证通过，无 blocker。

**目标**：验证所有关键链路能跑通，再决定是否投入开发。

### 0.1 跑通 Hermes-Agent CLI

```bash
cd /Users/duguangjin/Projects/harness_engineering/hermes-agent

# 安装依赖
pip install -e .

# 设置 API Key
export ANTHROPIC_API_KEY="sk-..."

# 启动对话
hermes chat
```

验证点：
- [ ] 能正常对话
- [ ] 能调用 terminal 工具执行 shell 命令
- [ ] 能调用 file 工具读写文件
- [ ] 能调用 web_search 工具搜索

### 0.2 跑通 Tauri 透明窗口

```bash
# 克隆参考项目
git clone https://github.com/crabnebula-dev/koi-pond.git
cd koi-pond
npm install
npm run tauri dev
```

验证点：
- [ ] 透明窗口正常显示
- [ ] 点击穿透工作正常（能点击到底层窗口）
- [ ] 角色在桌面上可拖动
- [ ] 始终置顶

### 0.3 验证 AppleScript 工具链

```bash
# 在 Hermes 中测试
hermes chat
> 帮我打开 Safari 访问 github.com

# 或直接终端测试
osascript -e 'tell application "Safari" to open location "https://github.com"'
```

验证点：
- [ ] 通过 Hermes terminal 工具执行 osascript 正常
- [ ] Safari 成功打开并访问指定 URL
- [ ] 没有权限报错

### 0.4 测试 Python WebSocket 通信

```bash
# 终端 1：启动简单 WebSocket Server
python -c "
import asyncio, websockets
async def handler(ws):
    async for msg in ws:
        print(f'Received: {msg}')
        await ws.send(f'Echo: {msg}')
asyncio.run(websockets.serve(handler, 'localhost', 8765))
"

# 终端 2：用 websocat 测试
websocat ws://localhost:8765
```

验证点：
- [ ] WebSocket 双向通信正常
- [ ] Tauri 能连接到 Python WebSocket Server

### 0.5 ⚠️ 验证 Tauri 透明窗口 DMG 打包后效果（2026-04 新增）

```bash
# 在 koi-pond 项目中打包
cd koi-pond
npm run tauri build

# 安装 DMG 并运行
open src-tauri/target/release/bundle/dmg/*.dmg
# 安装后启动，检查透明效果是否正常
```

验证点：
- [ ] DMG 打包后透明窗口仍然正常（如果不正常，需要应用 workaround）
- [ ] 如果失败，测试 `ActivationPolicy::Accessory` + 手动 `setBackgroundColor` workaround

### 0.6 ⚠️ 验证 tauri-nspanel 全空间可见（2026-04 新增）

```bash
# 创建测试项目或在 koi-pond 中集成 tauri-nspanel
# 验证 NSPanel 在 Stage Manager 和全屏 Space 下的表现
```

验证点：
- [ ] NSPanel 在所有桌面空间可见
- [ ] NSPanel 在全屏应用上方可见
- [ ] Stage Manager 模式下正常显示

### 0.7 ⚠️ 验证 Python 打包链路（2026-04 新增）

```bash
# 用 cx_Freeze 打包 Hermes-Agent 最小子集
cd /Users/duguangjin/Projects/harness_engineering/hermes-agent

# 创建最小测试脚本
cat > test_pack.py << 'EOF'
from run_agent import AIAgent
agent = AIAgent()
print("Agent loaded successfully")
EOF

# 用 cx_Freeze 打包
pip install cx_Freeze
cxfreeze test_pack.py --target-dir dist/

# 测量启动时间
time dist/test_pack
```

验证点：
- [ ] cx_Freeze 能成功打包（如果失败，尝试 PyInstaller）
- [ ] 打包后启动时间 < 10 秒
- [ ] 打包后体积记录（预期 200-500MB）

### 0.8 ⚠️ 验证 Tauri sidecar 进程生命周期（2026-04 新增）

验证点：
- [ ] Tauri 能启动 Python 进程
- [ ] Tauri 关闭时 Python 进程也正确退出
- [ ] Python 进程崩溃后 Tauri 能检测到并重启

---

## Phase 1：MVP — 能动能聊的桌面宠物（2-3 周）

> 产品目标：桌面上有一只会动的小宠物，能跟你聊天，有基本的情感表达。
> 不追求功能多，追求"第一眼就想养"。

### 1.1 Tauri 项目初始化

```bash
cd /Users/duguangjin/Projects/harness_engineering/dudu

# 创建 Tauri v2 项目
npm create tauri-app@latest -- --template react-ts

# 安装依赖
npm install
```

### 1.2 透明窗口 + 角色出场

- [ ] 配置 `tauri.conf.json`（透明、置顶、无装饰）
- [ ] 集成 `tauri-nspanel`（NSPanel 全空间可见）
- [ ] 点击穿透（`setIgnoreCursorEvents`）
- [ ] 一个简单的 Sprite 帧动画：idle（发呆）、walk（走路）、happy（开心）
- [ ] 拖拽角色移动
- [ ] **首次启动：蛋孵化动画 → Dudu 出现**（第一印象很重要）

### 1.3 WebSocket 通信层

- [ ] Rust 侧 WebSocket 客户端（连接 Python Agent）
- [ ] 启动时 token 认证
- [ ] 前端 `useAgent` Hook
- [ ] 消息协议 v1（含 version 字段）

### 1.4 Python Agent 入口

- [ ] 创建 `agent/main.py`：WebSocket Server + AIAgent 嵌入
- [ ] 线程安全队列回调
- [ ] SOUL.md — Dudu 的性格定义（撒娇、调皮、关心人）
- [ ] 基础工具集（terminal, file, web_search）

### 1.5 对话气泡 + 情感表达

- [ ] 增量流式气泡（已修正的 ChatBubble）
- [ ] Agent 返回 emotion → 宠物切换表情动画
- [ ] 基本情绪：happy / thinking / confused / sleepy
- [ ] 点击宠物 → 随机反应（开心蹦跳 / 歪头 / 打招呼）

### 1.6 全局快捷键输入框

- [ ] ⌘ + Shift + D → 弹出 Spotlight 风格输入框
- [ ] Dudu 跑到输入框旁边
- [ ] 输入后 Dudu 做出"收到"的动作

### 1.7 验证完整链路

```
用户按 ⌘+Shift+D，输入"你好呀"
→ Dudu 竖起耳朵（listening 动画）
→ Agent 思考（thinking 动画）
→ 气泡流式显示"你好呀主人！今天想聊什么？"
→ Dudu 开心蹦跳（happy 动画）
```

---

## Phase 2：性格养成 + 成长系统（2-3 周）

> 产品目标：让人想每天打开。Dudu 有记忆、有性格、会成长。

### 2.1 成长等级系统

- [ ] 经验值计算（对话 +5、完成任务 +20、学新技能 +50、每日登录 +10）
- [ ] 等级显示（Lv.1 蛋 → Lv.5 幼崽 → Lv.10 少年 → ...）
- [ ] 升级动画 + 通知
- [ ] 技能面板 UI — 展示已学会的技能卡片

### 2.2 性格系统

- [ ] 互动统计：聊天次数、工作次数、点击次数、忽略时长
- [ ] 性格维度计算：活泼度、粘人度、勤劳度、独立度
- [ ] 性格影响对话风格（System Prompt 动态注入）
- [ ] 性格影响空闲动画（话多的 Dudu 会自言自语）

### 2.3 持久记忆

- [ ] MEMORY.md — Dudu 的"日记"
- [ ] USER.md — Dudu 对你的了解（名字、习惯、喜好）
- [ ] 早上打招呼引用昨天的对话（"昨天你说想学 Rust，学得怎么样了？"）

### 2.4 丰富动画 + 空闲行为

- [ ] 动画状态机完善（idle/walk/think/speak/work/happy/confused/sleep）
- [ ] 空闲行为：随机走动、追蝴蝶、打瞌睡、在 Dock 上坐着晃脚
- [ ] 鼠标追踪（Dudu 好奇地看向鼠标）
- [ ] 连续工作 N 小时 → 主动提醒休息

### 2.5 Cron 主动行为

- [ ] 早上打招呼
- [ ] 长时间无交互 → 主动找你聊天
- [ ] 深夜还在用 → "又熬夜了…"

---

## Phase 3：轻度效率 + "跑过去指"（2-3 周）

> 产品目标：Dudu 不只是陪伴，还能帮你做点事。核心特色："跑过去指给你看"。

### 3.1 搜索 + "跑过去指"

- [ ] 用户问问题 → Dudu 打开浏览器搜索
- [ ] 获取目标窗口位置（Accessibility API）
- [ ] Dudu 角色动画"跑"到浏览器窗口旁边
- [ ] 伸出小爪子指向关键信息 + 气泡解释
- [ ] 这是 Dudu 的标志性交互，要做得流畅自然

### 3.2 技能学习（Hermes 核心能力）

- [ ] 启用 Hermes Skill 系统
- [ ] 预置技能：打开应用、搜索文件、控制音乐
- [ ] Agent 自动从操作中学习新技能
- [ ] 学会新技能时 → 开心动画 + "我学会了！"

### 3.3 多层软件控制

- [ ] `control_software` 智能路由工具
- [ ] L1 AppleScript（5 秒超时 + 自动降级）
- [ ] L3 CLI 备选
- [ ] 应用名称 → 控制策略映射表

### 3.4 插件系统基础

- [ ] 工具插件接口定义
- [ ] 社区技能包格式定义
- [ ] 一个示例插件：每日新闻摘要

---

## Phase 4：语音交互 + 社区化（3-4 周）

> 产品目标：能听能说，有声音的陪伴。开源社区基础设施。

### 4.1 语音识别

- [ ] macOS SFSpeechRecognizer 或 Whisper 集成
- [ ] 按住宠物说话 → 文字输入
- [ ] 语音唤醒词（"嘿 Dudu"）— 可选

### 4.2 语音合成

- [ ] TTS 集成（macOS 原生 say / 第三方 API）
- [ ] 说话时同步嘴巴动画
- [ ] 语音风格可配置（cute / cool / calm）

### 4.3 开源社区基础

- [ ] 皮肤包格式定义 + 加载机制
- [ ] 语音包格式定义
- [ ] 性格模板导入/导出
- [ ] 配置文件 `~/.dudu/config.yaml`

### 4.4 模型配置面板

- [ ] 支持 Anthropic / OpenAI / Ollama / 自定义 endpoint
- [ ] API Key 安全存储（macOS Keychain）
- [ ] 模型切换不丢失记忆和性格

---

## Phase 5：打磨 + 分发（1-2 周）

**目标**：可以分享给别人用。

### 5.1 系统集成

- [ ] 系统托盘菜单（显示/隐藏/设置/退出）
- [ ] 开机自启动（Login Items）
- [ ] 全局快捷键（呼出/隐藏/演示模式）
- [ ] 全屏模式自动缩小 / 隐藏

### 5.2 设置面板

- [ ] LLM 模型选择和 API Key 配置
- [ ] 宠物外观选择（不同皮肤/角色）
- [ ] 启用/禁用工具集
- [ ] 性格参数查看（不能直接改，要通过互动养成）

### 5.3 打包分发

- [ ] Tauri 打包 dmg (macOS)
- [ ] Python Agent 打包（cx_Freeze 目录模式优先 / PyInstaller 备选）
- [ ] 自动更新机制
- [ ] 首次启动引导（权限授权 + 模型配置 + 取名字）

### 5.4 角色扩展

- [ ] 多套角色皮肤系统
- [ ] Lottie 动画替换 Sprite
- [ ] Live2D 角色支持（可选）
- [ ] 社区皮肤包安装机制

---

## 时间线和里程碑（情感陪伴优先版）

```
Week 1:     Phase 0 调研验证（2-3 天）
            ✅ 所有关键链路验证通过

Week 2-4:   Phase 1 MVP — 能动能聊
            ✅ 桌面上有只会动的小宠物，能聊天，有表情
            ✅ 蛋孵化 → 第一次见面
            ✅ 全局快捷键输入框

Week 5-7:   Phase 2 性格养成 + 成长
            ✅ 等级系统、性格养成、持久记忆
            ✅ 空闲行为（追蝴蝶、打瞌睡、坐 Dock）
            ✅ 主动打招呼、提醒休息

Week 8-10:  Phase 3 轻度效率 + "跑过去指"
            ✅ 帮你搜东西，跑到浏览器旁边指给你看
            ✅ 技能学习、软件控制
            ✅ 插件系统基础

Week 11-14: Phase 4 语音 + 社区化
            ✅ 能听能说，有声音的陪伴
            ✅ 皮肤包、语音包、模型配置

Week 15-16: Phase 5 打磨 + 分发
            ✅ 可分发的完整桌面宠物应用
            ✅ 首次启动引导、社区皮肤安装
```

### 每个 Phase 的"一句话验收标准"

| Phase | 验收标准 |
|-------|---------|
| 0 | 所有技术链路跑通，没有 blocker |
| 1 | 给朋友看 5 秒，他说"好可爱，我也想要" |
| 2 | 用了一周后，觉得 Dudu 认识我了 |
| 3 | 对 Dudu 说"帮我查一下 X"，它跑过去指给我看 |
| 4 | 戴着耳机跟 Dudu 语音聊天，感觉像有个小伙伴 |
| 5 | 发给不懂技术的朋友，10 分钟内能跑起来 |

## 风险评估（2026-04 修订版）

| 风险 | 概率 | 影响 | 缓解措施 |
|------|------|------|---------|
| Tauri 透明窗口 DMG 打包后失效 | **高** | **高** | Phase 0 验证打包后效果，准备 workaround（setBackgroundColor + Accessory） |
| NSWindow 在 Stage Manager 下不可见 | **高** | **高** | 使用 tauri-nspanel 转为 NSPanel |
| AppleScript macOS Tahoe 超时 | **中** | **中** | 5 秒超时 + 自动降级到 CLI/Computer Use |
| Python 打包启动慢/体积大 | **中** | **高** | cx_Freeze 目录模式优先，Phase 0 验证打包链路 |
| Hermes AIAgent 改动量大 | 低 | 中 | 用直接嵌入方式，不改源码 |
| AppleScript 权限问题 | 高 | 低 | 安装时引导用户授权 |
| LLM API 成本过高 | 中 | 中 | 用 Sonnet 而非 Opus，工具调用减少轮次 |
| WebSocket 本地安全 | 中 | 中 | 启动时随机 token 认证 |
| macOS 版本兼容性 | 低 | 中 | 最低支持 macOS 13 Ventura |
