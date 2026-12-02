import { fileURLToPath } from "node:url"
import { normalizeModels } from "./src/model-catalog.js"
import { findMagpiePaths, readModelCatalog, publishModelCatalog } from "./server/model-catalog.js"

let started

export const SystemPromptModelCatalog = async () => {
  if (started) return started
  started = (async () => {
    const { configDirectory, cacheDirectory } = await findMagpiePaths()
    const target = fileURLToPath(new URL("./page/model-catalog.js", import.meta.url))
    let configured = []
    let pending = Promise.resolve()
    const refresh = () => {
      pending = pending.catch(() => {}).then(async () => publishModelCatalog(await readModelCatalog(cacheDirectory, configured, { configDirectory }), target))
      return pending
    }
    await refresh().catch(() => {})
    const timer = setInterval(() => { refresh().catch(() => {}) }, 30000)
    timer.unref?.()
    return {
      async config(config) {
        configured = Object.entries(config.provider || {}).map(([id, provider]) => ({ id, models: normalizeModels(provider?.models) }))
        await refresh().catch(() => {})
      },
    }
  })()
  return started
}
