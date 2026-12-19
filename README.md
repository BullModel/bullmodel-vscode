# BullModel API Hub & Pricing (`bullmodel-gateway`)

[![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/BullModel.bullmodel-gateway?label=VS%20Code%20Marketplace&color=007ACC)](https://marketplace.visualstudio.com/items?itemName=BullModel.bullmodel-gateway)
[![OpenVSX](https://img.shields.io/open-vsx/v/BullModel/bullmodel-gateway?label=OpenVSX&color=c160ef)](https://open-vsx.org/extension/BullModel/bullmodel-gateway)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![VS Code >= 1.85](https://img.shields.io/badge/VS%20Code-%3E%3D1.85-007ACC.svg)](package.json)
[![Zero Telemetry](https://img.shields.io/badge/Telemetry-None-success.svg)](#security--privacy)

![BullModel Unified AI Gateway — 240+ Models, One API](https://www.bullmodel.com/share.jpg)

Unified sidebar companion for **BullModel** ([bullmodel.com](https://www.bullmodel.com/?utm_source=vscode&utm_medium=readme)) inside **VS Code**, **Cursor**, **Windsurf**, and OpenVSX-compatible editors. Generate ready-to-paste configurations for your coding agents, monitor live 1M-token pricing and throughput (`tok/s`), and estimate token runway before running multi-turn agent loops.

- **Install in VS Code**: [Visual Studio Code Marketplace (`BullModel.bullmodel-gateway`)](https://marketplace.visualstudio.com/items?itemName=BullModel.bullmodel-gateway)
- **Install in Cursor / Windsurf / VSCodium**: [OpenVSX Registry (`BullModel/bullmodel-gateway`)](https://open-vsx.org/extension/BullModel/bullmodel-gateway)

---

## Key Capabilities

### 1. One-Click Coding Agent Configuration
Switch between tools cleanly without memorizing base URLs or protocol endpoints (`OpenAI /v1` vs. `Anthropic Messages`):

- **Cline / Roo Code / Kilo Code**: OpenAI-compatible provider config (`https://api.bullmodel.com/v1`)
- **Claude Code CLI** (Bash & PowerShell): Anthropic Messages endpoint (`https://api.bullmodel.com`)
- **Codex CLI & OpenCode**: Standard `OPENAI_BASE_URL` / `OPENAI_API_KEY` environment setup
- **DeepSeek Harness**: Ready-to-paste `llm-pi-ai` provider block
- **Python OpenAI SDK**: Drop-in `OpenAI(base_url=...)` client template

### 2. Live Market Rates & Throughput Inspector
Synchronizes live pricing (`Input`, `Output`, and `Prefix Cache Read` USD per 1M tokens) plus measured throughput (`tok/s`) from BullModel's public catalog (`220+` live models across Anthropic, OpenAI, DeepSeek, Google Gemini, Mistral, and Qwen) with automatic offline fallback.

### 3. `$1` Token Runway & Cache Simulator
Filter models across **All**, **Coding**, **Budget**, and **Fastest**, enter any USD budget, and inspect estimated standard vs. prefix-cached token capacity before launching long context sessions.

---

## Security & Privacy

- **Zero Telemetry**: No analytics, no IDE workspace inspection, and no outbound request logs.
- **No Credential Persistence**: Entering an optional `sk-...` key in the **1-Click Setup** preview field only updates the in-memory text snippet; it is never saved to disk, Workspace state, or transmitted externally.
- **Hardened Webview Sandbox**: Uses per-render cryptographic nonces (`script-src 'nonce-...'`), disables inline external scripts, and enforces an explicit `ALLOWED_ORIGINS` allowlist (`https://www.bullmodel.com`, `https://discord.gg`) before opening external links.

---

## Extension Commands & UI

- **Activity Bar**: Click the **BullModel Hub** icon to open the sidebar view (`bullmodel.hubView`).
- **Command Palette**: Run `BullModel: Open API Hub & Pricing` (`bullmodel.openHub`).

---

## Requirements

- Visual Studio Code `1.85.0` or higher (or compatible forks including Cursor, Windsurf, and VSCodium).
- Internet access is optional; live rates fall back cleanly to the bundled model snapshot when offline.

---

## Links & Ecosystem

- **Console & API Keys**: [bullmodel.com/console](https://www.bullmodel.com/console/sign-in?utm_source=vscode&utm_medium=readme)
- **Live Model Directory**: [bullmodel.com/models](https://www.bullmodel.com/models/?utm_source=vscode&utm_medium=readme)
- **Developer Documentation**: [bullmodel.com/docs](https://www.bullmodel.com/docs/?utm_source=vscode&utm_medium=readme)
- **MCP Server Companion**: [BullModel/bullmodel-mcp](https://github.com/BullModel/bullmodel-mcp)
- **Discord Community (`$1` Trial Code)**: [discord.gg/7Ga5FXStjb](https://discord.gg/7Ga5FXStjb)
