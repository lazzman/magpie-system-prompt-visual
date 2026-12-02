import test from "node:test"
import assert from "node:assert/strict"
import * as middleware from "../src/middleware.js"
import { resolvePolicy, setEntry, inheritEntry, scopeOptions, normalizeConfig, validateConfig } from "../src/engine.js"
import { onRequest, onProvider } from "../src/middleware.js"

const base = { system_prompt: "全局", override: true, position: "append", channels: { alpha: { system_prompt: "渠道", modelOverrides: { exact: { system_prompt: "模型" }, off: { enabled: false }, inherited: {} } }, beta: { enabled: false, modelOverrides: { restored: { enabled: true, system_prompt: "恢复" } } } } }
const copy = (value) => structuredClone(value)

function request(options, provider, protocol = "responses", agent = "codex", original = { model: "group/smart" }) {
  const body = copy(original)
  const ctx = { options, provider, protocol, agent, model: body.model, state: {} }
  onRequest(body, ctx)
  onProvider(body, ctx)
  return body
}

test("字段级继承与精确模型优先级", () => {
  assert.deepEqual(resolvePolicy(base, "alpha", "exact"), { options: { system_prompt: "模型", override: true, position: "append" }, source: "model" })
  assert.equal(resolvePolicy(base, "alpha", "inherited").source, "channel")
  assert.equal(resolvePolicy(base, "alpha", "exact-plus").options.system_prompt, "渠道")
  assert.equal(resolvePolicy(base, "unknown", "exact").options.system_prompt, "全局")
})

test("路由组按每次实际渠道和模型执行，不污染其他重试", () => {
  const body = { model: "group/smart", instructions: "原始" }
  middleware.onRequest(body, { options: base, protocol: "responses", state: {} })
  assert.equal(body.instructions, "原始")
  assert.equal(request(base, { id: "alpha", model: "exact" }, "responses", "codex", body).instructions, "原始\n模型")
  assert.equal(request(base, { id: "alpha", model: "other" }, "responses", "codex", body).instructions, "原始\n渠道")
  assert.equal(request(base, { id: "unknown", model: "other" }, "responses", "codex", body).instructions, "原始\n全局")
  assert.equal(request(base, { id: "beta", model: "other" }, "responses", "codex", body).instructions, "原始")
  assert.equal(body.instructions, "原始")
})

test("停用范围、重新启用模型与全局总开关", () => {
  assert.equal(request(base, { id: "alpha", model: "off" }).instructions, undefined)
  assert.equal(request(base, { id: "beta", model: "restored" }).instructions, "恢复")
  assert.equal(request({ ...base, enabled: false }, { id: "beta", model: "restored" }).instructions, undefined)
})

test("完整模型路径与区分大小写的模型规则", () => {
  assert.equal(request(base, { id: "alpha", model: "alpha/exact" }).instructions, "模型")
  assert.equal(request(base, { id: "alpha", model: "EXACT" }).instructions, "渠道")
  assert.equal(request(base, { id: "alpha", model: "exact-plus" }).instructions, "渠道")
  assert.equal(request(base, { id: "unknown", model: "exact" }).instructions, "全局")
})

test("保留 Agent 筛选，模型前缀字段不再限制已选渠道模型", () => {
  const options = { ...copy(base), agents: ["claude"], models: ["vendor/DeeP"] }
  assert.equal(request(options, { id: "alpha", model: "vendor/deep-chat" }, "responses", "codex").instructions, undefined)
  assert.equal(request(options, { id: "alpha", model: "vendor/deep-chat" }, "responses", "claude").instructions, "渠道")
  assert.equal(request(options, { id: "alpha", model: "gpt" }, "responses", "claude").instructions, "渠道")
  options.channels.alpha.modelOverrides.exact.models = ["not-this-model"]
  assert.equal(request(options, { id: "alpha", model: "exact" }, "responses", "claude").instructions, "模型")
  assert.equal(resolvePolicy(options, "alpha", "exact").options.models, undefined)
})

test("四种协议共享原版注入逻辑", () => {
  assert.equal(request(base, { id: "alpha", model: "exact" }, "anthropic").system, "模型")
  assert.deepEqual(request(base, { id: "alpha", model: "exact" }, "chat", "codex", { model: "group/smart", messages: [] }).messages, [{ role: "system", content: "模型" }])
  assert.deepEqual(request(base, { id: "alpha", model: "exact" }, "gemini").systemInstruction, { parts: [{ text: "模型" }] })
})

test("恢复继承只删除当前配置字段和 enabled，不丢失模型子规则与未知字段", () => {
  const options = copy(base)
  options.channels.alpha.future = { keep: true }
  inheritEntry(options, "alpha")
  assert.equal(resolvePolicy(options, "alpha", "inherited").options.system_prompt, "全局")
  assert.equal(resolvePolicy(options, "alpha", "exact").options.system_prompt, "模型")
  assert.deepEqual(options.channels.alpha.future, { keep: true })
})

test("安全处理原型同名 ID，不发生原型污染", () => {
  const options = {}
  setEntry(options, "__proto__", "constructor", { system_prompt: "安全" })
  assert.equal(resolvePolicy(options, "__proto__", "constructor").options.system_prompt, "安全")
  assert.equal({}.system_prompt, undefined)
  assert.equal(resolvePolicy({}, "constructor", "prototype").options.system_prompt, undefined)
})

test("校验当前配置字段、保留未知字段并导出当前范围", () => {
  assert.equal(validateConfig(base), "")
  assert.match(validateConfig([]), /对象/)
  assert.match(validateConfig({ channels: { alpha: [] } }), /对象/)
  assert.match(validateConfig({ channels: { alpha: { modelOverrides: { test: { agents: "bad" } } } } }), /字符串数组/)
  assert.match(validateConfig({ position: "replace" }), /append/)
  assert.equal(validateConfig({ ...base, future: { anything: true } }), "")
  assert.deepEqual(scopeOptions(base, "alpha", "exact"), { system_prompt: "模型", override: true, position: "append" })
  assert.equal(scopeOptions(base, "alpha", "off").enabled, false)
})

test("清理各级旧模型筛选而不修改原配置、模型目录或未知扩展", () => {
  const source = { ...copy(base), models: ["gpt"], future: { models: ["保留"] } }
  source.channels.alpha.models = "旧格式"
  source.channels.alpha.modelOverrides.exact.models = ["not-this-model"]
  const original = copy(source)
  const normalized = normalizeConfig(source)
  assert.deepEqual(source, original)
  assert.equal(Object.hasOwn(normalized, "models"), false)
  assert.equal(Object.hasOwn(normalized.channels.alpha, "models"), false)
  assert.equal(Object.hasOwn(normalized.channels.alpha.modelOverrides.exact, "models"), false)
  assert.deepEqual(normalized.future, { models: ["保留"] })
  assert.deepEqual(normalized.channels.alpha.modelOverrides.off, { enabled: false })
  assert.equal(request(normalized, { id: "alpha", model: "exact" }).instructions, "模型")
})
