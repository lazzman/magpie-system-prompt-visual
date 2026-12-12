import { CONFIG_FIELDS, own, isObject, scopedEntry, setEntry, inheritEntry, resolvePolicy, scopeOptions, normalizeConfig, validateConfig } from "./engine.js"
import { configuredChannels, fieldSources, previewRequest, sameValue, scopeChanges, restoreScope } from "./config-view.js"
import { PROMPT_PRESETS, PROMPT_REFERENCES, REFERENCE_CHECKED_AT } from "./presets.js"
import { normalizeModels, mergeModels, normalizeAgents, mergeAgents } from "./model-catalog.js"

const byId = (id) => document.getElementById(id)
const clone = (value) => JSON.parse(JSON.stringify(value))
const encode = (value) => JSON.stringify(value)
const state = { draft: {}, saved: {}, providers: [], channel: "", model: undefined, loaded: false, loading: false, saving: false, jsonOpen: false, lastWrite: 0, jsonBaseline: "", saveError: "", view: "config", removedModelFilters: false }
let toastTimer
let previewTimer
let modelCatalog = new Map()
let enabledAgents = []
let catalogRead
let catalogLoaded = false
let catalogError = ""
const agentChoices = new Set()
const scopePickerItems = { channel: [], model: [] }
let activeScopePicker = null
let activeScopeIndex = -1
let pickerSearch = ""
let pickerSearchTimer
let promptOriginScope = "global"
let configuredChannelsSignature = ""

async function loadModelCatalog(force = false) {
  if (catalogRead) return catalogRead
  if (catalogLoaded && !force) return
  catalogError = ""
  globalThis.systemPromptModelCatalog = undefined
  catalogRead = new Promise((resolve) => {
    const script = document.createElement("script")
    let finished = false
    const finish = (error = "") => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      script.remove()
      catalogError = error
      if (!error) {
        const catalog = globalThis.systemPromptModelCatalog
        if (catalog?.version !== 1 || !Array.isArray(catalog.providers)) catalogError = "模型目录暂不可用，可点 + 手动添加"
        else {
          modelCatalog = new Map(catalog.providers.filter((provider) => typeof provider?.id === "string").map((provider) => [provider.id, normalizeModels(provider.models)]))
          enabledAgents = normalizeAgents(catalog.agents)
          catalogLoaded = true
        }
      }
      resolve()
    }
    const timer = setTimeout(() => finish("模型目录读取超时，可点 + 手动添加"), 5000)
    script.onload = () => finish()
    script.onerror = () => finish("模型目录暂不可用，可点 + 手动添加")
    script.src = "model-catalog.js?t=" + Date.now()
    document.head.append(script)
  })
  renderSidebar()
  renderAgents()
  try { await catalogRead } finally { catalogRead = undefined; renderSidebar(); renderAgents() }
}

function timeout(promise, message) {
  let timer
  return Promise.race([Promise.resolve(promise), new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error(message)), 10000) })]).finally(() => clearTimeout(timer))
}

function currentEntry() {
  return state.channel ? scopedEntry(state.draft, state.channel, state.model) : state.draft
}

function policy() { return resolvePolicy(state.draft, state.channel, state.model) }
function dirty() { return !sameValue(state.draft, state.saved) }
function rawJsonDirty() { return state.jsonOpen && byId("jsonEditor").value !== state.jsonBaseline }

function modeFor(entry, global = false) {
  if (entry?.enabled === false) return "off"
  return global || CONFIG_FIELDS.some((key) => own(entry, key)) || entry?.enabled === true ? "custom" : "inherit"
}

function notify(message) {
  clearTimeout(toastTimer)
  const toast = byId("toast")
  toast.textContent = message
  toast.hidden = false
  if (typeof toast.showPopover === "function") {
    try { toast.hidePopover() } catch {}
    try { toast.showPopover() } catch {}
  }
  toastTimer = setTimeout(() => {
    toast.hidden = true
    if (typeof toast.hidePopover === "function") {
      try { toast.hidePopover() } catch {}
    }
  }, 4000)
}

function confirmAction(title, message, action = "确认") {
  const dialog = byId("confirmDialog")
  const previous = document.activeElement
  byId("dialogTitle").textContent = title
  byId("dialogMessage").textContent = message
  byId("dialogConfirm").textContent = action
  return new Promise((resolve) => {
    const finish = (accepted) => { dialog.close(); dialog.oncancel = null; byId("dialogConfirm").onclick = null; byId("dialogCancel").onclick = null; previous?.focus(); resolve(accepted) }
    byId("dialogConfirm").onclick = () => finish(true)
    byId("dialogCancel").onclick = () => finish(false)
    dialog.oncancel = (event) => { event.preventDefault(); finish(false) }
    dialog.showModal()
    byId("dialogCancel").focus()
  })
}

function changed() {
  renderStatus()
  clearTimeout(previewTimer)
  previewTimer = setTimeout(renderPreview, 120)
}

function renderStatus(message) {
  const modified = dirty() || rawJsonDirty()
  const saveDisabled = !state.loaded || state.loading || state.saving || !modified
  byId("settingsDirtyMark").hidden = !modified
  byId("save").disabled = saveDisabled
  const pending = scopeChanges(state.saved, state.draft)
  const scopeCount = pending.length
  const saveLabel = "保存全部更改" + (scopeCount && !rawJsonDirty() ? "（" + scopeCount + "）" : "")
  byId("save").firstChild.textContent = state.saving ? "保存中… " : saveLabel + " "
  byId("savePromptDialog").disabled = saveDisabled
  byId("savePromptDialog").textContent = state.saving ? "保存中…" : saveLabel
  for (const id of ["reviewChanges", "reviewPromptChanges"]) {
    byId(id).hidden = !modified
    byId(id).disabled = !state.loaded || state.loading || state.saving
    byId(id).textContent = rawJsonDirty() ? "查看更改 · 含 JSON" : "查看更改 · " + scopeCount + " 个范围"
  }
  byId("saveStatus").textContent = state.saving ? "正在保存…" : message || (state.saveError ? "保存未完成，草稿已保留" : modified ? "有未保存的更改" : state.loaded ? "所有更改已保存" : "尚未连接")
  byId("promptDialogStatus").textContent = state.saveError || byId("saveStatus").textContent
  byId("promptDialogStatus").classList.toggle("field-error", !!state.saveError)
  byId("saveStatus").classList.toggle("dirty", modified)
  byId("saveError").hidden = !state.saveError
  if (byId("saveErrorMessage").textContent !== state.saveError) byId("saveErrorMessage").textContent = state.saveError
  byId("saveRetry").disabled = state.saving || state.loading || !modified
  byId("removedModelsNotice").hidden = !state.removedModelFilters
  const count = Array.from(byId("prompt").value).length.toLocaleString("zh-CN") + " 字符"
  byId("promptCounter").textContent = count
  byId("promptDialogCounter").textContent = count
  const effective = policy().options
  byId("behaviorSummary").textContent = effective.override ? effective.position === "prepend" ? "插入在前" : "追加在后" : "仅在请求无系统提示词时添加"
  byId("positionRow").hidden = !effective.override
  renderConfiguredChannels()
  if (byId("changesDialog").open) renderChanges()
}

function channelName(id) { return state.providers.find((provider) => provider.id === id)?.name || id }

