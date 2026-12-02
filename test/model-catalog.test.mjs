import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, writeFile, readFile, mkdir, symlink, rm, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import { normalizeModels, mergeModels, normalizeAgents, mergeAgents } from "../src/model-catalog.js"
import { readModelCatalog, publishModelCatalog, parseMagpieLs, readEnabledAgents } from "../server/model-catalog.js"

test("模型目录仅保留标识名称，支持不同来源并精确去重", () => {
  assert.deepEqual(normalizeModels([{ ID: "vendor/a", Name: "A", key: "secret" }, { id: "vendor/a", name: "新版" }, "A", { id: "bad model" }, null]), [{ id: "vendor/a", name: "新版" }, { id: "A", name: "A" }])
  assert.deepEqual(normalizeModels({ test: { name: "测试", apiKey: "secret" } }), [{ id: "test", name: "测试" }])
  assert.deepEqual(mergeModels([{ id: "a" }, { id: "b" }], ["b", "manual"], "selected"), [{ id: "a", name: "a" }, { id: "b", name: "b" }, { id: "manual", name: "manual" }, { id: "selected", name: "selected" }])
})

test("Agent 目录仅保留精确标识和名称，合并开启状态与已有规则且区分大小写", () => {
  assert.deepEqual(
    normalizeAgents([{ ID: "codex", Name: "Codex", token: "secret" }, { id: "dsh", name: "DeepSeek Harness" }, "cindy", { id: "bad agent" }, null]),
    [{ id: "codex", name: "Codex" }, { id: "dsh", name: "DeepSeek Harness" }, { id: "cindy", name: "cindy" }],
  )
  assert.deepEqual(
    mergeAgents([{ id: "codex", name: "Codex" }, { id: "dsh", name: "DeepSeek Harness" }], ["claude", "codex", "Codex", '<agent "name">&中文']),
    [
      { id: "codex", name: "Codex", active: true },
      { id: "dsh", name: "DeepSeek Harness", active: true },
      { id: '<agent "name">&中文', name: '<agent "name">&中文', active: false },
      { id: "claude", name: "claude", active: false },
      { id: "Codex", name: "Codex", active: false },
    ],
  )
})

test("解析 magpie ls 输出，仅提取原生或导入开启的 Agent，忽略未开启与自身选项", () => {
  const output = [
    "  \x1b[1mClaude Code\x1b[0m           —  ·  effort —  ·  permission mode bypassPermissions  ~/.claude/settings.json",
    "  Claude Desktop        provider —  ·  gateway —                              ~/Library/Application Support/Claude/claude_desktop_config.json",
    "  Codex                 group/grok-4.7  ·  effort high  ·  sign-in api        ~/.codex/config.toml",
    "  CodeBuddy             CLI not found                                         ~/.codebuddy/models.json",
    "  Cindy                 magpie added                                          ~/Library/Application Support/Cindy",
    "  Cherry Studio         magpie cherrystudio add  to add magpie                ~/Library/Application Support/CherryStudio",
    "  Alma hidden           provider connected                                    ~/.alma/config.json",
    "  Open Code Review      magpie/group/gpt-6.2-sol                              ~/.opencodereview/config.json",
    "  ThinkRail             provider magpie                                       ~/.pi/agent/models.json",
  ].join("\n")
  const parsed = parseMagpieLs(output)
  assert.equal(parsed.displayByKey.get("opencodereview"), "Open Code Review")
  assert.equal(parsed.displayByKey.get("thinkrail"), "ThinkRail")
  assert.deepEqual(parsed.nativeActive, [
    { id: "cindy", name: "Cindy" },
    { id: "alma", name: "Alma" },
  ])
})

