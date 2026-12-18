const crypto = require("node:crypto");
const vscode = require("vscode");

const ALLOWED_ORIGINS = new Set(["https://www.bullmodel.com", "https://discord.gg"]);

const FALLBACK_MODELS = [
  { id: "deepseek-v4.1-flash-1017", name: "DeepSeek V4.1 Flash 1017", prov: "deepseek", in: 0.033848, out: 0.157506, cache: 0.000677, tps: 243.4, coding: true },
  { id: "deepseek-v4.1-flash", name: "DeepSeek V4.1 Flash", prov: "deepseek", in: 0.005776, out: 0.023106, cache: 0.000117, tps: 243.4, coding: true },
  { id: "glm-4.7-flash", name: "GLM 4.7 Flash", prov: "zhipu", in: 0.000485, out: 0.003201, cache: 0.000073, tps: 180.3, coding: false },
  { id: "qwen3-coder-next", name: "Qwen3 Coder Next", prov: "alibaba", in: 0.0024, out: 0.016, cache: 0.0014, tps: 443.7, coding: true },
  { id: "claude-haiku-4.5", name: "Claude Haiku 4.5", prov: "anthropic", in: 0.503283, out: 2.516415, cache: 0.050328, tps: 243.4, coding: true },
  { id: "claude-sonnet-5.5", name: "Claude Sonnet 5.5", prov: "anthropic", in: 1.5184, out: 7.592, cache: 0.07592, tps: 180.3, coding: true },
  { id: "claude-opus-4.6", name: "Claude Opus 4.6", prov: "anthropic", in: 3.5992, out: 17.996, cache: 0.35992, tps: 29.8, coding: true },
  { id: "gpt-5.2-codex", name: "GPT-5.2 Codex", prov: "openai", in: 1.4, out: 11.2, cache: 0.14, tps: 808.4, coding: true },
  { id: "gpt-6.2-sol", name: "GPT-6.2 Sol", prov: "openai", in: 0.0624, out: 0.312, cache: 0.00312, tps: 73.3, coding: true },
  { id: "nvidia-nemotron-3-nano-30b-a3b", name: "NVIDIA Nemotron 3 Nano 30B", prov: "nvidia", in: 0.000864, out: 0.003456, cache: 0.000173, tps: 1988.1, coding: false }
];

async function fetchLiveModels() {
  try {
    const pcRes = await fetch(`https://www.bullmodel.com/assets/price-compare.json?t=${Date.now()}`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!pcRes.ok) return FALLBACK_MODELS;
    const pc = await pcRes.json();
    const priority = new Map([
      ["deepseek-v4.1-flash-1017", 1],
      ["claude-sonnet-5.5", 2],
      ["claude-opus-4.6", 3],
      ["gpt-5.2-codex", 4],
      ["qwen3-coder-next", 5],
      ["claude-haiku-4.5", 6],
      ["deepseek-v4.1-flash", 7],
      ["gpt-6.2-sol", 8],
      ["glm-4.7-flash", 9]
    ]);
    const list = [];
    for (const m of pc.models || []) {
      if (!m || !m.id || m.inStock === false) continue;
      const ourIn = Number(m.ourIn ?? 0);
      const ourOut = Number(m.ourOut ?? 0);
      if (ourIn <= 0 && ourOut <= 0) continue;
      const isCoding = /(codex|claude-opus|claude-sonnet|claude-haiku|deepseek-v4|qwen3-coder|devstral|gpt-6)/i.test(m.id) &&
        !/(uncensor|abliterat|heretic|dolphin|role-play)/i.test(m.id);
      list.push({
        id: m.id,
        name: m.id,
        prov: m.prov || "other",
        in: ourIn,
        out: ourOut,
        cache: m.cacheIn != null ? Number(m.cacheIn) : null,
        tps: m.tps != null ? Number(m.tps) : null,
        disc: m.disc != null ? Number(m.disc) : null,
        coding: isCoding
      });
    }
    list.sort((a, b) => (priority.get(a.id) ?? 999) - (priority.get(b.id) ?? 999) || a.in - b.in);
    return list.length > 0 ? list : FALLBACK_MODELS;
  } catch {
    return FALLBACK_MODELS;
  }
}

