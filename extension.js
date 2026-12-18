const crypto = require("node:crypto");
const vscode = require("vscode");

const ALLOWED_ORIGINS = new Set(["https://www.bullmodel.com", "https://discord.gg"]);

const FALLBACK_MODELS = [
  { id: "deepseek-v4.1-flash-1017", name: "DeepSeek V4.1 Flash 1017", prov: "deepseek", in: 0.007892, out: 0.03683, cache: 0.000158, tps: 180.3, unc: false },
  { id: "deepseek-v4.1-flash-1214", name: "DeepSeek V4.1 Flash 1214", prov: "deepseek", in: 0.017958, out: 0.074822, cache: 0.00036, tps: 243.4, unc: false },
  { id: "mistral-5-nano", name: "Mistral 5 Nano", prov: "mistral", in: 0.02688, out: 0.0768, cache: 0.0032, tps: null, unc: false },
  { id: "muse-ember-1.1", name: "Muse Ember 1.1", prov: "other", in: 0.0336, out: 0.168, cache: 0.00096, tps: 1472.8, unc: false },
  { id: "mistral-5-flash", name: "Mistral 5 Flash", prov: "mistral", in: 0.05376, out: 0.1536, cache: 0.0064, tps: null, unc: false },
  { id: "deepseek-v4-1-flash-1017-uncensored", name: "DeepSeek V4.1 Flash 1017 Uncensored", prov: "uncensored", in: 0.264, out: 1.056, cache: 0.0066, tps: 243.4, unc: true },
  { id: "claude-haiku-4.5", name: "Claude Haiku 4.5", prov: "anthropic", in: 0.485298, out: 2.42649, cache: 0.04853, tps: 180.3, unc: false },
  { id: "abliteration-abliterated-model-large-flash-v2", name: "Abliterated Large Flash v2", prov: "uncensored", in: 1.2, out: 2.4, cache: 0.12, tps: null, unc: true },
  { id: "claude-opus-4.6", name: "Claude Opus 4.6", prov: "anthropic", in: 1.547992, out: 7.73996, cache: 0.1548, tps: 29.8, unc: false },
  { id: "gpt-5.2-codex", name: "GPT-5.2 Codex", prov: "openai", in: 2.38, out: 19.04, cache: 0.238, tps: 808.4, unc: false }
];