function renderConfiguredChannels() {
  const channels = configuredChannels(state.draft).map((channel) => ({ ...channel, name: channelName(channel.id), modified: !sameValue(scopedEntry(state.draft, channel.id), scopedEntry(state.saved, channel.id)) }))
  const signature = encode([channels, state.channel, state.loaded, state.loading])
  if (signature === configuredChannelsSignature) return
  configuredChannelsSignature = signature
  const list = byId("configuredChannelList")
  const focused = document.activeElement?.closest(".configured-channel")?.dataset.channel
  const scrollTop = list.scrollTop
  const fragment = document.createDocumentFragment()
  for (const channel of channels) {
    const item = document.createElement("li")
    const button = document.createElement("button")
    button.type = "button"
    button.className = "configured-channel"
    button.dataset.channel = channel.id
    button.dataset.mode = channel.mode
    button.disabled = !state.loaded || state.loading
    if (state.channel === channel.id) button.setAttribute("aria-current", "true")
    const content = document.createElement("span")
    content.className = "configured-channel-content"
    const name = document.createElement("span")
    name.className = "configured-channel-name"
    name.textContent = channel.name
    const meta = document.createElement("span")
    meta.className = "configured-channel-meta"
    const status = document.createElement("span")
    status.className = "configured-channel-status"
    status.textContent = [channel.mode === "off" ? "已停用" : channel.mode === "custom" ? "独立配置" : "", channel.modelCount ? "已配 " + channel.modelCount + " 个模型" : ""].filter(Boolean).join(" · ")
    meta.append(status)
    if (channel.modified) {
      const dirtyMark = document.createElement("span")
      dirtyMark.className = "configured-channel-dirty"
      dirtyMark.textContent = "未保存"
      meta.append(dirtyMark)
    }
    content.append(name, meta)
    const indicator = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    indicator.setAttribute("viewBox", "0 0 20 20")
    indicator.setAttribute("aria-hidden", "true")
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
    path.setAttribute("d", "m4.5 10 3.5 3.5 7.5-7.5")
    indicator.append(path)
    button.append(content, indicator)
    button.title = channel.name + " · 渠道默认：" + (channel.mode === "inherit" ? "继承全局" : channel.mode === "off" ? "已停用" : "独立配置") + "；点击查看渠道默认配置"
    button.addEventListener("click", () => selectScope(channel.id))
    item.append(button)
    fragment.append(item)
  }
  list.replaceChildren(fragment)
  list.scrollTop = scrollTop
  byId("configuredChannels").hidden = !channels.length
  byId("configuredChannelsCount").textContent = String(channels.length)
  if (focused !== undefined) {
    const replacement = [...list.querySelectorAll("button")].find((button) => button.dataset.channel === focused)
    const target = replacement || byId("channelSelect")
    target.focus({ preventScroll: true })
  }
}

function originLabel(source) { return source === "global" ? "全局默认" : source === "channel" ? channelName(state.channel) + " 渠道" : state.model + " 模型" }
function scopeName(change) { return !change.channel ? "全局默认" : channelName(change.channel) + " / " + (change.model ?? "渠道默认") }

function renderChanges() {
  let candidate = state.draft
  let jsonError = ""
  if (rawJsonDirty()) {
    try { candidate = normalizeConfig(parseJsonEditor()) } catch (error) { jsonError = error.message }
  }
  const changes = scopeChanges(state.saved, candidate)
  byId("changesNote").textContent = jsonError ? "JSON 尚未应用且有错误，保存会被阻止：" + jsonError : rawJsonDirty() ? "包含尚未应用的 JSON；保存会先校验并应用，再提交全部范围。" : changes.length ? "保存将提交以下全部范围。撤销只恢复所选范围，其他草稿保留。" : "没有待保存的更改。"
  const list = document.createDocumentFragment()
  for (const change of changes) {
    const details = document.createElement("details")
    details.className = "change-item"
    const summary = document.createElement("summary")
    summary.textContent = scopeName(change) + " · " + change.kind
    const diff = document.createElement("div")
    diff.className = "change-diff"
    for (const [title, value] of [["已保存", change.before], ["待保存", change.after]]) {
      const section = document.createElement("div")
      const label = document.createElement("h3")
      label.textContent = title
      const code = document.createElement("pre")
      code.textContent = value === undefined ? "（没有此范围规则）" : JSON.stringify(value, null, 2)
      section.append(label, code)
      diff.append(section)
    }
    const actions = document.createElement("div")
    actions.className = "inline-actions"
    const locate = document.createElement("button")
    locate.type = "button"
    locate.className = "quiet"
    locate.textContent = "前往此范围"
    locate.disabled = rawJsonDirty() || state.saving
    locate.addEventListener("click", async () => {
      byId("changesDialog").close()
      if (byId("promptDialog").open) byId("promptDialog").close()
      await selectScope(change.channel, change.model)
      await selectView("config")
      byId("scopeMode").focus()
    })
    const undo = document.createElement("button")
    undo.type = "button"
    undo.className = "text-danger"
    undo.textContent = "撤销此范围更改"
    undo.disabled = rawJsonDirty() || state.saving
    undo.addEventListener("click", async () => {
      if (!await confirmAction("撤销此范围更改？", "“" + scopeName(change) + "”的未保存修改将恢复为已保存内容，其他范围草稿不变。", "撤销更改")) return
      state.draft = restoreScope(state.draft, state.saved, change)
      if (state.view === "json") { state.jsonBaseline = JSON.stringify(state.draft, null, 2); byId("jsonEditor").value = state.jsonBaseline }
      renderSidebar()
      renderEditor()
      if (byId("promptDialog").open) byId("promptFullscreen").value = byId("prompt").value
      byId("closeChanges").focus()
    })
    actions.append(locate, undo)
    details.append(summary, diff, actions)
    list.append(details)
  }
  byId("changeList").replaceChildren(list)
}

function renderPresetTools() {
  const search = byId("presetSearch").value.trim().toLocaleLowerCase()
  const tools = [...new Set(PROMPT_PRESETS.map((preset) => preset.name))].filter((name) => name.toLocaleLowerCase().includes(search))
  const fragment = document.createDocumentFragment()
  for (const name of tools) {
    const button = document.createElement("button")
    button.type = "button"
    button.className = "secondary-btn"
    button.textContent = name
    button.addEventListener("click", () => choosePresetTool(name))
    fragment.append(button)
  }
  byId("presetTools").replaceChildren(fragment)
  byId("presetEmpty").hidden = tools.length > 0
}

function choosePresetTool(name) {
  byId("presetToolStep").hidden = true
  byId("presetTypeStep").hidden = false
  byId("presetToolName").textContent = name
  byId("fillPreset").hidden = false
  byId("promptPreset").replaceChildren()
  for (const preset of PROMPT_PRESETS.filter((item) => item.name === name)) {
    const option = document.createElement("option")
    option.value = preset.id
    option.textContent = preset.category === "identity" ? "精简身份标识" : "完整原文 · " + preset.label
    option.disabled = typeof preset.prompt !== "string"
    byId("promptPreset").append(option)
  }
  renderPresetCandidate()
  byId("promptPreset").focus()
}

function renderPresetCandidate() {
  const preset = PROMPT_PRESETS.find((item) => item.id === byId("promptPreset").value)
  byId("fillPreset").disabled = typeof preset?.prompt !== "string"
  byId("presetHelp").textContent = preset?.category === "identity" ? "精简身份标识：只说明工具身份，可继续编辑，不包含完整工作规则。" : "完整原文：包含工具工作规则；源码模板的变量不会自动渲染。"
  byId("presetCandidateNote").textContent = preset ? (preset.sourceType === "community" ? "社区收录，非官方发布。" : "官方固定版本。") + preset.note : ""
  byId("presetExcerpt").textContent = preset?.prompt ? preset.prompt.slice(0, 600) + (preset.prompt.length > 600 ? "\n…" : "") : ""
}

function renderViews() {
  const tabs = { config: "configTab", preview: "previewTab", json: "jsonToggle" }
  const panels = { config: "visualView", preview: "previewView", json: "jsonView" }
  for (const [view, id] of Object.entries(tabs)) {
    const selected = state.view === view
    byId(id).setAttribute("aria-selected", String(selected))
    byId(id).tabIndex = selected ? 0 : -1
    byId(id).disabled = !state.loaded || state.loading
    byId(panels[view]).hidden = !selected
  }
  state.jsonOpen = state.view === "json"
}

