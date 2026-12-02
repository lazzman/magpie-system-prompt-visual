import { extended, resolvePolicy, applyPolicy, scopedEntry } from "./engine.js"

export function onRequest(body, ctx) {
  const options = ctx.options || {}
  if (options.enabled === false || extended(options)) return
  return applyPolicy(body, ctx, resolvePolicy(options).options)
}

export function onProvider(body, ctx) {
  const options = ctx.options || {}
  if (options.enabled === false) return
  if (!extended(options)) return
  const provider = ctx.provider || {}
  const channel = String(provider.id ?? "")
  let model = String(provider.model ?? "")
  if (!scopedEntry(options, channel, model) && model.startsWith(channel + "/")) model = model.slice(channel.length + 1)
  const effective = resolvePolicy(options, channel, model).options
  return applyPolicy(body, ctx, effective)
}
