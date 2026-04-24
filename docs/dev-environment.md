# 开发环境搭建指南

## 当前系统环境

| 项目 | 版本 | 路径 |
|------|------|------|
| macOS | Tahoe 26.4.1 | — |
| 架构 | Apple Silicon (arm64) | — |
| Node.js | v25.9.0 | `/opt/homebrew/bin/node` |
| npm | 11.13.0 | — |
| Python (系统) | 3.9.6 | `/usr/bin/python3`（不使用） |
| Python (uv) | 3.13.13 | `~/.local/share/uv/python/cpython-3.13-macos-aarch64-none/` |
| uv | 0.11.7 | `~/.local/bin/uv` |
| Homebrew | 5.1.7 | `/opt/homebrew/` |
| Rust | 1.95.0 (stable) | `~/.cargo/bin/rustc` |
| Cargo | 1.95.0 | `~/.cargo/bin/cargo` |
| Tauri CLI | 2.10.1 | `~/.cargo/bin/cargo-tauri` |

## 环境隔离策略

本项目使用 **uv** 做 Python 环境隔离，所有 Python 相关操作都通过 `uv run` 执行。

```
dudu/
├── agent/                  # Python Agent（uv 管理）
│   ├── pyproject.toml      # 依赖声明
│   ├── uv.lock             # 锁文件（提交到 git）
│   ├── .python-version     # Python 3.13
│   └── .venv/              # 虚拟环境（不提交）
│
├── src-tauri/              # Rust 后端（cargo 管理）
│   └── Cargo.toml
│
├── src/                    # React 前端（npm 管理）
│   └── package.json
│
└── .gitignore
```

**原则**：
- Python 依赖用 `uv add`，不用 `pip install`
- 运行 Python 用 `uv run`，不直接调用 `python`
- `uv.lock` 提交到 git，`.venv/` 不提交
- 每个开发者 clone 后只需 `uv sync` 即可还原环境

## 第一步：安装前置工具

### 1. Rust（Tauri v2 必需）

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"

# 验证
rustc --version   # 需要 >= 1.77.2
cargo --version
```

### 2. Tauri CLI v2

```bash
cargo install tauri-cli --version "^2"

# 验证
cargo tauri --version
```

### 3. uv（如果还没装）

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh

# 验证
uv --version   # 当前 0.11.7
```

### 4. Node.js（已有 v25.9.0 ✅）

如果没有：
```bash
brew install node
```

## 第二步：初始化项目环境

### Python Agent 环境

```bash
cd dudu/agent

# 安装依赖（自动创建 .venv + 安装所有包）
uv sync

# 验证
uv run python --version          # Python 3.13.13
uv run python -c "import websockets; print('OK')"
```

### 添加新依赖

```bash
cd dudu/agent

# 添加运行时依赖
uv add <package>

# 添加开发依赖
uv add --group dev <package>

# 示例：后续需要添加的
# uv add anthropic          # LLM API
# uv add aiohttp            # HTTP 客户端
# uv add pydantic           # 数据校验
```

### 运行 Python 代码

```bash
cd dudu/agent

# 始终用 uv run，不要直接 python
uv run python main.py
uv run pytest
uv run ruff check .
```

### React 前端环境（Phase 1 时创建）

```bash
cd dudu

# 创建 Tauri v2 + React + TypeScript 项目
npm create tauri-app@latest . -- --template react-ts

# 安装前端依赖
npm install
```

## 常用命令速查

```bash
# === Python Agent ===
cd dudu/agent
uv sync                    # 安装/同步依赖
uv add <pkg>               # 添加依赖
uv run python main.py      # 运行 Agent
uv run pytest              # 跑测试
uv run ruff check .        # 代码检查

# === Tauri 前端 + Rust（Phase 1 后可用）===
cd dudu
npm run tauri dev           # 开发模式
npm run tauri build         # 打包
cargo tauri icon            # 生成图标

# === 环境诊断 ===
uv python list --only-installed   # 查看已安装的 Python
uv pip list                       # 查看当前环境的包
uv tree                           # 依赖树
```

## 注意事项

1. **不要用系统 Python (3.9.6)**：太旧，Hermes-Agent 需要 >= 3.11
2. **不要用 pip install**：所有依赖通过 `uv add` 管理，保证 lock 文件一致
3. **Hermes-Agent 集成**：后续通过 `uv add -e ../hermes-agent` 以 editable 模式引入，或直接 `uv add hermes-agent`（如果发布到 PyPI）