async function selectView(view) {
  if (!state.loaded || state.loading || state.view === view) return
  if (rawJsonDirty() && !await confirmAction("离开 JSON 编辑器？", "未应用的 JSON 编辑将被丢弃，其他草稿不受影响。", "丢弃并返回")) return
  if (view === "json") {
    state.jsonBaseline = JSON.stringify(state.draft, null, 2)
    byId("jsonEditor").value = state.jsonBaseline
    byId("jsonError").textContent = ""
    byId("jsonEditor").removeAttribute("aria-invalid")
  }
  state.view = view
  renderViews()
  renderStatus()
  if (view === "preview") renderPreview()
}

function renderSidebar() {
  const channelSelect = byId("channelSelect")
  const modelSelect = byId("modelSelect")
  const modeLabel = (entry, global = false) => ({ off: "已停用", custom: global ? "默认" : "独立", inherit: "继承" })[modeFor(entry, global)]
  function channelStatus(channel) {
    const entry = scopedEntry(state.draft, channel)
    const count = Object.values(entry?.modelOverrides || {}).filter((model) => modeFor(model) !== "inherit").length
    const mode = modeFor(entry)
    return count ? (mode === "inherit" ? "" : modeLabel(entry) + " · ") + "已配 " + count + " 个模型" : modeLabel(entry)
  }
  function channelTone(channel) {
    const entry = scopedEntry(state.draft, channel)
    const count = Object.values(entry?.modelOverrides || {}).filter((model) => modeFor(model) !== "inherit").length
    const mode = modeFor(entry)
    if (mode === "off") return "warning"
    if (count) return "accent"
    return mode === "custom" ? "live" : "muted"
  }
  function channelDescription(channel) {
    const entry = scopedEntry(state.draft, channel)
    return channelName(channel) + " · 渠道默认：" + (modeFor(entry) === "inherit" ? "继承全局" : modeLabel(entry)) + "；" + channelStatus(channel)
  }
  function addOption(select, value, label) {
    const option = document.createElement("option")
    option.value = value
    option.textContent = label
    select.append(option)
  }
  channelSelect.replaceChildren()
  addOption(channelSelect, "", "全局默认 · 全部渠道")
  const channels = [...new Set([...state.providers.map((provider) => provider.id), ...Object.keys(state.draft.channels || {})])]
  scopePickerItems.channel = [{ value: "", label: "全局默认", status: "全部渠道", tone: "muted", dividerAfter: channels.length > 0 }]
  for (const channel of channels) {
    const statusText = channelStatus(channel)
    addOption(channelSelect, channel, channelName(channel) + " · " + statusText)
    scopePickerItems.channel.push({ value: channel, label: channelName(channel), status: statusText, tone: channelTone(channel) })
  }
  channelSelect.value = state.channel
  channelSelect.title = state.channel ? channelDescription(state.channel) : "全局默认 · 全部渠道"
  channelSelect.disabled = !state.loaded || state.loading
  syncScopeTrigger("channel", state.channel, channelSelect.title, channelSelect.disabled)
  modelSelect.replaceChildren()
  addOption(modelSelect, "", "渠道默认 · 全部模型")
  const models = Object.keys(scopedEntry(state.draft, state.channel)?.modelOverrides || {})
  const available = modelCatalog.get(state.channel) || []
  const merged = mergeModels(available, models, state.model)
  scopePickerItems.model = [{ value: "", label: "渠道默认", status: "全部模型", tone: "muted", dividerAfter: merged.length > 0 }]
  for (const model of merged) {
    const entry = scopedEntry(state.draft, state.channel, model.id)
    const mode = modeFor(entry)
    const statusText = modeLabel(entry)
    addOption(modelSelect, model.id, model.id + " · " + statusText)
    scopePickerItems.model.push({ value: model.id, label: model.id, status: statusText, tone: mode === "off" ? "warning" : mode === "custom" ? "live" : "muted" })
  }
  modelSelect.value = state.model ?? ""
  modelSelect.disabled = !state.loaded || state.loading
  modelSelect.setAttribute("aria-busy", String(!!catalogRead))
  syncScopeTrigger("model", state.model ?? "", state.model ? state.model + " · " + modeLabel(scopedEntry(state.draft, state.channel, state.model)) : "渠道默认 · 全部模型", modelSelect.disabled)
  if (activeScopePicker) renderScopeMenu(activeScopePicker)
  const status = byId("modelCatalogStatus")
  status.textContent = catalogRead ? "正在读取渠道模型…" : catalogError || (!available.length && catalogLoaded ? "该渠道暂无本机模型目录，可点 + 手动添加" : "")
  status.hidden = !status.textContent
  byId("refreshModels").disabled = !state.loaded || state.loading || !!catalogRead
  byId("refreshModels").classList.toggle("is-loading", !!catalogRead)
  byId("modelField").hidden = !state.channel
}

async function selectScope(channel, model) {
  closeScopeMenu()
  const initiator = document.activeElement
  if (rawJsonDirty() && !await confirmAction("离开 JSON 编辑器？", "JSON 尚未应用到草稿。离开将丢弃这部分编辑，其他草稿不受影响。", "丢弃并切换")) { renderSidebar(); return }
  state.channel = channel
  state.model = model
  if (state.view === "json" || ["goGlobal", "confirmModel", "confirmChannel"].includes(initiator?.id)) state.view = "config"
  byId("addModelPanel").hidden = true
  byId("addChannelPanel").hidden = true
  byId("addAgentPanel").hidden = true
  renderSidebar()
  renderViews()
  renderEditor()
  if (state.channel) loadModelCatalog()
  if (["goGlobal", "confirmChannel"].includes(initiator?.id)) byId("channelSelect").focus({ preventScroll: true })
  else if (initiator?.id === "confirmModel") byId("modelSelect").focus({ preventScroll: true })
  byId("visualView").classList.remove("scope-enter")
  requestAnimationFrame(() => byId("visualView").classList.add("scope-enter"))
}

function renderEditor() {
  const effective = policy().options
  const mode = modeFor(currentEntry(), !state.channel)
  byId("scopeTitle").textContent = !state.channel ? "全局默认" : state.model ?? channelName(state.channel)
  document.title = byId("scopeTitle").textContent + " · System Prompt"
  byId("scopeMode").value = mode
  byId("scopeMode").disabled = !state.loaded
  const inheritOption = byId("scopeMode").querySelector('[value="inherit"]')
  inheritOption.disabled = !state.channel
  inheritOption.hidden = !state.channel
  inheritOption.textContent = state.model === undefined ? "使用全局提示词" : "使用渠道提示词"
  byId("scopeMode").querySelector('[value="custom"]').textContent = state.channel ? "单独设置提示词" : "启用全局提示词"
  byId("scopeMode").querySelector('[value="off"]').textContent = state.channel ? "不添加提示词" : "暂停所有提示词"
  byId("globalPauseStatus").hidden = !state.channel || state.draft.enabled !== false
  byId("configFields").disabled = !state.loaded
  byId("prompt").readOnly = mode !== "custom"
  byId("prompt").setAttribute("aria-readonly", String(mode !== "custom"))
  byId("openPromptEditor").setAttribute("aria-label", mode === "custom" ? "全屏编辑系统提示词" : "全屏查看系统提示词")
  const sources = fieldSources(state.draft, state.channel, state.model)
  promptOriginScope = sources.system_prompt || "global"
  const inheritedPrompt = !!state.channel && !own(currentEntry(), "system_prompt")
  byId("inheritanceInfo").hidden = !inheritedPrompt
  byId("promptOrigin").textContent = sources.system_prompt ? "来自" + originLabel(promptOriginScope) + (promptOriginScope === "global" && state.model !== undefined ? "，经 " + channelName(state.channel) + " 继承" : "") : "上级尚未配置提示词"
  byId("editOrigin").disabled = !state.loaded
  byId("customizeScope").hidden = mode !== "inherit"
  byId("advancedFields").disabled = !state.loaded || mode !== "custom"
  if (mode !== "custom") byId("addAgentPanel").hidden = true
  byId("prompt").value = effective.system_prompt || ""
  if (byId("promptDialog").open) {
    byId("promptFullscreen").value = byId("prompt").value
    byId("promptFullscreen").readOnly = byId("prompt").readOnly
    byId("promptDialogTitle").textContent = byId("prompt").readOnly ? "查看系统提示词（只读）" : "系统提示词"
  }
  renderPreset()
  byId("override").checked = !!effective.override
  byId("append").setAttribute("aria-pressed", String(effective.position !== "prepend"))
  byId("prepend").setAttribute("aria-pressed", String(effective.position === "prepend"))
  renderAgents()
  byId("removeScope").hidden = !state.channel || !currentEntry()
  byId("scopeActions").hidden = byId("removeScope").hidden
  renderPreview()
  renderStatus()
}

