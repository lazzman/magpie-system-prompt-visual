import test from "node:test"
import assert from "node:assert/strict"
import { configuredChannels, fieldSources, previewRequest, scopeChanges, restoreScope, sameValue } from "../src/config-view.js"

test("已配置渠道只包含本级或模型的明确规则，不把空继承和扩展字段算入", () => {
  const config = { channels: { empty: {}, metadata: { future: { enabled: false } }, emptyModels: { modelOverrides: { inherited: {}, future: { custom: true } } }, channel: { system_prompt: "渠道", modelOverrides: { child: { system_prompt: "" }, empty: {}, off: { enabled: false }, future: { future: true } } }, modelOnly: { modelOverrides: { exact: { agents: ["codex"] } } }, disabled: { enabled: false }, explicit: { enabled: true }, falseFlag: { override: false } } }
  const original = structuredClone(config)
  assert.deepEqual(configuredChannels(config), [{ id: "channel", mode: "custom", modelCount: 2 }, { id: "modelOnly", mode: "inherit", modelCount: 1 }, { id: "disabled", mode: "off", modelCount: 0 }, { id: "explicit", mode: "custom", modelCount: 0 }, { id: "falseFlag", mode: "custom", modelCount: 0 }])
  assert.deepEqual(config, original)
  assert.deepEqual(configuredChannels({}), [])
  assert.deepEqual(configuredChannels(JSON.parse('{"channels":{"__proto__":{"modelOverrides":{"constructor":{"enabled":false}}}}}')), [{ id: "__proto__", mode: "inherit", modelCount: 1 }])
})

test("逐字段来源保留提示词的真实层级，暂停来源按全局总开关解析", () => {
  const config = { system_prompt: "全局", enabled: false, channels: { alpha: { override: true, modelOverrides: { exact: { agents: ["codex"], enabled: true } } } } }
  assert.deepEqual(fieldSources(config, "alpha", "exact"), { system_prompt: "global", override: "channel", agents: "model", enabled: "global" })
  assert.deepEqual(fieldSources({ system_prompt: "", channels: { alpha: { system_prompt: "渠道" } } }, "alpha", "other"), { system_prompt: "channel" })
})

test("四种协议的预览结果与真正注入一致，明确跳过和拼接", () => {
  for (const protocol of ["responses", "chat", "anthropic", "gemini"]) {
    const skipped = previewRequest({ system_prompt: "新增", override: false }, { protocol, existing: true })
    assert.equal(skipped.added, false)
    assert.match(skipped.reason, /已有系统提示词/)
    assert.equal(skipped.text, "[示例] 请求原有的系统提示词")
    const appended = previewRequest({ system_prompt: "新增", override: true }, { protocol, existing: true })
    assert.equal(appended.text, "[示例] 请求原有的系统提示词\n新增")
    const prepended = previewRequest({ system_prompt: "新增", override: true, position: "prepend" }, { protocol, existing: true })
    assert.equal(prepended.text, "新增\n[示例] 请求原有的系统提示词")
    assert.equal(previewRequest({ system_prompt: "新增" }, { protocol }).text, "新增")
    assert.equal(previewRequest({ system_prompt: "新增", enabled: false }, { protocol }).added, false)
    assert.match(previewRequest({ system_prompt: "新增", agents: ["claude"] }, { protocol, agent: "codex" }).reason, /Agent/)
    assert.match(previewRequest({ system_prompt: "" }, { protocol }).reason, /尚未配置/)
  }
})

test("范围计数独立区分全局、渠道与模型，撤销不覆盖其他草稿或未知字段", () => {
  const saved = { system_prompt: "全局", future: { keep: true }, channels: { alpha: { system_prompt: "渠道", modelOverrides: { exact: { system_prompt: "模型" } } } } }
  const draft = structuredClone(saved)
  draft.system_prompt = "全局修改"
  draft.channels.alpha.system_prompt = "渠道修改"
  draft.channels.alpha.modelOverrides.exact.system_prompt = "模型修改"
  assert.equal(scopeChanges(saved, draft).length, 3)
  const channelChange = scopeChanges(saved, draft).find((change) => change.channel === "alpha" && change.model === undefined)
  const restored = restoreScope(draft, saved, channelChange)
  assert.equal(restored.channels.alpha.system_prompt, "渠道")
  assert.equal(restored.channels.alpha.modelOverrides.exact.system_prompt, "模型修改")
  assert.equal(restored.system_prompt, "全局修改")
  assert.deepEqual(restored.future, saved.future)
  assert.equal(draft.channels.alpha.system_prompt, "渠道修改")
  assert.equal(scopeChanges(saved, restored).length, 2)
  assert.equal(sameValue({ first: 1, second: 2 }, { second: 2, first: 1 }), true)
})

test("删除渠道按范围列出子模型，撤销模型或父规则不会吞掉其他待删项", () => {
  const saved = { channels: { alpha: { system_prompt: "渠道", modelOverrides: { exact: { system_prompt: "模型" }, other: { agents: ["codex"] } } } } }
  const draft = { channels: {} }
  const changes = scopeChanges(saved, draft)
  assert.equal(changes.length, 3)
  const restored = restoreScope(draft, saved, changes.find((change) => change.model === "exact"))
  assert.equal(restored.channels.alpha.modelOverrides.exact.system_prompt, "模型")
  assert.equal(restored.channels.alpha.system_prompt, undefined)
  assert.equal(restored.channels.alpha.modelOverrides.other, undefined)
  const parent = restoreScope(restored, saved, changes.find((change) => change.model === undefined))
  assert.equal(parent.channels.alpha.system_prompt, "渠道")
  assert.equal(parent.channels.alpha.modelOverrides.other, undefined)
})

test("新增模型逐个撤销后清理临时空父级，精确 ID 与原型同名 ID 保持安全", () => {
  const draft = JSON.parse('{"channels":{"__proto__":{"modelOverrides":{"constructor":{"system_prompt":"新增"}}}}}')
  const saved = {}
  const changes = scopeChanges(saved, draft)
  assert.equal(changes.length, 1)
  assert.equal(changes[0].model, "constructor")
  assert.deepEqual(restoreScope(draft, saved, changes[0]), {})
  assert.equal({}.system_prompt, undefined)
})
