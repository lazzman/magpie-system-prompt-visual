import { injectPrompt } from "./legacy.js"

export const CONFIG_FIELDS = ["system_prompt", "override", "position", "agents"]
export const own = (object, key) => !!object && Object.prototype.hasOwnProperty.call(object, key)
export const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value)

export function scopedEntry(options, channel, model) {
  const channels = isObject(options.channels) ? options.channels : {}
  const entry = own(channels, channel) && isObject(channels[channel]) ? channels[channel] : undefined
  if (model === undefined || !entry) return entry
  const overrides = isObject(entry.modelOverrides) ? entry.modelOverrides : {}
  return own(overrides, model) && isObject(overrides[model]) ? overrides[model] : undefined
}

export function resolvePolicy(options = {}, channel = "", model) {
  let source = "global"
  const effective = {}
  const channelEntry = scopedEntry(options, channel)
  const modelEntry = model === undefined ? undefined : scopedEntry(options, channel, model)
  for (const [entry, origin] of [[options, "global"], [channelEntry, "channel"], [modelEntry, "model"]]) {
    if (!isObject(entry)) continue
    let changed = false
    for (const key of [...CONFIG_FIELDS, "enabled"]) {
      if (own(entry, key)) { effective[key] = entry[key]; changed = true }
    }
    if (changed) source = origin
  }
  if (options.enabled === false) effective.enabled = false
  return { options: effective, source }
}

export function applyPolicy(body, ctx, options) {
  if (options.enabled === false) return
  return injectPrompt(body, ctx, options)
}

export function extended(options) {
  return isObject(options?.channels) && Object.keys(options.channels).length > 0
}

export function setEntry(options, channel, model, value) {
  if (!isObject(options.channels)) options.channels = {}
  if (!own(options.channels, channel) || !isObject(options.channels[channel])) define(options.channels, channel, {})
  const entry = options.channels[channel]
  if (model === undefined) {
    const models = entry.modelOverrides
    define(options.channels, channel, { ...value, ...(models ? { modelOverrides: models } : {}) })
  } else {
    if (!isObject(entry.modelOverrides)) entry.modelOverrides = {}
    define(entry.modelOverrides, model, value)
  }
}

function define(object, key, value) {
  Object.defineProperty(object, key, { value, enumerable: true, configurable: true, writable: true })
}

export function inheritEntry(options, channel, model) {
  const entry = scopedEntry(options, channel, model)
  if (!entry) return
  for (const key of [...CONFIG_FIELDS, "enabled"]) delete entry[key]
}

export function scopeOptions(options, channel, model) {
  const effective = resolvePolicy(options, channel, model).options
  return Object.fromEntries([...CONFIG_FIELDS, "enabled"].filter((key) => own(effective, key)).map((key) => [key, effective[key]]))
}

export function normalizeConfig(options) {
  const result = JSON.parse(JSON.stringify(options))
  const pending = [result]
  while (pending.length) {
    const entry = pending.pop()
    delete entry.models
    for (const key of ["channels", "modelOverrides"]) {
      if (isObject(entry[key])) pending.push(...Object.values(entry[key]).filter(isObject))
    }
  }
  return result
}

export function validateConfig(value) {
  if (!isObject(value)) return "配置必须是 JSON 对象。"
  const pending = [[value, "全局"]]
  let count = 0
  while (pending.length) {
    const [entry, label] = pending.pop()
    if (++count > 2000) return "配置范围过多，最多支持 2000 个范围。"
    if (!isObject(entry)) return label + "必须是对象。"
    if (own(entry, "system_prompt") && typeof entry.system_prompt !== "string") return label + "的 system_prompt 必须是字符串。"
    if (own(entry, "enabled") && typeof entry.enabled !== "boolean") return label + "的 enabled 必须是布尔值。"
    if (own(entry, "override") && typeof entry.override !== "boolean") return label + "的 override 必须是布尔值。"
    if (own(entry, "position") && !["append", "prepend"].includes(entry.position)) return label + "的 position 必须是 append 或 prepend。"
    if (own(entry, "agents") && (!Array.isArray(entry.agents) || entry.agents.some((item) => typeof item !== "string"))) return label + "的 agents 必须是字符串数组。"
    for (const field of ["channels", "modelOverrides"]) {
      if (!own(entry, field)) continue
      if (!isObject(entry[field])) return label + "的 " + field + " 必须是对象。"
      for (const [key, child] of Object.entries(entry[field])) pending.push([child, label + "/" + key])
    }
  }
  return ""
}