function renderAgents() {
  const focused = document.activeElement?.matches("#agentOptions input") ? document.activeElement.value : null
  const pending = [state.saved, state.draft]
  while (pending.length) {
    const entry = pending.pop()
    if (!isObject(entry)) continue
    if (Array.isArray(entry.agents)) for (const agent of entry.agents) agentChoices.add(agent)
    for (const field of ["channels", "modelOverrides"]) if (isObject(entry[field])) pending.push(...Object.values(entry[field]))
  }
  const merged = mergeAgents(enabledAgents, agentChoices)
  const fragment = document.createDocumentFragment()
  for (const agent of merged) {
    const label = document.createElement("label")
    label.className = "agent-choice"
    label.dataset.active = String(agent.active)
    label.title = agent.active
      ? (agent.name && agent.name !== agent.id ? agent.name + " (" + agent.id + ")" : agent.id) + "，Magpie 当前已开启"
      : (agent.id || "（空 ID）") + "，来自规则配置"
    const input = document.createElement("input")
    input.type = "checkbox"
    input.value = agent.id
    label.append(input)
    if (agent.active) {
      const dot = document.createElement("span")
      dot.className = "agent-live-dot"
      dot.setAttribute("aria-hidden", "true")
      label.append(dot)
    }
    const textWrap = document.createElement("span")
    textWrap.className = "agent-label"
    const name = document.createElement("span")
    name.textContent = agent.name || "（空 ID）"
    textWrap.append(name)
    if (agent.name && agent.name !== agent.id) {
      const code = document.createElement("code")
      code.className = "agent-id"
      code.textContent = agent.id
      textWrap.append(code)
    }
    label.append(textWrap)
    fragment.append(label)
  }
  byId("agentOptions").replaceChildren(fragment)
  byId("agentEmpty").hidden = merged.length > 0
  const hint = byId("agentSourceHint")
  hint.textContent = catalogRead
    ? "同步中…"
    : enabledAgents.length
      ? "已读取 Magpie 开启状态（" + enabledAgents.length + "）"
      : catalogError
        ? "目录暂不可用，可点 + 手动添加"
        : ""
  byId("refreshAgents").disabled = !state.loaded || state.loading || !!catalogRead || modeFor(currentEntry(), !state.channel) !== "custom"
  byId("refreshAgents").classList.toggle("is-loading", !!catalogRead)
  if (focused !== null) [...byId("agentOptions").querySelectorAll("input")].find((input) => input.value === focused)?.focus({ preventScroll: true })
  syncAgentSelection()
}

function syncAgentSelection() {
  const selected = new Set(policy().options.agents || [])
  byId("allAgents").checked = selected.size === 0
  for (const input of byId("agentOptions").querySelectorAll("input")) input.checked = selected.has(input.value)
  byId("filterCount").textContent = selected.size ? selected.size + " 个 Agent" : ""
}

function renderPreset() {
  const preset = PROMPT_PRESETS.find((entry) => typeof entry.prompt === "string" && entry.prompt === byId("prompt").value)
  byId("openPreset").disabled = !state.loaded || state.loading || modeFor(currentEntry(), !state.channel) === "off"
  byId("openPreset").textContent = preset ? preset.name + " · 更换预设…" : "从工具预设开始…"
  byId("openPreset").dataset.preset = preset?.id || ""
  const source = byId("presetSource")
  source.hidden = !preset
  if (source.dataset.preset !== preset?.id) source.open = false
  source.dataset.preset = preset?.id || ""
  if (!preset) return
  const sourcePrefix = preset.category === "identity"
    ? (preset.sourceType === "community" ? "社区收录 · " : "官方提取 · ")
    : (preset.sourceType === "community" ? "社区原文 · " : "官方原文 · ")
  byId("presetKind").textContent = sourcePrefix + preset.label
  byId("presetVersion").textContent = preset.commit.slice(0, 7)
  byId("presetNote").textContent = preset.note
  byId("presetLink").textContent = preset.repo + " · " + (preset.sourceType === "community" ? "社区收录" : preset.license)
  byId("presetLink").href = preset.reference
  byId("presetLink").title = preset.path + " @ " + preset.commit
}

async function selectPreset() {
  const preset = PROMPT_PRESETS.find((entry) => entry.id === byId("promptPreset").value)
  if (typeof preset?.prompt !== "string" || !state.loaded || state.loading || modeFor(currentEntry(), !state.channel) === "off") { renderPreset(); return }
  const channel = state.channel
  const model = state.model
  const previous = byId("prompt").value
  if (previous === preset.prompt) { renderPreset(); return }
  const inherited = state.channel && modeFor(currentEntry()) === "inherit"
  const consequence = inherited ? "将在当前范围建立独立提示词，不影响上级规则及其他注入选项。" : "将替换当前范围的提示词，不改变其他注入选项。"
  if (previous && !await confirmAction("填入 " + preset.name + " 预设？", consequence + "现有文本会被替换，填入后仍可编辑，点击保存后才生效。", "替换提示词")) { renderPreset(); byId("openPreset").focus(); return }
  if (state.channel !== channel || state.model !== model) { renderPreset(); return }
  if (!channel) state.draft.system_prompt = preset.prompt
  else if (currentEntry()) currentEntry().system_prompt = preset.prompt
  else setEntry(state.draft, channel, model, { system_prompt: preset.prompt })
  renderSidebar()
  renderEditor()
  byId("prompt").setSelectionRange(0, 0)
  byId("prompt").focus()
  byId("prompt").scrollTop = 0
  notify(preset.name + (preset.category === "identity" ? " 身份标识" : " 原文") + "已填入草稿，可继续编辑")
}

function renderPreview() {
  const { options: effective } = policy()
  const sources = fieldSources(state.draft, state.channel, state.model)
  byId("effectiveSource").textContent = sources.system_prompt ? "提示词来自" + originLabel(sources.system_prompt) : "无提示词来源"
  const protocol = byId("previewProtocol").value
  const existing = byId("hasExisting").checked
  const model = state.model ?? "示例模型"
  const result = previewRequest(effective, { protocol, existing, model })
  byId("previewDecision").textContent = (dirty() ? "草稿预览 · " : "") + (result.added ? existing ? "本次已拼接系统提示词" : "本次已添加系统提示词" : "本次未添加：" + result.reason)
  byId("previewDecision").dataset.state = result.added ? "added" : "skipped"
  byId("previewSettings").hidden = !(existing && !effective.override && effective.enabled !== false && effective.system_prompt)
  byId("previewSettings").textContent = modeFor(currentEntry(), !state.channel) === "custom" ? "调整拼接设置" : "前往拼接设置来源"
  byId("effectivePrompt").classList.toggle("active", !!result.text)
  byId("effectivePrompt").textContent = result.text || "本次请求没有系统提示词"
  byId("previewRule").textContent = effective.system_prompt || "尚未配置提示词"
  byId("previewOrigins").textContent = ["override", "position", "agents", "enabled"].filter((field) => sources[field]).map((field) => ({ override: "拼接方式", position: "拼接位置", agents: "Agent 筛选", enabled: "启用状态" })[field] + "来自" + originLabel(sources[field])).join("；")
  const body = result.body
  byId("payload").textContent = JSON.stringify(body, null, 2)
  byId("filterPreview").hidden = !effective.agents?.length
  byId("filterPreview").textContent = effective.agents?.length ? "适用 Agent：" + effective.agents.join("、") + "；预览使用 " + effective.agents[0] : ""
}

