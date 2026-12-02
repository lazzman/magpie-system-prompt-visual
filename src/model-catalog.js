export function normalizeModels(models) {
  const entries = Array.isArray(models) ? models : models && typeof models === "object" ? Object.entries(models).map(([id, value]) => ({ ...value, id })) : []
  const result = new Map()
  for (const entry of entries) {
    const id = typeof entry === "string" ? entry : entry?.id ?? entry?.ID
    if (typeof id !== "string" || !id || id.length > 500 || /\s/.test(id)) continue
    const name = typeof entry === "object" ? entry.name ?? entry.Name : id
    result.set(id, { id, name: typeof name === "string" && name ? name.slice(0, 500) : id })
  }
  return [...result.values()]
}

export function mergeModels(available, configured, selected) {
  const result = new Map(normalizeModels(available).map((model) => [model.id, model]))
  for (const id of [...configured, ...(selected === undefined ? [] : [selected])]) if (!result.has(id)) result.set(id, { id, name: id })
  return [...result.values()]
}

export function normalizeAgents(agents) {
  const entries = Array.isArray(agents) ? agents : []
  const result = new Map()
  for (const entry of entries) {
    const id = typeof entry === "string" ? entry : entry?.id ?? entry?.ID
    if (typeof id !== "string" || !id || id.length > 200 || /\s/.test(id)) continue
    const rawName = typeof entry === "object" && entry !== null ? entry.name ?? entry.Name : id
    const name = typeof rawName === "string" && rawName.trim() ? rawName.trim().slice(0, 200) : id
    result.set(id, { id, name })
  }
  return [...result.values()]
}

export function mergeAgents(enabled, configured = []) {
  const result = new Map()
  for (const agent of normalizeAgents(enabled)) result.set(agent.id, { id: agent.id, name: agent.name, active: true })
  const extras = []
  const seenExtras = new Set()
  for (const id of configured) {
    if (typeof id !== "string" || result.has(id) || seenExtras.has(id)) continue
    seenExtras.add(id)
    extras.push(id)
  }
  extras.sort((first, second) => first.localeCompare(second, "zh-CN"))
  for (const id of extras) result.set(id, { id, name: id, active: false })
  return [...result.values()]
}