class BullModelHubProvider {
  constructor(context) {
    this._context = context;
    this._view = null;
  }

  resolveWebviewView(webviewView) {
    this._view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this._context.extensionUri, "media")]
    };
    webviewView.webview.html = this._renderHtml(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(async (msg) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "copy" && typeof msg.text === "string") {
        await vscode.env.clipboard.writeText(msg.text);
        vscode.window.showInformationMessage("Copied to clipboard (BullModel Hub)");
      } else if (msg.type === "open" && typeof msg.url === "string") {
        try {
          const u = new URL(msg.url);
          if (ALLOWED_ORIGINS.has(u.origin)) {
            await vscode.env.openExternal(vscode.Uri.parse(u.toString()));
          }
        } catch {
          // Ignore malformed URLs safely
        }
      } else if (msg.type === "refresh") {
        const models = await fetchLiveModels();
        webviewView.webview.postMessage({ type: "models", models });
      }
    });

    fetchLiveModels().then((models) => {
      if (this._view) {
        this._view.webview.postMessage({ type: "models", models });
      }
    });
  }

  _renderHtml(webview) {
    const nonce = crypto.randomBytes(16).toString("hex");
    const iconUri = webview.asWebviewUri(vscode.Uri.joinPath(this._context.extensionUri, "media", "icon.png"));
    const initJson = JSON.stringify(FALLBACK_MODELS).replace(/</g, "\\u003c");
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} data:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BullModel API Hub</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 12px;
    font-family: var(--vscode-font-family, system-ui, sans-serif);
    font-size: 12.5px; line-height: 1.45;
    color: var(--vscode-foreground);
    background: var(--vscode-sideBar-background, transparent);
  }
  .hdr { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-bottom: 10px; border-bottom: 1px solid var(--vscode-panel-border, rgba(128,128,128,.2)); margin-bottom: 10px; }
  .brand { display: flex; align-items: center; gap: 8px; }
  .brand img { width: 24px; height: 24px; border-radius: 6px; }
  .brand b { display: block; font-size: 13px; }
  .brand small { display: block; font-size: 11px; color: var(--vscode-descriptionForeground); }
  .card { border: 1px solid var(--vscode-panel-border, rgba(128,128,128,.25)); border-radius: 8px; padding: 10px; margin-bottom: 10px; background: var(--vscode-editorWidget-background, rgba(128,128,128,.06)); }
  .btns { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
  button, select, input { font-family: inherit; font-size: 12px; }
  .btn { cursor: pointer; border: 1px solid var(--vscode-button-border, transparent); background: var(--vscode-button-secondaryBackground, rgba(128,128,128,.18)); color: var(--vscode-button-secondaryForeground, inherit); padding: 5px 9px; border-radius: 5px; font-weight: 600; }
  .btn:hover { opacity: .9; }
  .btn-primary { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
  .tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 10px; }
  .tab { cursor: pointer; border: 1px solid var(--vscode-panel-border, rgba(128,128,128,.25)); background: transparent; color: var(--vscode-descriptionForeground); padding: 6px; border-radius: 6px; font-weight: 600; }
  .tab.active { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border-color: transparent; }
  .pills { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
  .pill { cursor: pointer; border: 1px solid var(--vscode-panel-border, rgba(128,128,128,.3)); background: transparent; color: var(--vscode-descriptionForeground); padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; }
  .pill.active { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border-color: transparent; }
  label { display: block; font-size: 11px; color: var(--vscode-descriptionForeground); margin: 8px 0 4px; font-weight: 600; }
  label:first-child { margin-top: 0; }
  select, input { width: 100%; padding: 6px 8px; border-radius: 5px; border: 1px solid var(--vscode-input-border, rgba(128,128,128,.3)); background: var(--vscode-input-background); color: var(--vscode-input-foreground); }
  pre { margin: 8px 0 0; padding: 9px; border-radius: 6px; background: var(--vscode-textCodeBlock-background, rgba(0,0,0,.22)); font-family: var(--vscode-editor-font-family, monospace); font-size: 11px; white-space: pre-wrap; word-break: break-all; }
  .m-item { border: 1px solid var(--vscode-panel-border, rgba(128,128,128,.2)); border-radius: 6px; padding: 8px; margin-bottom: 6px; cursor: pointer; }
  .m-item:hover { border-color: var(--vscode-focusBorder); }
  .m-id { font-family: var(--vscode-editor-font-family, monospace); font-weight: 700; font-size: 11.5px; word-break: break-all; }
  .m-meta { font-size: 11px; color: var(--vscode-descriptionForeground); margin-top: 3px; }
  .hidden { display: none; }
</style>
</head>
<body>
  <div class="hdr">
    <div class="brand">
      <img src="${iconUri}" alt="BullModel">
      <div><b>BullModel API Hub</b><small id="subCnt">Live LLM Gateway · OpenAI &amp; Anthropic</small></div>
    </div>
    <button class="btn" id="btnRefresh" type="button" title="Sync live rates">Sync</button>
  </div>

  <div class="card">
    <div style="font-weight:700">Unified Gateway · 220+ Live AI Models</div>
    <div style="font-size:11px;color:var(--vscode-descriptionForeground);margin-top:2px">OpenAI &amp; Anthropic protocols · Prefix cache discounts</div>
    <div class="btns">
      <button class="btn btn-primary" data-url="https://www.bullmodel.com/console/sign-in?utm_source=vscode&utm_medium=extension">Get API Key</button>
      <button class="btn" data-url="https://www.bullmodel.com/models/?utm_source=vscode&utm_medium=extension">Models</button>
      <button class="btn" data-url="https://www.bullmodel.com/docs/?utm_source=vscode&utm_medium=extension">Docs</button>
      <button class="btn" data-url="https://discord.gg/7Ga5FXStjb">Discord ($1)</button>
    </div>
  </div>

  <div class="tabs">
    <button class="tab active" id="tabSetup" type="button">1-Click Setup</button>
    <button class="tab" id="tabModels" type="button">Rates &amp; $1 Calc</button>
  </div>

  <div id="viewSetup" class="card">
    <label for="selClient">Target Client / IDE</label>
    <select id="selClient">
      <option value="cline">Cline / Roo Code / Kilo Code</option>
      <option value="cc-bash">Claude Code (Bash / macOS / Linux)</option>
      <option value="cc-ps">Claude Code (PowerShell / Windows)</option>
      <option value="codex">Codex CLI</option>
      <option value="opencode">OpenCode</option>
      <option value="dsh">DeepSeek Harness</option>
      <option value="python">Python OpenAI SDK</option>
    </select>
    <label for="selModel">Model</label>
    <select id="selModel"></select>
    <label for="inpKey">API Key (local preview only — never saved)</label>
    <input id="inpKey" type="text" placeholder="sk-your-bullmodel-api-key">
    <pre id="codeOut"></pre>
    <div class="btns">
      <button class="btn btn-primary" id="btnCopy" type="button">Copy Config</button>
      <button class="btn" data-url="https://www.bullmodel.com/docs/?utm_source=vscode&utm_medium=extension" type="button">Agent Docs</button>
    </div>
  </div>

  <div id="viewModels" class="hidden">
    <div class="card">
      <label for="inpSearch">Search Models</label>
      <input id="inpSearch" type="text" placeholder="deepseek, claude, codex, qwen...">
      <label for="inpBudget">Budget (USD)</label>
      <input id="inpBudget" type="number" min="0.1" step="0.5" value="1">
      <div class="pills" id="filterPills">
        <button class="pill active" data-filter="all" type="button">All</button>
        <button class="pill" data-filter="coding" type="button">Coding</button>
        <button class="pill" data-filter="budget" type="button">Ultra-Budget</button>
        <button class="pill" data-filter="fastest" type="button">Fastest</button>
      </div>
    </div>
    <div id="mList"></div>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    let MODELS = ${initJson};
    let activeFilter = "all";

    const selClient = document.getElementById("selClient");
    const selModel = document.getElementById("selModel");
    const inpKey = document.getElementById("inpKey");
    const codeOut = document.getElementById("codeOut");
    const btnCopy = document.getElementById("btnCopy");

    function fmtUsd(v) {
      if (v == null || v <= 0) return "—";
      if (v < 0.01) return "$" + v.toFixed(6).replace(/0+$/, "").replace(/\\.$/, "");
      if (v < 1) return "$" + v.toFixed(4).replace(/0+$/, "").replace(/\\.$/, "");
      return "$" + v.toFixed(2);
    }

    function fmtTok(millions) {
      if (!Number.isFinite(millions) || millions <= 0) return "0";
      return millions >= 1 ? millions.toFixed(1) + "M" : Math.round(millions * 1000) + "K";
    }

    function populateSelect() {
      const prev = selModel.value;
      selModel.innerHTML = "";
      MODELS.slice(0, 60).forEach((m) => {
        const opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = m.id + " (" + fmtUsd(m.in) + "/1M)";
        selModel.appendChild(opt);
      });
      if (prev && [...selModel.options].some((o) => o.value === prev)) selModel.value = prev;
    }

    function buildSnippet() {
      const c = selClient.value;
      const fallbackId = c.startsWith("cc-") ? "claude-sonnet-5.5" : "deepseek-v4.1-flash-1017";
      const mid = selModel.value || fallbackId;
      const k = inpKey.value.trim() || "sk-your-bullmodel-api-key";
      if (c === "cline") {
        return "API Provider: OpenAI Compatible\\nBase URL: https://api.bullmodel.com/v1\\nAPI Key: " + k + "\\nModel ID: " + mid;
      }
      if (c === "cc-bash") {
        return 'export ANTHROPIC_BASE_URL="https://api.bullmodel.com"\\nexport ANTHROPIC_AUTH_TOKEN="' + k + '"\\nexport ANTHROPIC_MODEL="' + mid + '"\\nclaude';
      }
      if (c === "cc-ps") {
        return '$env:ANTHROPIC_BASE_URL="https://api.bullmodel.com"\\n$env:ANTHROPIC_AUTH_TOKEN="' + k + '"\\n$env:ANTHROPIC_MODEL="' + mid + '"\\nclaude';
      }
      if (c === "codex" || c === "opencode") {
        return 'export OPENAI_BASE_URL="https://api.bullmodel.com/v1"\\nexport OPENAI_API_KEY="' + k + '"\\n# Model: ' + mid;
      }
      if (c === "dsh") {
        return "- id: llm-pi-ai\\n  config:\\n    provider: openai-completions\\n    baseURL: https://api.bullmodel.com/v1\\n    apiKeyEnv: BULLMODEL_API_KEY\\n    model: " + mid;
      }
      return 'from openai import OpenAI\\nclient = OpenAI(base_url="https://api.bullmodel.com/v1", api_key="' + k + '")\\nprint(client.chat.completions.create(model="' + mid + '", messages=[{"role":"user","content":"Hello!"}]).choices[0].message.content)';
    }

    function renderCode() { codeOut.textContent = buildSnippet(); }

    function renderList() {
      const q = document.getElementById("inpSearch").value.trim().toLowerCase();
      const budget = Math.max(0.01, Number(document.getElementById("inpBudget").value) || 1);
      const wrap = document.getElementById("mList");
      wrap.innerHTML = "";
      let items = MODELS.filter((m) => !q || m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q) || m.prov.toLowerCase().includes(q));
      if (activeFilter === "coding") {
        items = items.filter((m) => m.coding);
      } else if (activeFilter === "budget") {
        items = [...items].sort((a, b) => a.in - b.in);
      } else if (activeFilter === "fastest") {
        items = [...items].filter((m) => (m.tps || 0) > 0).sort((a, b) => (b.tps || 0) - (a.tps || 0));
      }
      items.slice(0, 50).forEach((m) => {
        const avg = ((m.in || 0) + (m.out || 0)) / 2;
        const stdTok = avg > 0 ? budget / avg : 0;
        let cachedTxt = "";
        if (m.cache != null && m.cache > 0) {
          const per6 = 4 * m.cache + (m.in || 0) + (m.out || 0);
          if (per6 > 0) cachedTxt = " / ~" + fmtTok((budget / per6) * 6) + " cached";
        }
        const div = document.createElement("div");
        div.className = "m-item";
        div.innerHTML = '<div class="m-id"></div><div class="m-meta"></div>';
        div.querySelector(".m-id").textContent = m.id;
        div.querySelector(".m-meta").textContent =
          "In " + fmtUsd(m.in) + " · Out " + fmtUsd(m.out) +
          (m.cache != null ? " · Cache " + fmtUsd(m.cache) : "") +
          " · $" + budget + " ~" + fmtTok(stdTok) + cachedTxt +
          (m.tps ? " · " + Math.round(m.tps) + " tok/s" : "");
        div.addEventListener("click", () => {
          vscode.postMessage({ type: "copy", text: m.id });
          const idEl = div.querySelector(".m-id");
          idEl.textContent = m.id + " (Copied)";
          setTimeout(() => { idEl.textContent = m.id; }, 1200);
        });
        wrap.appendChild(div);
      });
    }

    window.addEventListener("message", (ev) => {
      if (ev.data && ev.data.type === "models" && Array.isArray(ev.data.models)) {
        MODELS = ev.data.models;
        document.getElementById("subCnt").textContent = MODELS.length + " In-Stock Models · Live Sync";
        populateSelect();
        renderCode();
        renderList();
      }
    });

    document.querySelectorAll("[data-url]").forEach((el) => {
      el.addEventListener("click", () => vscode.postMessage({ type: "open", url: el.getAttribute("data-url") }));
    });
    btnCopy.addEventListener("click", () => {
      vscode.postMessage({ type: "copy", text: buildSnippet() });
      const orig = btnCopy.textContent;
      btnCopy.textContent = "Copied";
      setTimeout(() => { btnCopy.textContent = orig; }, 1200);
    });
    document.getElementById("btnRefresh").addEventListener("click", () => vscode.postMessage({ type: "refresh" }));
    selClient.addEventListener("change", renderCode);
    selModel.addEventListener("change", renderCode);
    inpKey.addEventListener("input", renderCode);
    document.getElementById("inpSearch").addEventListener("input", renderList);
    document.getElementById("inpBudget").addEventListener("input", renderList);
    document.querySelectorAll("#filterPills .pill").forEach((p) => {
      p.addEventListener("click", () => {
        document.querySelectorAll("#filterPills .pill").forEach((x) => x.classList.remove("active"));
        p.classList.add("active");
        activeFilter = p.getAttribute("data-filter") || "all";
        renderList();
      });
    });
    document.getElementById("tabSetup").addEventListener("click", () => {
      document.getElementById("tabSetup").classList.add("active");
      document.getElementById("tabModels").classList.remove("active");
      document.getElementById("viewSetup").classList.remove("hidden");
      document.getElementById("viewModels").classList.add("hidden");
    });
    document.getElementById("tabModels").addEventListener("click", () => {
      document.getElementById("tabModels").classList.add("active");
      document.getElementById("tabSetup").classList.remove("active");
      document.getElementById("viewModels").classList.remove("hidden");
      document.getElementById("viewSetup").classList.add("hidden");
      renderList();
    });

    populateSelect();
    renderCode();
    renderList();
  </script>
</body>
</html>`;
  }
}

function activate(context) {
  const provider = new BullModelHubProvider(context);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider("bullmodel.hubView", provider),
    vscode.commands.registerCommand("bullmodel.openHub", () => {
      vscode.commands.executeCommand("workbench.view.extension.bullmodel-sidebar");
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