function updateField(key, value) {
  if (!state.loaded || modeFor(currentEntry(), !state.channel) !== "custom") return
  const entry = currentEntry()
  if (entry) entry[key] = value
  changed()
}

function parseJsonEditor() {
  const raw = byId("jsonEditor").value
  if (raw.length > 1_000_000) throw new Error("配置文件不能超过 1 MB。")
  const parsed = JSON.parse(raw)
  const error = validateConfig(parsed)
  if (error) throw new Error(error)
  return parsed
}

function applyJson({ quiet = false } = {}) {
  try {
    const raw = byId("jsonEditor").value
    const parsed = parseJsonEditor()
    state.draft = normalizeConfig(parsed)
    state.removedModelFilters = state.removedModelFilters || encode(state.draft) !== encode(parsed)
    if (state.channel && !scopedEntry(state.draft, state.channel) && !state.providers.some((provider) => provider.id === state.channel)) { state.channel = ""; state.model = undefined }
    else if (state.model !== undefined && !scopedEntry(state.draft, state.channel, state.model) && !modelCatalog.get(state.channel)?.some((model) => model.id === state.model)) state.model = undefined
    byId("jsonError").textContent = ""
    byId("jsonEditor").removeAttribute("aria-invalid")
    state.jsonBaseline = encode(state.draft) === encode(parsed) ? raw : JSON.stringify(state.draft, null, 2)
    byId("jsonEditor").value = state.jsonBaseline
    renderSidebar()
    renderEditor()
    if (!quiet) notify("已应用到草稿，尚未保存")
    return true
  } catch (error) {
    byId("jsonError").textContent = error.message
    byId("jsonEditor").setAttribute("aria-invalid", "true")
    byId("jsonEditor").focus()
    return false
  }
}

async function save() {
  if (!state.loaded || state.saving || state.loading) return
  if (rawJsonDirty() && !applyJson({ quiet: true })) return
  if (!dirty()) return
  const error = validateConfig(state.draft)
  if (error) { notify(error); return }
  state.saving = true
  renderStatus()
  const submitted = clone(state.draft)
  try {
    const actual = await timeout(globalThis.magpie.options.get(), "读取当前配置超时，请稍后重试。") || {}
    if (encode(actual) !== encode(state.saved)) throw new Error("配置已在其他窗口更改。请先复制当前草稿，再重新载入，避免覆盖其他更改。")
    const delay = 1100 - (Date.now() - state.lastWrite)
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay))
    state.lastWrite = Date.now()
    const saved = await timeout(globalThis.magpie.options.set(submitted), "保存结果尚未确认，请先重新载入核对，不要重复保存。")
    if (!isObject(saved)) throw new Error("Magpie 未返回保存结果，请重新载入核对。")
    state.saved = clone(saved)
    state.saveError = ""
    state.removedModelFilters = false
    if (encode(state.draft) === encode(submitted)) state.draft = clone(saved)
    byId("connectionError").hidden = true
    notify(globalThis.magpie.preview ? "预览配置已保存到当前浏览器，不会影响 Magpie" : "配置已保存")
  } catch (error) {
    state.saveError = error.message
  } finally { state.saving = false; renderStatus(); renderPreview() }
}

async function loadOptions({ force = false } = {}) {
  if (state.loading || state.saving) return
  if (!force && (dirty() || rawJsonDirty()) && !await confirmAction("重新载入配置？", "所有未保存的更改将被丢弃，并读取 Magpie 中已保存的配置。", "丢弃并载入")) return
  state.loading = true
  document.querySelector(".workspace").inert = true
  byId("jsonToggle").disabled = true
  byId("main").setAttribute("aria-busy", "true")
  renderStatus("正在读取配置…")
  try {
    const bridge = globalThis.magpie
    if (!bridge?.options) throw new Error("请在 Magpie 的插件页面打开，或运行 npm run dev 进行本地预览。")
    const initialTheme = await timeout(bridge.ready, "连接 Magpie 超时，请重新打开插件页面。")
    const options = await timeout(bridge.options.get(), "读取配置超时，请重新连接。") || {}
    const error = validateConfig(options)
    if (error) throw new Error("已保存的配置无效：" + error)
    state.draft = normalizeConfig(options)
    state.removedModelFilters = encode(state.draft) !== encode(options)
    state.saved = clone(options)
    agentChoices.clear()
    byId("addAgentPanel").hidden = true
    state.saveError = ""
    state.loaded = true
    state.view = "config"
    renderViews()
    byId("connectionError").hidden = true
    byId("previewBadge").hidden = !bridge.preview
    byId("connectionStatus").textContent = bridge.preview ? "本地预览 · 示例渠道" : "已连接 Magpie"
    byId("connectionDot").classList.add("connected")
    if (isObject(initialTheme)) applyTheme(initialTheme)
    else if (isObject(bridge.theme)) applyTheme(bridge.theme)
    try {
      const result = await timeout(bridge.read("providers:list"), "读取渠道超时。")
      const providers = Array.isArray(result) ? result : result?.providers || []
      state.providers = providers.filter((provider) => typeof provider?.id === "string").map((provider) => ({ id: provider.id, name: String(provider.name || provider.id) }))
    } catch { notify("渠道列表暂不可用，仍可编辑已保存的渠道或手动添加 ID。") }
    if (state.channel && !state.providers.some((provider) => provider.id === state.channel) && !scopedEntry(state.draft, state.channel)) { state.channel = ""; state.model = undefined }
    if (state.model !== undefined && !scopedEntry(state.draft, state.channel, state.model) && !modelCatalog.get(state.channel)?.some((model) => model.id === state.model)) state.model = undefined
    renderSidebar()
  } catch (error) {
    byId("connectionMessage").textContent = error.message
    byId("connectionError").hidden = false
    byId("connectionStatus").textContent = "连接失败"
    byId("connectionDot").classList.remove("connected")
  } finally {
    state.loading = false
    document.querySelector(".workspace").inert = false
    byId("jsonToggle").disabled = !state.loaded
    byId("main").setAttribute("aria-busy", "false")
    renderSidebar()
    renderViews()
    renderEditor()
    if (state.loaded) loadModelCatalog(true)
  }
}

function applyTheme(theme) {
  if (!isObject(theme)) return
  const root = document.documentElement
  if (typeof theme.dark === "boolean") {
    root.dataset.theme = theme.dark ? "dark" : "light"
    root.style.colorScheme = theme.dark ? "dark" : "light"
  }
  if (typeof theme.lang === "string" && theme.lang) root.lang = theme.lang
  if (isObject(theme.tokens)) {
    for (const [key, value] of Object.entries(theme.tokens)) {
      if (typeof value === "string" && /^[a-z0-9-]+$/i.test(key)) root.style.setProperty("--magpie-" + key, value)
    }
  }
}