test("读取 applied.json 与 magpie ls 合并开启的 Agent，拒绝符号链接且不泄露字段值", async () => {
  const root = await mkdtemp(join(tmpdir(), "system-prompt-agents-"))
  try {
    await writeFile(join(root, "applied.json"), JSON.stringify({
      codex: { at: "2026-12-01T00:00:00Z", fields: { model: "group/secret-model" } },
      dsh: { at: "2026-12-01T00:00:00Z", kept: true, fields: {} },
      opencodereview: { at: "2026-12-01T00:00:00Z", fields: { model: "magpie/group/gpt" } },
      thinkrail: { at: "2026-12-01T00:00:00Z", fields: { provider: "magpie" } },
      disconnected: { at: "2026-12-01T00:00:00Z", fields: {} },
      blankfield: { at: "2026-12-01T00:00:00Z", fields: { model: "   " } },
    }))
    const listOutput = [
      "  Open Code Review      magpie/group/gpt       ~/.opencodereview/config.json",
      "  Cindy                 magpie added           ~/Library/Application Support/Cindy",
      "  ThinkRail             provider magpie        ~/.pi/agent/models.json",
    ].join("\n")
    const agents = await readEnabledAgents(root, { listOutput })
    assert.deepEqual(agents, [
      { id: "codex", name: "Codex" },
      { id: "dsh", name: "DeepSeek Harness" },
      { id: "opencodereview", name: "Open Code Review" },
      { id: "thinkrail", name: "ThinkRail" },
      { id: "cindy", name: "Cindy" },
    ])
    assert.doesNotMatch(JSON.stringify(agents), /secret-model|disconnected|blankfield|2026-12-01/)

    const linkedDir = join(root, "linked")
    await mkdir(linkedDir)
    await symlink(join(root, "applied.json"), join(linkedDir, "applied.json"))
    assert.deepEqual(await readEnabledAgents(linkedDir, { listOutput: "" }), [])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test("读取本机缓存与宿主配置，不读取账户分片或符号链接", async () => {
  const root = await mkdtemp(join(tmpdir(), "system-prompt-models-"))
  try {
    await writeFile(join(root, "alpha.json"), JSON.stringify({ fetched: "2026-12-01", base: "https://private.invalid", key: "secret", models: [{ ID: "shared", Name: "共用" }, { ID: "vendor/slash" }] }))
    await writeFile(join(root, "alpha@account.json"), JSON.stringify({ models: [{ ID: "private-account-model" }] }))
    await writeFile(join(root, "broken.json"), "{")
    await writeFile(join(root, "outside"), JSON.stringify({ models: [{ ID: "linked-model" }] }))
    await symlink(join(root, "outside"), join(root, "linked.json"))
    const actual = await readModelCatalog(root, [{ id: "beta", models: { other: { name: "其他" } } }])
    assert.deepEqual(actual.providers, [{ id: "beta", models: [{ id: "other", name: "其他" }] }, { id: "alpha", models: [{ id: "shared", name: "共用" }, { id: "vendor/slash", name: "vendor/slash" }] }])
    assert.deepEqual(actual.agents, [])
    assert.doesNotMatch(JSON.stringify(actual), /secret|private.invalid|account|linked-model/)
    assert.equal(actual.version, 1)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test("目录缺失时保留宿主模型与已开启 Agent，空目录不伪造模型", async () => {
  const root = await mkdtemp(join(tmpdir(), "system-prompt-empty-"))
  try {
    await writeFile(join(root, "applied.json"), JSON.stringify({ codex: { fields: { model: "openai/gpt" } } }))
    const result = await readModelCatalog(join(root, "missing"), [{ id: "plugin", models: [{ id: "own" }] }], { configDirectory: root, listOutput: "" })
    assert.deepEqual(result.providers, [{ id: "plugin", models: [{ id: "own", name: "own" }] }])
    assert.deepEqual(result.agents, [{ id: "codex", name: "Codex" }])
    assert.deepEqual((await readModelCatalog(root)).providers, [])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test("静态目录脚本转义恶意字符串，原子写入且无配置字段", async () => {
  const root = await mkdtemp(join(tmpdir(), "system-prompt-publish-"))
  try {
    await mkdir(join(root, "page"))
    const catalog = {
      version: 1,
      providers: [{ id: "alpha", models: [{ id: "vendor/a", name: "</script>\u2028\u2029" }] }],
      agents: [{ id: "codex", name: "</script>Codex\u2028" }],
    }
    const target = join(root, "page", "model-catalog.js")
    assert.equal(await publishModelCatalog(catalog, target), true)
    const source = await readFile(target, "utf8")
    assert.equal(source.includes("</script>"), false)
    const context = { globalThis: {} }
    runInNewContext(source, context)
    assert.deepEqual(JSON.parse(JSON.stringify(context.globalThis.systemPromptModelCatalog)), catalog)
    assert.doesNotMatch(source, /apiKey|system_prompt|override|options/)

    const beforeStat = await stat(target)
    assert.equal(await publishModelCatalog({ ...catalog, generatedAt: "2026-12-02T00:00:00.000Z" }, target), false)
    const afterUnchangedStat = await stat(target)
    assert.equal(afterUnchangedStat.ino, beforeStat.ino)
    assert.equal(afterUnchangedStat.mtimeMs, beforeStat.mtimeMs)

    const updated = { ...catalog, agents: [...catalog.agents, { id: "cindy", name: "Cindy" }] }
    assert.equal(await publishModelCatalog(updated, target), true)
    const updatedContext = { globalThis: {} }
    runInNewContext(await readFile(target, "utf8"), updatedContext)
    assert.deepEqual(JSON.parse(JSON.stringify(updatedContext.globalThis.systemPromptModelCatalog)), updated)
  } finally { await rm(root, { recursive: true, force: true }) }
})