async function fetchLiveModels() {
  try {
    const pcRes = await fetch(`https://www.bullmodel.com/assets/price-compare.json?t=${Date.now()}`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!pcRes.ok) return FALLBACK_MODELS;
    const pc = await pcRes.json();
    const nameMap = new Map();
    const priority = new Map([
      ["deepseek-v4.1-flash-1017", 1],
      ["deepseek-v4.1-flash-1214", 2],
      ["muse-ember-1.1", 3],
      ["mistral-5-flash", 4],
      ["mistral-5-nano", 5],
      ["abliteration-abliterated-model-large-flash-v2", 6],
      ["deepseek-v4-1-flash-1017-uncensored", 7],
      ["claude-opus-4.6", 8],
      ["claude-haiku-4.5", 9],
      ["gpt-5.2-codex", 10]
    ]);
    const list = [];
    for (const m of pc.models || []) {
      if (!m || !m.id || m.inStock === false) continue;
      const ourIn = Number(m.ourIn ?? 0);
      const ourOut = Number(m.ourOut ?? 0);
      if (ourIn <= 0 && ourOut <= 0) continue;
      list.push({
        id: m.id,
        name: nameMap.get(m.id) || m.id,
        prov: m.prov || "other",
        in: ourIn,
        out: ourOut,
        cache: m.cacheIn != null ? Number(m.cacheIn) : null,
        tps: m.tps != null ? Number(m.tps) : null,
        disc: m.disc != null ? Number(m.disc) : null,
        unc: Boolean(m.uncensored) || m.prov === "uncensored" || /(uncensor|abliterat|heretic|dolphin|role-play)/i.test(m.id)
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
          // ignore malformed URL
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
      <div><b>BullModel API Hub</b><small id="subCnt">244+ Models · OpenAI &amp; Anthropic</small></div>
    </div>
    <button class="btn" id="btnRefresh" type="button" title="Sync live rates">Sync</button>
  </div>

  <div class="card">
    <div style="font-weight:700">1 Key · 244+ Mainstream &amp; Uncensored Models</div>
    <div style="font-size:11px;color:var(--vscode-descriptionForeground);margin-top:2px">First deposit +10% bonus ($10+) · $1 Discord trial code</div>
    <div class="btns">
      <button class="btn btn-primary" data-url="https://www.bullmodel.com/console/sign-in?utm_source=vscode&utm_medium=extension">Get API Key</button>
      <button class="btn" data-url="https://www.bullmodel.com/models/?utm_source=vscode&utm_medium=extension">Models</button>
      <button class="btn" data-url="https://www.bullmodel.com/models/?group=uncensored&utm_source=vscode&utm_medium=extension">Uncensored</button>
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
      <option value="codex">Codex CLI / OpenCode</option>
      <option value="python">Python OpenAI SDK</option>
    </select>
    <label for="selModel">Model</label>
    <select id="selModel"></select>
    <label for="inpKey">API Key (optional preview)</label>
    <input id="inpKey" type="text" placeholder="sk-your-bullmodel-api-key">
    <pre id="codeOut"></pre>
    <div class="btns">
      <button class="btn btn-primary" id="btnCopy" type="button">Copy Config</button>
      <button class="btn" data-url="https://www.bullmodel.com/docs/?utm_source=vscode&utm_medium=extension" type="button">Open Docs</button>
    </div>
  </div>

  <div id="viewModels" class="hidden">
    <div class="card">
      <label for="inpSearch">Search Models</label>
      <input id="inpSearch" type="text" placeholder="deepseek, claude, mistral, uncensored...">
      <label for="inpBudget">Budget (USD)</label>
      <input id="inpBudget" type="number" min="0.1" step="0.5" value="1">
    </div>
    <div id="mList"></div>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    let MODELS = ${initJson};

    const selClient = document.getElementById("selClient");
    const selModel = document.getElementById("selModel");
    const inpKey = document.getElementById("inpKey");
    const codeOut = document.getElementById("codeOut");

    function fmtUsd(v) {
      if (v == null || v <= 0) return "—";
      if (v < 0.01) return "$" + v.toFixed(6).replace(/0+$/, "").replace(/\\.$/, "");
      if (v < 1) return "$" + v.toFixed(4).replace(/0+$/, "").replace(/\\.$/, "");
      return "$" + v.toFixed(2);
    }

    function populateSelect() {
      const prev = selModel.value;
      selModel.innerHTML = "";
      MODELS.slice(0, 50).forEach((m) => {
        const opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = m.id + " (" + fmtUsd(m.in) + "/1M)";
        selModel.appendChild(opt);
      });
      if (prev && [...selModel.options].some((o) => o.value === prev)) selModel.value = prev;
    }

    function buildSnippet() {
      const c = selClient.value;
      const mid = selModel.value || "deepseek-v4.1-flash-1017";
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
      if (c === "codex") {
        return 'export OPENAI_BASE_URL="https://api.bullmodel.com/v1"\\nexport OPENAI_API_KEY="' + k + '"\\n# Model: ' + mid;
      }
      return 'from openai import OpenAI\\nclient = OpenAI(base_url="https://api.bullmodel.com/v1", api_key="' + k + '")\\nprint(client.chat.completions.create(model="' + mid + '", messages=[{"role":"user","content":"Hello!"}]).choices[0].message.content)';
    }

    function renderCode() { codeOut.textContent = buildSnippet(); }

    function renderList() {
      const q = document.getElementById("inpSearch").value.trim().toLowerCase();
      const budget = Math.max(0.01, Number(document.getElementById("inpBudget").value) || 1);
      const wrap = document.getElementById("mList");
      wrap.innerHTML = "";
      MODELS.filter((m) => !q || m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q) || m.prov.toLowerCase().includes(q))
        .slice(0, 50)
        .forEach((m) => {
          const avg = ((m.in || 0) + (m.out || 0)) / 2;
          const tok = avg > 0 ? budget / avg : 0;
          const est = tok >= 1 ? tok.toFixed(1) + "M" : Math.round(tok * 1000) + "K";
          const div = document.createElement("div");
          div.className = "m-item";
          div.innerHTML = '<div class="m-id"></div><div class="m-meta"></div>';
          div.querySelector(".m-id").textContent = m.id + (m.unc ? " [Uncensored]" : "");
          div.querySelector(".m-meta").textContent = "In " + fmtUsd(m.in) + "/1M · Out " + fmtUsd(m.out) + "/1M · $" + budget + " ~" + est + " tok" + (m.tps ? " · " + Math.round(m.tps) + " tok/s" : "");
          div.addEventListener("click", () => vscode.postMessage({ type: "copy", text: m.id }));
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
    document.getElementById("btnCopy").addEventListener("click", () => vscode.postMessage({ type: "copy", text: buildSnippet() }));
    document.getElementById("btnRefresh").addEventListener("click", () => vscode.postMessage({ type: "refresh" }));
    selClient.addEventListener("change", renderCode);
    selModel.addEventListener("change", renderCode);
    inpKey.addEventListener("input", renderCode);
    document.getElementById("inpSearch").addEventListener("input", renderList);
    document.getElementById("inpBudget").addEventListener("input", renderList);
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