function handlePromptInput(value) {
  if (byId("prompt").value !== value) byId("prompt").value = value
  updateField("system_prompt", value)
  renderPreset()
}
byId("prompt").addEventListener("input", () => handlePromptInput(byId("prompt").value))
byId("promptFullscreen").addEventListener("input", () => handlePromptInput(byId("promptFullscreen").value))
function updatePromptViewport() {
  const viewport = globalThis.visualViewport
  const dialog = byId("promptDialog")
  if (!dialog.open || !viewport || viewport.height <= 0) return
  dialog.style.setProperty("--editor-height", viewport.height + "px")
  dialog.style.setProperty("--editor-top", viewport.offsetTop + "px")
}
globalThis.visualViewport?.addEventListener("resize", updatePromptViewport)
globalThis.visualViewport?.addEventListener("scroll", updatePromptViewport)
byId("openPromptEditor").addEventListener("click", () => {
  const prompt = byId("prompt")
  const editor = byId("promptFullscreen")
  editor.value = prompt.value
  editor.readOnly = prompt.readOnly
  byId("promptDialogTitle").textContent = prompt.readOnly ? "查看系统提示词（只读）" : "系统提示词"
  editor.setSelectionRange(prompt.selectionStart, prompt.selectionEnd, prompt.selectionDirection)
  byId("promptDialogScope").textContent = state.channel ? channelName(state.channel) + (state.model === undefined ? " · 全部模型" : " / " + state.model) : "全局默认 · 全部渠道"
  byId("promptDialog").showModal()
  updatePromptViewport()
  editor.focus({ preventScroll: true })
  editor.scrollTop = prompt.scrollTop
})
byId("promptDialog").addEventListener("close", () => {
  byId("promptDialog").style.removeProperty("--editor-height")
  byId("promptDialog").style.removeProperty("--editor-top")
  const editor = byId("promptFullscreen")
  byId("prompt").setSelectionRange(editor.selectionStart, editor.selectionEnd, editor.selectionDirection)
  byId("prompt").scrollTop = editor.scrollTop
})
byId("closePromptDialog").addEventListener("click", () => byId("promptDialog").close())
byId("savePromptDialog").addEventListener("click", save)
byId("promptPreset").addEventListener("change", renderPresetCandidate)
byId("presetSearch").addEventListener("input", renderPresetTools)
byId("openPreset").addEventListener("click", () => {
  byId("presetSearch").value = ""
  byId("presetToolStep").hidden = false
  byId("presetTypeStep").hidden = true
  byId("fillPreset").hidden = true
  renderPresetTools()
  byId("presetDialog").showModal()
  byId("presetSearch").focus()
})
byId("choosePresetTool").addEventListener("click", () => {
  byId("presetToolStep").hidden = false
  byId("presetTypeStep").hidden = true
  byId("fillPreset").hidden = true
  byId("presetSearch").focus()
})
byId("fillPreset").addEventListener("click", () => { byId("presetDialog").close(); selectPreset() })
byId("closePreset").addEventListener("click", () => byId("presetDialog").close())
for (const id of ["reviewChanges", "reviewPromptChanges"]) byId(id).addEventListener("click", () => { renderChanges(); byId("changesDialog").showModal() })
byId("closeChanges").addEventListener("click", () => byId("changesDialog").close())
byId("editOrigin").addEventListener("click", async () => {
  await selectScope(promptOriginScope === "global" ? "" : state.channel, promptOriginScope === "model" ? state.model : undefined)
  byId("prompt").focus()
})
byId("customizeScope").addEventListener("click", () => { byId("scopeMode").value = "custom"; byId("scopeMode").dispatchEvent(new Event("change")); byId("prompt").focus() })
byId("previewSettings").addEventListener("click", async () => {
  if (modeFor(currentEntry(), !state.channel) !== "custom") {
    const source = fieldSources(state.draft, state.channel, state.model).override || "global"
    await selectScope(source === "global" ? "" : state.channel, source === "model" ? state.model : undefined)
  }
  await selectView("config")
  byId("advanced").open = true
  byId("override").focus()
})
byId("override").addEventListener("change", () => updateField("override", byId("override").checked))
for (const position of ["append", "prepend"]) byId(position).addEventListener("click", () => {
  updateField("position", position)
  byId("append").setAttribute("aria-pressed", String(position === "append"))
  byId("prepend").setAttribute("aria-pressed", String(position === "prepend"))
})
byId("agents").addEventListener("change", (event) => {
  if (!state.loaded || modeFor(currentEntry(), !state.channel) !== "custom") return
  const input = event.target
  if (input === byId("allAgents")) {
    if (input.checked) updateField("agents", [])
  } else if (input.matches("#agentOptions input")) {
    const selected = new Set(policy().options.agents || [])
    if (input.checked) selected.add(input.value)
    else selected.delete(input.value)
    updateField("agents", [...selected])
  }
  syncAgentSelection()
})
byId("scopeMode").addEventListener("change", () => {
  const mode = byId("scopeMode").value
  if (mode === "inherit" && state.channel && currentEntry() && [...CONFIG_FIELDS, "enabled"].some((key) => own(currentEntry(), key))) {
    const channel = state.channel
    const model = state.model
    const label = model ?? channelName(channel)
    confirmAction("恢复继承？", "“" + label + "”的独立提示词、注入选项和筛选规则将移除并恢复继承上级。其他范围不变，点击保存后生效。", "恢复继承").then((accepted) => {
      if (!accepted || state.channel !== channel || state.model !== model) { renderEditor(); return }
      inheritEntry(state.draft, channel, model)
      renderSidebar()
      renderEditor()
    })
    return
  }
  if (!state.channel) state.draft.enabled = mode !== "off"
  else if (mode === "inherit") inheritEntry(state.draft, state.channel, state.model)
  else {
    const entry = { ...currentEntry(), ...(mode === "custom" ? policy().options : {}), enabled: mode !== "off" }
    if (mode === "custom" && !own(entry, "system_prompt")) entry.system_prompt = ""
    setEntry(state.draft, state.channel, state.model, entry)
  }
  renderSidebar()
  renderEditor()
})
byId("save").addEventListener("click", save)
byId("saveRetry").addEventListener("click", save)
byId("goGlobal").addEventListener("click", () => selectScope(""))
byId("channelSelect").addEventListener("change", () => selectScope(byId("channelSelect").value))
byId("modelSelect").addEventListener("change", () => selectScope(state.channel, byId("modelSelect").value || undefined))

function scopeControlsFor(kind) {
  return kind === "channel"
    ? { select: byId("channelSelect"), trigger: byId("channelPickerTrigger") }
    : { select: byId("modelSelect"), trigger: byId("modelPickerTrigger") }
}

function syncScopeTrigger(kind, value, title, disabled) {
  const { trigger } = scopeControlsFor(kind)
  if (!trigger) return
  const current = scopePickerItems[kind].find((item) => item.value === value) || scopePickerItems[kind][0]
  if (current) {
    trigger.querySelector(".select-trigger-label").textContent = current.label
    const statusEl = trigger.querySelector(".select-trigger-status")
    statusEl.textContent = current.status
    statusEl.dataset.tone = current.tone
  }
  trigger.title = title
  trigger.disabled = disabled
}

function positionScopeMenu() {
  if (!activeScopePicker) return
  const menu = byId("scopePickerMenu")
  const { trigger } = scopeControlsFor(activeScopePicker)
  const rect = trigger.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) { closeScopeMenu(); return }
  const width = Math.min(Math.max(rect.width, 280), innerWidth - 20)
  const left = Math.min(Math.max(10, rect.left), innerWidth - width - 10)
  const spaceBelow = innerHeight - rect.bottom - 12
  const spaceAbove = rect.top - 12
  menu.style.width = Math.round(width) + "px"
  menu.style.left = Math.round(left) + "px"
  if (spaceBelow >= 180 || spaceBelow >= spaceAbove) {
    const maxHeight = Math.min(400, Math.max(120, Math.floor(spaceBelow)))
    menu.style.maxHeight = maxHeight + "px"
    menu.style.top = Math.round(rect.bottom + 6) + "px"
  } else {
    const maxHeight = Math.min(400, Math.max(120, Math.floor(spaceAbove)))
    menu.style.maxHeight = maxHeight + "px"
    const natural = Math.min(menu.scrollHeight, maxHeight)
    menu.style.top = Math.round(Math.max(10, rect.top - natural - 6)) + "px"
  }
}

function setActiveScopeOption(index) {
  const options = [...byId("scopePickerMenu").querySelectorAll(".scope-menu-option")]
  if (!options.length) { activeScopeIndex = -1; return }
  activeScopeIndex = Math.max(0, Math.min(index, options.length - 1))
  options.forEach((button, idx) => button.classList.toggle("is-active", idx === activeScopeIndex))
  options[activeScopeIndex]?.scrollIntoView({ block: "nearest" })
}

