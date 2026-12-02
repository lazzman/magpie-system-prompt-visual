import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = new URL("../page/", import.meta.url)
const assets = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
  ["/style.css", ["style.css", "text/css; charset=utf-8"]],
  ["/icon.svg", ["icon.svg", "image/svg+xml"]],
])

export const previewSeed = {
  system_prompt: "请使用用户的语言回答。\n保持简洁、准确，在不确定时明确说明。\n优先提供可以直接执行的建议。",
  override: true,
  position: "append",
  channels: {
    openai: { modelOverrides: { "gpt-5.2": {}, "gpt-5.2-codex": { system_prompt: "先理解现有代码，再做最小且可验证的修改。", override: true } } },
    anthropic: { system_prompt: "请用简体中文回答，保留必要的技术术语。", modelOverrides: { "claude-sonnet-4-5": {} } },
    deepseek: {},
  },
}

export const previewModels = {
  version: 1,
  providers: [
    { id: "openai", models: [{ id: "gpt-5.2" }, { id: "gpt-5.2-codex" }, { id: "vendor/discovered-model" }] },
    { id: "anthropic", models: [{ id: "claude-sonnet-4-5" }, { id: "vendor/shared-model" }] },
    { id: "deepseek", models: [{ id: "deepseek-chat" }, { id: "vendor/shared-model" }] },
  ],
  agents: [
    { id: "codex", name: "Codex" },
    { id: "dsh", name: "DeepSeek Harness" },
  ],
}

export async function startDevServer({ port = 3493 } = {}) {
  const server = createServer(async (request, response) => {
    const authority = "127.0.0.1:" + server.address().port
    if (![authority, "localhost:" + server.address().port].includes(request.headers.host)) { response.writeHead(403); response.end(); return }
    if (!["GET", "HEAD"].includes(request.method)) { response.writeHead(405); response.end(); return }
    response.setHeader("Cache-Control", "no-store")
    response.setHeader("X-Content-Type-Options", "nosniff")
    response.setHeader("Referrer-Policy", "no-referrer")
    response.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'")
    const pathname = new URL(request.url, "http://" + authority).pathname
    if (pathname === "/model-catalog.js") {
      response.setHeader("Content-Type", "text/javascript; charset=utf-8")
      response.end(request.method === "HEAD" ? undefined : "globalThis.systemPromptModelCatalog = " + JSON.stringify(previewModels) + ";")
      return
    }
    if (pathname === "/_magpie/bridge.js") {
      response.setHeader("Content-Type", "text/javascript; charset=utf-8")
      const script = '(() => { const initial = ' + JSON.stringify(previewSeed) + '; const key = "system-prompt-visual-preview-v1"; let saved = initial; try { saved = JSON.parse(localStorage.getItem(key)) || initial } catch {} window.magpie = { preview: true, ready: Promise.resolve(), theme: { dark: matchMedia("(prefers-color-scheme: dark)").matches }, onTheme(callback) { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", event => callback({dark:event.matches})) }, async read(name) { if (name !== "providers:list") throw new Error("不支持的读取"); return [{id:"openai",name:"OpenAI"},{id:"anthropic",name:"Anthropic"},{id:"deepseek",name:"DeepSeek"}] }, options: { async get() { return JSON.parse(JSON.stringify(saved)) }, async set(value) { localStorage.setItem(key, JSON.stringify(value)); saved = JSON.parse(JSON.stringify(value)); return JSON.parse(JSON.stringify(saved)) } } } })();'
      response.end(request.method === "HEAD" ? undefined : script)
      return
    }
    const asset = assets.get(pathname)
    if (!asset) { response.writeHead(404); response.end("资源不存在"); return }
    try {
      const content = await readFile(new URL(asset[0], root))
      response.setHeader("Content-Type", asset[1])
      response.end(request.method === "HEAD" ? undefined : content)
    } catch { response.writeHead(500); response.end("请先运行 npm run build"); }
  })
  await new Promise((accept, reject) => { server.once("error", reject); server.listen(port, "127.0.0.1", accept) })
  return server
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await startDevServer({ port: Number(process.env.PORT || 3493) })
  console.log("本地预览：http://127.0.0.1:" + server.address().port + "（仅示例数据，不连接真实 Magpie）")
}
