import { open, readdir, writeFile, rename, unlink } from "node:fs/promises"
import { join, resolve, basename } from "node:path"
import { homedir } from "node:os"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { constants } from "node:fs"
import { normalizeModels, normalizeAgents } from "../src/model-catalog.js"

const runFile = promisify(execFile)
const ANSI_PATTERN = /\x1b\[[0-9;]*[A-Za-z]/g
const KNOWN_AGENT_PAIRS = [
  ["claude", "Claude Code"],
  ["claude-desktop", "Claude Desktop"],
  ["claude-science", "Claude Science"],
  ["codex", "Codex"],
  ["gemini", "Gemini CLI"],
  ["agy", "Antigravity CLI"],
  ["antigravity", "Antigravity"],
  ["opencode", "OpenCode"],
  ["pi", "Pi"],
  ["aside", "Aside"],
  ["goose", "Goose"],
  ["cursor", "Cursor CLI"],
  ["cursor-local", "Cursor"],
  ["zed", "Zed"],
  ["vscode", "VS Code"],
  ["vscode-insiders", "VS Code Insiders"],
  ["vscodium", "VSCodium"],
  ["air", "JetBrains Air"],
  ["air-ide", "Air (JetBrains IDEs)"],
  ["copilot", "Copilot CLI"],
  ["crush", "Crush"],
  ["dsh", "DeepSeek Harness"],
  ["kimi", "Kimi Code"],
  ["qwen", "Qwen Code"],
  ["droid", "Droid"],
  ["cline", "Cline"],
  ["qoder", "Qoder"],
  ["qoder-cn", "Qoder CN"],
  ["zcode", "ZCode"],
  ["workbuddy", "WorkBuddy"],
  ["workbuddy-ai", "WorkBuddy AI"],
  ["codebuddy", "CodeBuddy"],
  ["open-code-review", "Open Code Review"],
  ["cindy", "Cindy"],
  ["cherrystudio", "Cherry Studio"],
  ["aionui", "AionUi"],
  ["alma", "Alma"],
  ["hermes", "Hermes"],
  ["omp", "OMP"],
  ["raycast", "Raycast"],
  ["obsidian", "Obsidian"],
  ["t3code", "T3 Code"],
]
const KNOWN_AGENT_NAMES = new Map(KNOWN_AGENT_PAIRS)
const KNOWN_AGENT_IDS = new Map(KNOWN_AGENT_PAIRS.map(([id, name]) => [name.toLowerCase(), id]))
const compactKey = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "")

export async function findMagpiePaths() {
  let configDirectory = join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "magpie")
  let cacheDirectory = join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "magpie", "models")
  try {
    const { stdout } = await runFile("magpie", ["data"], { timeout: 3000, maxBuffer: 16384, windowsHide: true })
    for (const line of stdout.split(/\r?\n/)) {
      if (line.startsWith("files: ")) {
        const files = line.slice(7).trim()
        if (files) configDirectory = files
      } else if (line.startsWith("cache: ")) {
        const cache = line.slice(7).trim()
        if (cache) cacheDirectory = join(cache, "models")
      }
    }
  } catch {}
  return { configDirectory, cacheDirectory }
}

export async function findModelCache() {
  return (await findMagpiePaths()).cacheDirectory
}

export function parseMagpieLs(output) {
  const displayByKey = new Map()
  const nativeActive = []
  const seenNative = new Set()
  if (typeof output !== "string" || !output.trim()) return { displayByKey, nativeActive }
  for (const rawLine of output.split(/\r?\n/)) {
    const clean = rawLine.replace(ANSI_PATTERN, "").trim()
    if (!clean) continue
    const columns = clean.split(/\s{2,}/)
    if (columns.length < 2) continue
    const name = columns[0].replace(/\s+hidden$/i, "").trim()
    const status = columns[1].trim()
    if (!name || !status) continue
    const key = compactKey(name)
    if (key && !displayByKey.has(key)) displayByKey.set(key, name)
    if (/^(?:CLI not found|not detected)$/i.test(status)) continue
    const isAdded = status === "magpie added"
    const isNativeProvider = /(?:^|·\s*)provider\s+(?:magpie|connected)(?:\s*·|$)/i.test(status)
    if (!isAdded && !isNativeProvider) continue
    const id = KNOWN_AGENT_IDS.get(name.toLowerCase())
    if (!id || seenNative.has(id)) continue
    seenNative.add(id)
    nativeActive.push({ id, name })
  }
  return { displayByKey, nativeActive }
}

let lastMagpieLsOutput = ""

async function runMagpieLs() {
  try {
    const { stdout } = await runFile("magpie", ["ls"], {
      timeout: 5000,
      maxBuffer: 65536,
      windowsHide: true,
      env: { ...process.env, NO_COLOR: "1" },
    })
    lastMagpieLsOutput = stdout
    return stdout
  } catch {
    return lastMagpieLsOutput
  }
}