function closeScopeMenu({ restoreFocus = false } = {}) {
  const kind = activeScopePicker
  if (!kind) return
  activeScopePicker = null
  activeScopeIndex = -1
  const menu = byId("scopePickerMenu")
  const { select, trigger } = scopeControlsFor(kind)
  trigger.setAttribute("aria-expanded", "false")
  menu.hidden = true
  if (typeof menu.hidePopover === "function") {
    try { menu.hidePopover() } catch {}
  }
  if (restoreFocus) select.focus({ preventScroll: true })
}

async function commitScopeMenuOption(kind, value) {
  closeScopeMenu({ restoreFocus: true })
  if (kind === "channel") await selectScope(value)
  else await selectScope(state.channel, value || undefined)
}

function renderScopeMenu(kind) {
  const menu = byId("scopePickerMenu")
  const { select } = scopeControlsFor(kind)
  const items = scopePickerItems[kind]
  const fragment = document.createDocumentFragment()
  let selectedIdx = 0
  items.forEach((item, index) => {
    const selected = item.value === select.value
    if (selected) selectedIdx = index
    const option = document.createElement("button")
    option.type = "button"
    option.className = "scope-menu-option"
    option.setAttribute("role", "option")
    option.setAttribute("aria-selected", String(selected))
    option.dataset.value = item.value
    const check = document.createElement("span")
    check.className = "scope-menu-check"
    check.setAttribute("aria-hidden", "true")
    if (selected) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
      svg.setAttribute("viewBox", "0 0 16 16")
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
      path.setAttribute("d", "m3.5 8.5 3 3 6-7")
      svg.append(path)
      check.append(svg)
    }
    const label = document.createElement("span")
    label.className = "scope-menu-label"
    label.textContent = item.label
    const badge = document.createElement("span")
    badge.className = "scope-menu-status"
    badge.dataset.tone = item.tone
    badge.textContent = item.status
    option.append(check, label, badge)
    option.addEventListener("mouseenter", () => setActiveScopeOption(index))
    option.addEventListener("click", () => commitScopeMenuOption(kind, item.value))
    fragment.append(option)
    if (item.dividerAfter) {
      const divider = document.createElement("div")
      divider.className = "scope-menu-divider"
      divider.setAttribute("role", "separator")
      fragment.append(divider)
    }
  })
  menu.replaceChildren(fragment)
  menu.setAttribute("aria-label", kind === "channel" ? "选择作用渠道" : "选择模型范围")
  setActiveScopeOption(selectedIdx)
  positionScopeMenu()
}

function openScopeMenu(kind) {
  const { select, trigger } = scopeControlsFor(kind)
  if (select.disabled) return
  if (activeScopePicker === kind) { closeScopeMenu({ restoreFocus: true }); return }
  if (activeScopePicker) closeScopeMenu()
  activeScopePicker = kind
  const menu = byId("scopePickerMenu")
  trigger.setAttribute("aria-expanded", "true")
  menu.hidden = false
  if (typeof menu.showPopover === "function") {
    try { menu.showPopover() } catch {}
  }
  renderScopeMenu(kind)
}

for (const kind of ["channel", "model"]) {
  const { select, trigger } = scopeControlsFor(kind)
  trigger.addEventListener("click", (event) => {
    event.preventDefault()
    event.stopPropagation()
    openScopeMenu(kind)
  })
  select.addEventListener("keydown", (event) => {
    if (activeScopePicker === kind) return
    if ([" ", "Enter", "ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault()
      event.stopPropagation()
      openScopeMenu(kind)
    }
  })
}

byId("scopePickerMenu").addEventListener("toggle", (event) => {
  if (event.newState === "closed" && activeScopePicker) {
    const { trigger } = scopeControlsFor(activeScopePicker)
    trigger.setAttribute("aria-expanded", "false")
    byId("scopePickerMenu").hidden = true
    activeScopePicker = null
    activeScopeIndex = -1
  }
})

document.addEventListener("pointerdown", (event) => {
  if (!activeScopePicker) return
  const menu = byId("scopePickerMenu")
  const { trigger } = scopeControlsFor(activeScopePicker)
  if (!menu.contains(event.target) && !trigger.contains(event.target)) closeScopeMenu()
})

document.addEventListener("keydown", (event) => {
  if (!activeScopePicker) return
  const items = scopePickerItems[activeScopePicker]
  if (event.key === "Escape") { event.preventDefault(); closeScopeMenu({ restoreFocus: true }); return }
  if (event.key === "ArrowDown") { event.preventDefault(); setActiveScopeOption((activeScopeIndex + 1) % items.length); return }
  if (event.key === "ArrowUp") { event.preventDefault(); setActiveScopeOption((activeScopeIndex - 1 + items.length) % items.length); return }
  if (event.key === "Home") { event.preventDefault(); setActiveScopeOption(0); return }
  if (event.key === "End") { event.preventDefault(); setActiveScopeOption(items.length - 1); return }
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault()
    const chosen = items[activeScopeIndex]
    if (chosen) commitScopeMenuOption(activeScopePicker, chosen.value)
    return
  }
  if (event.key === "Tab") { closeScopeMenu(); return }
  if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
    clearTimeout(pickerSearchTimer)
    pickerSearch = (pickerSearch + event.key).toLowerCase()
    pickerSearchTimer = setTimeout(() => { pickerSearch = "" }, 600)
    const match = items.findIndex((item) => item.label.toLowerCase().startsWith(pickerSearch))
    const fallback = match >= 0 ? match : items.findIndex((item) => item.label.toLowerCase().includes(pickerSearch))
    if (fallback >= 0) setActiveScopeOption(fallback)
  }
})

