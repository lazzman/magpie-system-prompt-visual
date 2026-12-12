import { CONFIG_FIELDS, own, isObject, scopedEntry, setEntry, applyPolicy } from "./engine.js"

export function configuredChannels(config) {
  const hasRule = (entry) => isObject(entry) && [...CONFIG_FIELDS, "enabled"].some((field) => own(entry, field))
  return Object.entries(config.channels || {}).flatMap(([id, entry]) => {
    const modelCount = Object.values(entry?.modelOverrides || {}).filter(hasRule).length
    if (!hasRule(entry) && !modelCount) return []
    return [{ id, mode: entry.enabled === false ? "off" : hasRule(entry) ? "custom" : "inherit", modelCount }]
  })
}

export function fieldSources(config, channel = "", model) {
  const sources = {}
  for (const [entry, source] of [[config, "global"], [scopedEntry(config, channel), "channel"], [model === undefined ? undefined : scopedEntry(config, channel, model), "model"]]) {
    for (const field of [...CONFIG_FIELDS, "enabled"]) if (own(entry, field)) sources[field] = source
  }
  if (config.enabled === false) sources.enabled = "global"
  return sources
}

export function previewRequest(options, { protocol = "responses", existing = false, model = "示例模型", agent = options.agents?.[0] } = {}) {
  const body = { model }
  const original = "[示例] 请求原有的系统提示词"
  if (protocol === "responses" && existing) body.instructions = original
  if (protocol === "anthropic" && existing) body.system = original
  if (protocol === "chat") body.messages = [...(existing ? [{ role: "system", content: original }] : []), { role: "user", content: "你好" }]
  if (protocol === "gemini" && existing) body.systemInstruction = { parts: [{ text: original }] }
  const before = JSON.stringify(body)
  applyPolicy(body, { protocol, model, agent }, options)
  const added = before !== JSON.stringify(body)
  const text = protocol === "responses" ? body.instructions : protocol === "anthropic" ? body.system : protocol === "chat" ? body.messages.find((message) => message.role === "system")?.content : body.systemInstruction?.parts?.map((part) => part.text).join("\n")
  const reason = options.enabled === false ? "当前规则已暂停" : !options.system_prompt ? "尚未配置提示词" : options.agents?.length && !options.agents.includes(agent) ? "当前 Agent 不在适用范围" : existing && !options.override ? "请求已有系统提示词，且未开启拼接" : ""
  return { body, added, text: text || "", reason }
}

export function sameValue(first, second) {
  if (first === second) return true
  if (Array.isArray(first) || Array.isArray(second)) return Array.isArray(first) && Array.isArray(second) && first.length === second.length && first.every((value, index) => sameValue(value, second[index]))
  if (!isObject(first) || !isObject(second)) return false
  const keys = Object.keys(first)
  return keys.length === Object.keys(second).length && keys.every((key) => own(second, key) && sameValue(first[key], second[key]))
}

function localEntry(config, channel = "", model) {
  const entry = channel ? scopedEntry(config, channel, model) : config
  if (!isObject(entry)) return undefined
  const children = !channel ? "channels" : model === undefined ? "modelOverrides" : null
  return Object.fromEntries(Object.entries(entry).filter(([key]) => key !== children))
}

export function scopeChanges(saved, draft) {
  const changes = []
  function compare(channel = "", model) {
    const before = localEntry(saved, channel, model)
    const after = localEntry(draft, channel, model)
    if (sameValue(before, after)) return
    if (channel && model === undefined && !Object.keys(before || {}).length && !Object.keys(after || {}).length) {
      if (Object.keys(scopedEntry(saved, channel)?.modelOverrides || {}).length || Object.keys(scopedEntry(draft, channel)?.modelOverrides || {}).length) return
    }
    changes.push({ channel, model, before, after, kind: before === undefined ? "新增" : after === undefined ? "移除" : "修改" })
  }
  compare()
  for (const channel of new Set([...Object.keys(saved.channels || {}), ...Object.keys(draft.channels || {})])) {
    compare(channel)
    for (const model of new Set([...Object.keys(scopedEntry(saved, channel)?.modelOverrides || {}), ...Object.keys(scopedEntry(draft, channel)?.modelOverrides || {})])) compare(channel, model)
  }
  if (!changes.length && !sameValue(saved, draft)) changes.push({ channel: "", before: saved, after: draft, kind: "结构调整", structure: true })
  return changes
}

export function restoreScope(draft, saved, change) {
  if (change.structure) return structuredClone(saved)
  const result = structuredClone(draft)
  const { channel, model } = change
  const previous = localEntry(saved, channel, model)
  if (!channel) return { ...structuredClone(previous), ...(own(result, "channels") ? { channels: result.channels } : {}) }
  if (model !== undefined) {
    if (previous !== undefined) setEntry(result, channel, model, structuredClone(previous))
    else if (scopedEntry(result, channel)?.modelOverrides) delete result.channels[channel].modelOverrides[model]
  } else {
    const models = scopedEntry(result, channel)?.modelOverrides
    if (previous !== undefined || models) setEntry(result, channel, undefined, structuredClone(previous || {}))
    else if (result.channels) delete result.channels[channel]
  }
  const entry = scopedEntry(result, channel)
  if (entry?.modelOverrides && !Object.keys(entry.modelOverrides).length && !own(scopedEntry(saved, channel), "modelOverrides")) delete entry.modelOverrides
  if (entry && !Object.keys(entry).length && !scopedEntry(saved, channel)) delete result.channels[channel]
  if (result.channels && !Object.keys(result.channels).length && !own(saved, "channels")) delete result.channels
  return result
}