export async function readEnabledAgents(configDirectory, { listOutput } = {}) {
  const active = new Map()
  if (typeof configDirectory === "string" && configDirectory) {
    let file
    try {
      file = await open(join(configDirectory, "applied.json"), constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
      const stat = await file.stat()
      if (stat.isFile() && stat.size <= 2 * 1024 * 1024) {
        const data = JSON.parse(await file.readFile("utf8"))
        if (data && typeof data === "object" && !Array.isArray(data)) {
          for (const [id, entry] of Object.entries(data)) {
            if (!id || id.length > 200 || /\s/.test(id) || !entry || typeof entry !== "object") continue
            const hasField = entry.fields && typeof entry.fields === "object" && Object.values(entry.fields).some((value) => typeof value === "string" && value.trim() !== "")
            if (entry.kept !== true && !hasField) continue
            active.set(id, { id, name: KNOWN_AGENT_NAMES.get(id) || id })
          }
        }
      }
    } catch {} finally { await file?.close() }
  }
  const output = listOutput === undefined ? await runMagpieLs() : listOutput
  const { displayByKey, nativeActive } = parseMagpieLs(output)
  const coveredNames = new Set()
  for (const agent of active.values()) {
    if (agent.name === agent.id) {
      const matched = displayByKey.get(compactKey(agent.id))
      if (matched) agent.name = matched
    }
    coveredNames.add(compactKey(agent.name))
  }
  for (const agent of nativeActive) {
    if (active.has(agent.id) || coveredNames.has(compactKey(agent.name))) continue
    active.set(agent.id, agent)
    coveredNames.add(compactKey(agent.name))
  }
  return normalizeAgents([...active.values()])
}

export async function readModelCatalog(cacheDirectory, configured = [], options = {}) {
  const providers = new Map(configured.map((provider) => [provider.id, { id: provider.id, models: normalizeModels(provider.models) }]))
  const agents = Array.isArray(options.agents)
    ? normalizeAgents(options.agents)
    : options.configDirectory !== undefined || options.listOutput !== undefined
      ? await readEnabledAgents(options.configDirectory, { listOutput: options.listOutput })
      : []
  let entries
  try { entries = await readdir(cacheDirectory, { withFileTypes: true }) }
  catch (error) { if (error.code === "ENOENT") return { version: 1, generatedAt: new Date().toISOString(), providers: [...providers.values()], agents }; throw error }
  entries.sort((left, right) => left.name.localeCompare(right.name))
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".json") || entry.name.includes("@")) continue
    const id = basename(entry.name, ".json")
    if (!id || id.length > 200) continue
    let file
    try {
      file = await open(join(cacheDirectory, entry.name), constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
      const stat = await file.stat()
      if (!stat.isFile() || stat.size > 8 * 1024 * 1024) continue
      const data = JSON.parse(await file.readFile("utf8"))
      if (!Array.isArray(data.models)) continue
      const models = normalizeModels(data.models)
      if (!models.length) continue
      const existing = providers.get(id)
      providers.set(id, { id, models: normalizeModels([...(existing?.models || []), ...models]) })
    } catch {} finally { await file?.close() }
  }
  return { version: 1, generatedAt: new Date().toISOString(), providers: [...providers.values()], agents }
}

const CATALOG_PREFIX = "globalThis.systemPromptModelCatalog = "

function semanticCatalogSignature(catalog) {
  if (!catalog || typeof catalog !== "object" || Array.isArray(catalog)) return JSON.stringify(catalog)
  const { generatedAt: _ignored, ...rest } = catalog
  return JSON.stringify(rest)
}

async function readPublishedCatalogSignature(target) {
  let file
  try {
    file = await open(target, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
    const stat = await file.stat()
    if (!stat.isFile() || stat.size > 8 * 1024 * 1024) return null
    const source = await file.readFile("utf8")
    if (!source.startsWith(CATALOG_PREFIX) || !source.endsWith(";\n")) return null
    const existing = JSON.parse(source.slice(CATALOG_PREFIX.length, -2))
    return semanticCatalogSignature(existing)
  } catch {
    return null
  } finally {
    await file?.close()
  }
}

export async function publishModelCatalog(catalog, target) {
  const nextSignature = semanticCatalogSignature(catalog)
  const previousSignature = await readPublishedCatalogSignature(target)
  if (previousSignature !== null && previousSignature === nextSignature) return false
  const text = JSON.stringify(catalog).replaceAll("<", "\\u003c").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029")
  const temporary = resolve(target) + "." + process.pid + ".tmp"
  try {
    await writeFile(temporary, CATALOG_PREFIX + text + ";\n", { mode: 0o600 })
    await rename(temporary, target)
    return true
  } finally { await unlink(temporary).catch(() => {}) }
}