addEventListener("resize", () => { if (activeScopePicker) positionScopeMenu() })
addEventListener("scroll", (event) => { if (activeScopePicker && event.target !== byId("scopePickerMenu")) positionScopeMenu() }, true)
byId("refreshModels").addEventListener("click", () => loadModelCatalog(true))
byId("refreshAgents").addEventListener("click", () => loadModelCatalog(true))
byId("addAgent").addEventListener("click", () => {
  if (!state.loaded || modeFor(currentEntry(), !state.channel) !== "custom") return
  byId("addAgentPanel").hidden = false
  byId("agentError").textContent = ""
  byId("agentId").focus()
})
byId("cancelAgent").addEventListener("click", () => {
  byId("addAgentPanel").hidden = true
  byId("agentError").textContent = ""
  byId("addAgent").focus()
})
byId("confirmAgent").addEventListener("click", () => {
  if (!state.loaded || modeFor(currentEntry(), !state.channel) !== "custom") return
  const agent = byId("agentId").value.trim()
  if (!agent || agent.length > 200 || /\s/.test(agent)) {
    byId("agentError").textContent = "请输入精确 Agent ID，不能包含空白字符。"
    byId("agentId").focus()
    return
  }
  agentChoices.add(agent)
  const selected = new Set(policy().options.agents || [])
  selected.add(agent)
  updateField("agents", [...selected])
  byId("agentId").value = ""
  byId("agentError").textContent = ""
  byId("addAgentPanel").hidden = true
  renderAgents()
  ;[...byId("agentOptions").querySelectorAll("input")].find((input) => input.value === agent)?.focus({ preventScroll: true })
})
byId("agentId").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); byId("confirmAgent").click() }
  else if (event.key === "Escape") { event.preventDefault(); byId("cancelAgent").click() }
})
const pageTabs = [...document.querySelectorAll('[role="tab"]')]
for (const [index, tab] of pageTabs.entries()) {
  tab.addEventListener("click", () => selectView(["config", "preview", "json"][index]))
  tab.addEventListener("keydown", (event) => {
    let target
    if (event.key === "ArrowRight") target = (index + 1) % pageTabs.length
    if (event.key === "ArrowLeft") target = (index + pageTabs.length - 1) % pageTabs.length
    if (event.key === "Home") target = 0
    if (event.key === "End") target = pageTabs.length - 1
    if (target === undefined) return
    event.preventDefault()
    pageTabs[target].focus()
  })
}
document.querySelector(".skip-link").addEventListener("click", async (event) => {
  event.preventDefault()
  await selectView("config")
  if (state.view === "config") byId("prompt").focus()
})
byId("reload").addEventListener("click", () => loadOptions())
byId("retry").addEventListener("click", () => loadOptions())
byId("previewProtocol").addEventListener("change", renderPreview)
byId("hasExisting").addEventListener("change", renderPreview)
byId("showPayload").addEventListener("click", () => { byId("payload").hidden = !byId("payload").hidden; byId("showPayload").setAttribute("aria-expanded", String(!byId("payload").hidden)); byId("showPayload").textContent = byId("payload").hidden ? "查看请求" : "收起请求" })
byId("addChannel").addEventListener("click", () => { if (!state.loaded) return; byId("addChannelPanel").hidden = false; byId("channelError").textContent = ""; byId("channelId").focus() })
byId("cancelChannel").addEventListener("click", () => { byId("addChannelPanel").hidden = true; byId("addChannel").focus() })
byId("confirmChannel").addEventListener("click", async () => {
  const channel = byId("channelId").value.trim()
  if (!channel || channel.length > 200 || /[\s/\\]/.test(channel)) { byId("channelError").textContent = "请输入实际渠道 ID，不能包含空格或斜杠。"; return }
  if (state.jsonOpen) { await selectView("config"); if (state.jsonOpen) return }
  if (!scopedEntry(state.draft, channel)) setEntry(state.draft, channel, undefined, {})
  byId("addChannelPanel").hidden = true
  byId("channelId").value = ""
  await selectScope(channel)
  byId("channelSelect").focus({ preventScroll: true })
})
byId("addModel").addEventListener("click", () => { byId("addModelPanel").hidden = false; byId("modelError").textContent = ""; byId("modelId").focus() })
byId("cancelModel").addEventListener("click", () => { byId("addModelPanel").hidden = true; byId("addModel").focus() })
byId("confirmModel").addEventListener("click", async () => {
  const model = byId("modelId").value.trim()
  if (!model || model.length > 500 || /\s/.test(model)) { byId("modelError").textContent = "请输入完整模型 ID，不能包含空白字符。"; return }
  if (!state.channel) return
    if (scopedEntry(state.draft, state.channel, model)) { byId("modelError").textContent = "该模型已存在，请从模型范围中选择。"; return }
  if (state.jsonOpen) { await selectView("config"); if (state.jsonOpen) return }
  setEntry(state.draft, state.channel, model, {})
  byId("modelId").value = ""
  await selectScope(state.channel, model)
  byId("modelSelect").focus({ preventScroll: true })
})
for (const [id, button] of [["channelId", "confirmChannel"], ["modelId", "confirmModel"]]) byId(id).addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); byId(button).click() } })
byId("removeScope").addEventListener("click", async () => {
  const channel = state.channel
  const model = state.model
  const label = model ?? channelName(channel)
  if (!await confirmAction("移除" + (model === undefined ? "渠道" : "模型") + "配置？", "将移除“" + label + "”的" + (model === undefined ? "渠道配置及其全部模型规则" : "独立规则") + "，改为继承上级。保存后生效。", "移除配置")) return
  if (model === undefined) delete state.draft.channels[channel]
  else delete state.draft.channels[channel].modelOverrides[model]
  selectScope(model === undefined ? "" : channel)
})
byId("jsonEditor").addEventListener("input", () => { byId("jsonError").textContent = ""; byId("jsonEditor").removeAttribute("aria-invalid"); renderStatus() })
byId("applyJson").addEventListener("click", () => applyJson())
byId("importFile").addEventListener("click", () => byId("fileInput").click())
byId("fileInput").addEventListener("change", async () => {
  const file = byId("fileInput").files[0]
  byId("fileInput").value = ""
  if (!file) return
  if (file.size > 1_000_000) { byId("jsonError").textContent = "配置文件不能超过 1 MB。"; return }
  try { byId("jsonEditor").value = await file.text(); renderStatus(); notify("文件已载入编辑器，请检查后应用到草稿") } catch { byId("jsonError").textContent = "无法读取文件，请重新选择。" }
})
async function copyConfiguration(value) {
  const text = JSON.stringify(value, null, 2)
  try { await navigator.clipboard.writeText(text); notify("配置已复制") }
  catch {
    byId("copyText").value = text
    byId("copyDialog").showModal()
    byId("copyText").focus()
    byId("copyText").setSelectionRange(0, text.length)
  }
}
byId("closeCopyDialog").addEventListener("click", () => byId("copyDialog").close())
function configurationToCopy() {
  try { return normalizeConfig(rawJsonDirty() ? parseJsonEditor() : state.draft) }
  catch (error) {
    byId("jsonError").textContent = error.message
    byId("jsonEditor").setAttribute("aria-invalid", "true")
    byId("jsonEditor").focus()
    return null
  }
}
byId("copyJson").addEventListener("click", () => { const config = configurationToCopy(); if (config) copyConfiguration(config) })
byId("copyScope").addEventListener("click", () => {
  const config = configurationToCopy()
  if (!config) return
  copyConfiguration(scopeOptions(config, state.channel, state.model))
})
addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s" && !event.isComposing) {
    event.preventDefault()
    const modal = document.querySelector("dialog:modal")
    if (!modal || modal.id === "promptDialog") save()
  }
})
addEventListener("beforeunload", (event) => { if (dirty() || rawJsonDirty()) { event.preventDefault(); event.returnValue = "" } })
globalThis.magpie?.onTheme?.(applyTheme)
const header = document.querySelector(".topbar")
const headerSize = new ResizeObserver(() => {
  const height = Math.ceil(header.getBoundingClientRect().height)
  document.documentElement.style.setProperty("--topbar-height", height + "px")
  document.documentElement.style.setProperty("--sticky-height", height + Math.ceil(document.querySelector(".page-nav").getBoundingClientRect().height) + "px")
})
headerSize.observe(header)
headerSize.observe(document.querySelector(".page-nav"))
byId("referenceCheckedAt").textContent = "核验 " + REFERENCE_CHECKED_AT
for (const reference of PROMPT_REFERENCES) {
  const item = document.createElement("li")
  const link = document.createElement("a")
  link.href = reference.url
  link.target = "_blank"
  link.rel = "noopener noreferrer"
  link.dataset.reference = ""
  link.textContent = reference.name
  link.setAttribute("aria-label", reference.name + "（外部链接）")
  const date = document.createElement("time")
  date.dateTime = reference.lastCommitAt
  date.textContent = "最近提交 " + reference.lastCommitAt
  date.title = reference.commit
  item.append(link, date)
  byId("referenceList").append(item)
}
let referenceFocus
document.addEventListener("click", (event) => {
  const link = event.target.closest?.("a[data-reference]")
  if (!link || event.button !== 0 || self === top) return
  event.preventDefault()
  referenceFocus = link
  byId("referenceUrl").value = link.href
  byId("referenceHelp").textContent = "当前宿主限制外部跳转，可复制链接到浏览器打开。"
  byId("referenceDialog").showModal()
  byId("referenceUrl").focus()
  byId("referenceUrl").select()
})
byId("closeReference").addEventListener("click", () => byId("referenceDialog").close())
byId("referenceDialog").addEventListener("close", () => referenceFocus?.focus())
byId("copyReference").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(byId("referenceUrl").value)
    byId("referenceHelp").textContent = "链接已复制，可粘贴到浏览器打开。"
  } catch {
    byId("referenceHelp").textContent = "无法直接写入剪贴板，请长按链接或按 ⌘C / Ctrl+C 复制。"
    byId("referenceUrl").focus()
    byId("referenceUrl").select()
  }
})
loadOptions({ force: true })
