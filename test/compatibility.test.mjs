import test from "node:test"
import assert from "node:assert/strict"
import * as original from "./fixtures/system-prompt-0.1.1.js"
import * as current from "../src/middleware.js"

const bodies = {
  anthropic: [{}, { system: "" }, { system: "原始" }, { system: [] }, { system: [{ type: "text", text: "原始", cache_control: { type: "ephemeral" } }] }, { system: null }, { system: 123 }],
  chat: [{}, { messages: [] }, { messages: [{ role: "user", content: "你好" }] }, { messages: [{ role: "system", content: "原始" }] }, { messages: [{ role: "developer", content: [{ type: "text", text: "原始" }] }] }, { messages: [{ role: "system", content: null }] }],
  responses: [{}, { instructions: "" }, { instructions: "原始" }, { instructions: null }, { instructions: [] }],
  gemini: [{}, { systemInstruction: { parts: [] } }, { systemInstruction: { parts: [{ text: "原始" }] } }, { system_instruction: { parts: [{ text: "原始" }] } }, { systemInstruction: { parts: [{ inlineData: { data: "abc" } }] } }],
  unknown: [{}],
}

function run(hooks, body, ctx) {
  const requestBody = structuredClone(body)
  const context = structuredClone(ctx)
  const request = hooks.onRequest(requestBody, context)
  const provider = hooks.onProvider(requestBody, context)
  return { requestBody, request, provider }
}

test("协议回归矩阵：保留注入与 Agent 行为，移除旧 models 限制", (context) => {
  let scenarios = 0
  for (const [protocol, examples] of Object.entries(bodies))
    for (const example of examples)
      for (const system_prompt of [undefined, "", "新增\n中文"])
        for (const override of [undefined, false, true])
          for (const position of [undefined, "append", "prepend"])
            for (const filters of [{}, { agents: ["claude"] }, { agents: ["codex"] }, { models: ["DEEPreview"] }, { models: ["deep"] }, { models: ["google/deep"] }, { models: ["other"] }, { models: [] }, { models: [null] }])
              for (const model of ["group/smart", "gateway/google/deep-chat"])
                for (const withState of [true, false]) {
                  const body = { ...example, model }
                  const ctx = { protocol, options: { system_prompt, override, position, ...filters }, agent: "codex", model, provider: { id: "google", model: "deep-chat" }, ...(withState ? { state: {} } : {}) }
                  const baseline = structuredClone(ctx)
                  delete baseline.options.models
                  assert.deepEqual(run(current, body, ctx), run(original, body, baseline), JSON.stringify({ protocol, body, ctx }))
                  scenarios++
                }
  assert.ok(scenarios >= 20_000)
  context.diagnostic("已对比 " + scenarios + " 组移除模型前缀后的注入情景")
})

test("空 channels 不改变基础注入行为", () => {
  const ctx = { protocol: "responses", options: { system_prompt: "测试", override: true, channels: {} }, state: {}, provider: { id: "alpha", model: "test" } }
  assert.deepEqual(run(current, { instructions: "原始" }, ctx), run(original, { instructions: "原始" }, ctx))
})
