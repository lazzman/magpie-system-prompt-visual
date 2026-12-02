import { chromium } from "playwright"
import assert from "node:assert/strict"
import { mkdir } from "node:fs/promises"
import { startDevServer, previewModels } from "./dev.mjs"
import { PROMPT_PRESETS, PROMPT_REFERENCES } from "../src/presets.js"

const availablePresets = PROMPT_PRESETS.filter((preset) => typeof preset.prompt === "string")

const artifactRoot = new URL("../.artifacts/", import.meta.url)
await mkdir(artifactRoot, { recursive: true })
const server = await startDevServer({ port: 0 })
const address = "http://127.0.0.1:" + server.address().port
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome", headless: true })
const failures = []
let checks = 0

async function check(name, action) {
  try { await action(); checks++; console.log("通过：" + name) }
  catch (error) { failures.push(name + "：" + error.stack); console.error("失败：" + name) }
}

async function ready(page) {
  await page.goto(address)
  await page.locator('#main[aria-busy="false"]').waitFor()
  await page.waitForFunction(() => document.getElementById("saveStatus").textContent === "所有更改已保存")
}

async function chooseScope(page, channel = "", model) {
  if (await page.locator("#channelSelect").inputValue() !== channel) await page.locator("#channelSelect").selectOption(channel)
  if (channel && await page.locator("#modelSelect").inputValue() !== (model ?? "")) await page.locator("#modelSelect").selectOption(model ?? "")
}

async function isolatedPage(options, action) {
  const context = await browser.newContext({ reducedMotion: "reduce", ...options })
  try {
    const page = await context.newPage()
    await ready(page)
    await action(page)
  } finally { await context.close() }
}

try {
  const context = await browser.newContext({ viewport: { width: 1320, height: 1050 }, colorScheme: "light", reducedMotion: "reduce" })
  const page = await context.newPage()
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await ready(page)

  await check("首屏、连接状态与桌面布局", async () => {
    assert.equal(await page.locator("#previewBadge").isVisible(), true)
    assert.equal(await page.locator("#prompt").isEnabled(), true)
    assert.equal(await page.locator("#save").isEnabled(), false)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    await page.screenshot({ path: new URL("desktop-light.png", artifactRoot).pathname, fullPage: true })
  })

  await check("渠道继承、独立配置和模型覆盖", async () => {
    await chooseScope(page, "openai")
    assert.equal(await page.locator("#scopeMode").inputValue(), "inherit")
    assert.equal(await page.locator("#prompt").isEnabled(), false)
    await page.locator("#scopeMode").selectOption("custom")
    await page.locator("#prompt").fill("渠道提示词")
    await chooseScope(page, "openai", "gpt-5.2")
    assert.equal(await page.locator("#prompt").inputValue(), "渠道提示词")
    await page.locator("#scopeMode").selectOption("custom")
    await page.locator("#prompt").fill("模型独立提示词")
    await page.locator("#scopeMode").selectOption("off")
    assert.match(await page.locator("#effectivePrompt").textContent(), /不注入/)
    await page.locator("#scopeMode").selectOption("inherit")
    await page.locator("#dialogConfirm").click()
    assert.equal(await page.locator("#prompt").inputValue(), "渠道提示词")
  })

  await check("切换范围不丢草稿，正式保存后可回读", async () => {
    await chooseScope(page, "openai")
    assert.equal(await page.locator("#prompt").inputValue(), "渠道提示词")
    await page.locator("#save").click()
    await page.locator("#save:disabled").waitFor()
    assert.equal(await page.evaluate(async () => (await magpie.options.get()).channels.openai.system_prompt), "渠道提示词")
    await page.reload()
    await page.locator('#main[aria-busy="false"]').waitFor()
    await chooseScope(page, "openai")
    assert.equal(await page.locator("#prompt").inputValue(), "渠道提示词")
  })

  await check("手动添加渠道和带路径的模型", async () => {
    await page.locator("#addChannel").click()
    await page.locator("#channelId").fill("custom-channel")
    await page.locator("#confirmChannel").click()
    await page.locator("#addModel").click()
    await page.locator("#modelId").fill("vendor/model-name")
    await page.locator("#confirmModel").click()
    assert.equal(await page.locator("#scopeTitle").textContent(), "vendor/model-name")
    await page.locator("#scopeMode").selectOption("custom")
    await page.locator("#prompt").fill("自定义模型提示词")
    assert.equal(await page.locator("#modelSelect").inputValue(), "vendor/model-name")
    assert.equal(await page.locator('#modelSelect option[value="vendor/model-name"]').count(), 1)
  })

  await check("移除配置有后果提示，取消不删除", async () => {
    await page.locator("#removeScope").click()
    assert.equal(await page.locator("#confirmDialog").isVisible(), true)
    await page.locator("#dialogCancel").click()
    assert.equal(await page.locator("#scopeTitle").textContent(), "vendor/model-name")
    await page.locator("#removeScope").click()
    await page.locator("#dialogConfirm").click()
    assert.equal(await page.locator('.scope-button[data-model="vendor/model-name"]').count(), 0)
  })

  const legacy = { system_prompt: "完整配置", override: true, position: "prepend", agents: ["codex"], future: { preserved: true } }
  await check("JSON 导入、当前字段类型校验与未知字段往返", async () => {
    await page.locator("#jsonToggle").click()
    await page.locator("#jsonEditor").fill('{"agents":"错误类型"}')
    await page.locator("#applyJson").click()
    assert.match(await page.locator("#jsonError").textContent(), /字符串数组/)
    await page.locator("#jsonEditor").fill(JSON.stringify(legacy))
    await page.locator("#applyJson").click()
    await page.locator("#save").click()
    await page.locator("#save:disabled").waitFor()
    assert.deepEqual(await page.evaluate(() => magpie.options.get()), legacy)
  })

  await check("JSON 未应用时离开需要确认", async () => {
    await page.locator("#jsonEditor").fill('{"system_prompt":"未应用"}')
    await page.locator("#configTab").click()
    await page.locator("#dialogCancel").click()
    assert.equal(await page.locator("#jsonView").isVisible(), true)
    await page.locator("#configTab").click()
    await page.locator("#dialogConfirm").click()
    assert.equal(await page.locator("#prompt").inputValue(), legacy.system_prompt)
  })

  await check("四协议请求预览", async () => {
    await page.locator("#previewTab").click()
    await page.locator("#hasExisting").check()
    await page.locator("#showPayload").click()
    for (const protocol of ["responses", "anthropic", "chat", "gemini"]) {
      await page.locator("#previewProtocol").selectOption(protocol)
      const awaitText = await page.locator("#payload").textContent()
      assert.ok(JSON.parse(awaitText))
    }
  })

  await check("外部修改不会被覆盖", async () => {
    await page.locator("#configTab").click()
    await page.locator("#prompt").fill("草稿必须保留")
    await page.evaluate(() => { window.originalGet = magpie.options.get; magpie.options.get = async () => ({ system_prompt: "其他窗口已修改" }); window.writes = 0; magpie.options.set = async () => { window.writes++; return {} } })
    await page.locator("#save").click()
    await page.locator("#saveError").waitFor()
    assert.match(await page.locator("#saveErrorMessage").textContent(), /其他窗口/)
    assert.equal(await page.evaluate(() => window.writes), 0)
    assert.equal(await page.locator("#prompt").inputValue(), "草稿必须保留")
    await page.evaluate(() => { magpie.options.get = window.originalGet })
  })

  await check("保存失败保留草稿", async () => {
    await page.evaluate(() => { magpie.options.set = async () => { throw new Error("模拟保存失败") } })
    await page.locator("#save").click()
    await page.waitForFunction(() => document.getElementById("saveErrorMessage").textContent === "模拟保存失败")
    assert.equal(await page.locator("#prompt").inputValue(), "草稿必须保留")
    assert.equal(await page.locator("#saveStatus").textContent(), "保存未完成，草稿已保留")
  })

  await check("滚动后的保存错误持续可见，重试成功并回读", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (errorPage) => {
      await errorPage.evaluate(() => {
        window.originalSet = magpie.options.set
        window.saveAttempts = 0
        magpie.options.set = async (value) => { window.saveAttempts++; if (window.saveAttempts === 1) throw new Error("网络暂不可用，请重试保存。"); return window.originalSet(value) }
      })
      await errorPage.locator("#prompt").fill("失败后必须保留的草稿")
      await errorPage.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
      await errorPage.locator("#save").click()
      await errorPage.locator("#saveError").waitFor()
      await errorPage.waitForFunction(() => document.getElementById("saveRetry").disabled === false)
      const errorRect = await errorPage.locator("#saveError").boundingBox()
      assert.ok(errorRect.y >= 0 && errorRect.y + errorRect.height <= 844, "保存错误必须保持在当前视口内")
      assert.equal(await errorPage.locator("#saveStatus").textContent(), "保存未完成，草稿已保留")
      assert.equal(await errorPage.locator("#prompt").inputValue(), "失败后必须保留的草稿")
      assert.equal(await errorPage.evaluate(async () => (await magpie.options.get()).system_prompt.includes("失败后")), false)
      await errorPage.locator("#prompt").fill("继续编辑仍保留失败状态")
      assert.equal(await errorPage.locator("#saveStatus").textContent(), "保存未完成，草稿已保留")
      assert.equal(await errorPage.locator("#saveError").isVisible(), true)
      await errorPage.screenshot({ path: new URL("save-error-mobile.png", artifactRoot).pathname, fullPage: true })
      await errorPage.locator("#saveRetry").click()
      await errorPage.waitForFunction(() => window.saveAttempts === 2 && document.getElementById("saveStatus").textContent === "所有更改已保存")
      await errorPage.waitForFunction(() => document.getElementById("saveError").hidden)
      assert.equal(await errorPage.evaluate(() => window.saveAttempts), 2)
      assert.equal(await errorPage.evaluate(async () => (await magpie.options.get()).system_prompt), "继续编辑仍保留失败状态")
      assert.equal(await errorPage.locator("#saveStatus").textContent(), "所有更改已保存")
    })
  })

  await check("顶部范围选择与页签支持键盘，切换不丢草稿", async () => {
    await isolatedPage({ viewport: { width: 1440, height: 1000 } }, async (keyboardPage) => {
      await chooseScope(keyboardPage, "openai", "gpt-5.2-codex")
      await keyboardPage.locator("#prompt").fill("页签之间保留草稿")
      await keyboardPage.locator("#configTab").focus()
      await keyboardPage.keyboard.press("ArrowRight")
      assert.equal(await keyboardPage.evaluate(() => document.activeElement.id), "previewTab")
      assert.equal(await keyboardPage.locator("#configTab").getAttribute("aria-selected"), "true")
      await keyboardPage.keyboard.press("Enter")
      assert.equal(await keyboardPage.locator("#previewView").isVisible(), true)
      assert.equal(await keyboardPage.locator("#visualView").isVisible(), false)
      assert.equal(await keyboardPage.locator("#effectivePrompt").textContent(), "页签之间保留草稿")
      await keyboardPage.keyboard.press("End")
      await keyboardPage.keyboard.press("Space")
      assert.equal(await keyboardPage.locator("#jsonView").isVisible(), true)
      assert.equal(JSON.parse(await keyboardPage.locator("#jsonEditor").inputValue()).channels.openai.modelOverrides["gpt-5.2-codex"].system_prompt, "页签之间保留草稿")
      await keyboardPage.keyboard.press("Home")
      await keyboardPage.keyboard.press("Enter")
      assert.equal(await keyboardPage.locator("#prompt").inputValue(), "页签之间保留草稿")
      assert.equal(await keyboardPage.locator('[role="tab"][aria-selected="true"]').count(), 1)
      assert.equal(await keyboardPage.locator('[role="tab"][tabindex="0"]').count(), 1)
    })
  })

  await check("全局暂停在模型编辑区明确可见，规则仍可编辑并可返回全局", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (pausedPage) => {
      await pausedPage.locator("#scopeMode").selectOption("off")
      await chooseScope(pausedPage, "openai", "gpt-5.2-codex")
      assert.equal(await pausedPage.locator("#scopeMode").inputValue(), "custom")
      assert.equal(await pausedPage.locator("#prompt").isEnabled(), true)
      assert.equal(await pausedPage.locator("#globalPauseStatus").isVisible(), true)
      assert.match(await pausedPage.locator("#globalPauseStatus").textContent(), /全局已暂停注入/)
      const noticeRect = await pausedPage.locator("#globalPauseStatus").boundingBox()
      const promptRect = await pausedPage.locator("#prompt").boundingBox()
      assert.ok(noticeRect.y < promptRect.y, "暂停原因应位于输入框之前")
      assert.match(await pausedPage.locator("#effectivePrompt").textContent(), /不注入/)
      await pausedPage.locator("#prompt").fill("暂停期间可预先编辑")
      await pausedPage.locator("#goGlobal").click()
      assert.equal(await pausedPage.locator("#scopeTitle").textContent(), "全局默认")
      assert.equal(await pausedPage.evaluate(() => document.activeElement.id), "channelSelect")
      await pausedPage.locator("#scopeMode").selectOption("custom")
      await chooseScope(pausedPage, "openai", "gpt-5.2-codex")
      assert.equal(await pausedPage.locator("#globalPauseStatus").isVisible(), false)
      assert.equal(await pausedPage.locator("#prompt").inputValue(), "暂停期间可预先编辑")
    })
  })

  await check("手机顶部直接选择渠道模型，跨尺寸保留焦点和当前范围", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (mobilePage) => {
      assert.equal(await mobilePage.locator("#channelSelect").isVisible(), true)
      assert.equal(await mobilePage.locator("#modelField").isVisible(), false)
      assert.equal(await mobilePage.locator(".sidebar").count(), 0)
      const initialPromptRect = await mobilePage.locator("#prompt").boundingBox()
      assert.ok(initialPromptRect.y < 480, "手机编辑区应在首屏内出现")
      await chooseScope(mobilePage, "openai", "gpt-5.2-codex")
      assert.equal(await mobilePage.locator("#modelField").isVisible(), true)
      assert.equal(await mobilePage.locator("#scopeTitle").textContent(), "gpt-5.2-codex")
      await mobilePage.locator("#modelSelect").focus()
      await mobilePage.setViewportSize({ width: 768, height: 900 })
      assert.equal(await mobilePage.evaluate(() => document.activeElement.id), "modelSelect")
      await mobilePage.setViewportSize({ width: 320, height: 844 })
      assert.equal(await mobilePage.evaluate(() => document.activeElement.id), "modelSelect")
      assert.equal(await mobilePage.locator("#modelSelect").inputValue(), "gpt-5.2-codex")
      assert.equal(await mobilePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await mobilePage.locator("#channelSelect").selectOption("")
      assert.equal(await mobilePage.locator("#modelField").isVisible(), false)
      assert.equal(await mobilePage.locator("#scopeTitle").textContent(), "全局默认")
    })
  })

  await check("深色桌面与 320/390/768 窄屏无横向溢出", async () => {
    const visualContext = await browser.newContext({ colorScheme: "dark", reducedMotion: "reduce" })
    const visualPage = await visualContext.newPage()
    await ready(visualPage)
    await visualPage.setViewportSize({ width: 1320, height: 1050 })
    await visualPage.screenshot({ path: new URL("desktop-dark.png", artifactRoot).pathname, fullPage: true })
    for (const width of [320, 390, 768]) {
      await visualPage.setViewportSize({ width, height: 900 })
      assert.equal(await visualPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "视口 " + width + " 存在横向溢出")
      if (width === 390) {
        await visualPage.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        await visualPage.screenshot({ path: new URL("mobile-dark.png", artifactRoot).pathname, fullPage: true, animations: "disabled" })
      }
    }
    await visualContext.close()
  })

  await check("手机跳到编辑器后正文与焦点不被吸顶栏遮挡", async () => {
    for (const width of [320, 390]) {
      await isolatedPage({ viewport: { width, height: 844 }, colorScheme: "dark" }, async (skipPage) => {
        await skipPage.keyboard.press("Tab")
        assert.equal(await skipPage.evaluate(() => document.activeElement.className), "skip-link")
        await skipPage.keyboard.press("Enter")
        await skipPage.waitForFunction(() => document.activeElement.id === "prompt")
        const visible = await skipPage.evaluate(() => {
          const prompt = document.getElementById("prompt").getBoundingClientRect()
          const header = document.querySelector(".topbar").getBoundingClientRect()
          return prompt.top >= header.bottom + 8
        })
        assert.equal(visible, true, width + "px 下提示词首行必须出现在顶栏下方")
      })
    }
  })

  await check("两组三十二份预设逐字填充，只修改当前草稿并区分精简身份标识与完整原文", async () => {
    await isolatedPage({ viewport: { width: 1440, height: 1000 } }, async (presetPage) => {
      const saved = await presetPage.evaluate(() => magpie.options.get())
      assert.equal(await presetPage.locator("#promptPreset optgroup").first().getAttribute("label"), "精简身份标识 · 可直接注入")
      assert.equal(await presetPage.locator("#promptPreset optgroup").nth(1).getAttribute("label"), "完整系统提示词 · 固定版本原文")
      for (const preset of availablePresets) {
        await presetPage.locator("#prompt").fill("")
        await presetPage.locator("#promptPreset").selectOption(preset.id)
        assert.equal(await presetPage.locator("#confirmDialog").isVisible(), false)
        assert.equal(await presetPage.locator("#prompt").inputValue(), preset.prompt)
        assert.equal(await presetPage.evaluate(() => document.activeElement.id), "prompt")
        assert.equal(await presetPage.locator("#promptPreset").inputValue(), preset.id)
        assert.equal(await presetPage.locator("#presetSource").isVisible(), true)
        const expectedPrefix = preset.category === "identity"
          ? (preset.sourceType === "community" ? "社区收录 · " : "官方提取 · ")
          : (preset.sourceType === "community" ? "社区原文 · " : "官方原文 · ")
        assert.equal(await presetPage.locator("#presetKind").textContent(), expectedPrefix + preset.label)
        assert.equal(await presetPage.locator("#presetVersion").textContent(), preset.commit.slice(0, 7))
        await presetPage.locator("#presetSource summary").click()
        assert.equal(await presetPage.locator("#presetLink").getAttribute("href"), preset.reference)
        assert.equal(await presetPage.locator("#presetNote").textContent(), preset.note)
        assert.equal(await presetPage.locator("#save").isEnabled(), true)
        assert.deepEqual(await presetPage.evaluate(() => magpie.options.get()), saved)
      }
      assert.equal(await presetPage.locator("#override").isChecked(), saved.override)
      assert.equal(await presetPage.locator("#append").getAttribute("aria-pressed"), "true")
      await presetPage.screenshot({ path: new URL("claude-code-desktop-light.png", artifactRoot).pathname, fullPage: true, animations: "disabled" })
      await presetPage.locator("#jsonToggle").click()
      const draft = JSON.parse(await presetPage.locator("#jsonEditor").inputValue())
      assert.deepEqual(draft, { ...saved, system_prompt: availablePresets.at(-1).prompt })
    })
  })

  await check("替换已有提示词须确认，取消和 Esc 不丢原内容", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (presetPage) => {
      const original = await presetPage.locator("#prompt").inputValue()
      await presetPage.locator("#promptPreset").selectOption("cline")
      await presetPage.locator("#confirmDialog").waitFor()
      assert.match(await presetPage.locator("#dialogMessage").textContent(), /现有文本会被替换/)
      await presetPage.locator("#dialogCancel").click()
      assert.equal(await presetPage.locator("#prompt").inputValue(), original)
      assert.equal(await presetPage.locator("#promptPreset").inputValue(), "")
      assert.equal(await presetPage.locator("#save").isEnabled(), false)
      assert.equal(await presetPage.evaluate(() => document.activeElement.id), "promptPreset")
      await presetPage.locator("#promptPreset").selectOption("grok-build")
      await presetPage.locator("#confirmDialog").waitFor()
      await presetPage.keyboard.press("Escape")
      assert.equal(await presetPage.locator("#prompt").inputValue(), original)
      await presetPage.locator("#promptPreset").selectOption("codex")
      await presetPage.locator("#dialogConfirm").click()
      assert.equal(await presetPage.locator("#prompt").inputValue(), PROMPT_PRESETS.find((preset) => preset.id === "codex").prompt)
      assert.equal(await presetPage.evaluate(() => document.activeElement.id), "prompt")
    })
  })

  await check("预设填充后可任意编辑，保存与刷新回读保留用户文本", async () => {
    await isolatedPage({ viewport: { width: 1440, height: 1000 } }, async (presetPage) => {
      const saved = await presetPage.evaluate(() => magpie.options.get())
      await presetPage.locator("#prompt").fill("")
      await presetPage.locator("#promptPreset").selectOption("codex")
      const edited = (await presetPage.locator("#prompt").inputValue()) + "\n\n用户补充：不要修改配置文件。"
      await presetPage.locator("#prompt").fill(edited)
      assert.equal(await presetPage.locator("#promptPreset").inputValue(), "")
      assert.equal(await presetPage.locator("#presetSource").isVisible(), false)
      await presetPage.locator("#save").click()
      await presetPage.waitForFunction(() => document.getElementById("saveStatus").textContent === "所有更改已保存")
      assert.deepEqual(await presetPage.evaluate(() => magpie.options.get()), { ...saved, system_prompt: edited })
      await presetPage.reload()
      await presetPage.locator('#main[aria-busy="false"]').waitFor()
      assert.equal(await presetPage.locator("#prompt").inputValue(), edited)
      assert.equal(await presetPage.locator("#promptPreset").inputValue(), "")
      assert.equal(await presetPage.locator("#presetSource").isVisible(), false)
    })
  })

  await check("Agent 多选可保存，渠道预设只修改当前提示词", async () => {
    await isolatedPage({ viewport: { width: 1440, height: 1000 } }, async (presetPage) => {
      await presetPage.evaluate(async () => {
        const config = await magpie.options.get()
        config.agents = ["codex", "claude"]
        await magpie.options.set(config)
      })
      await presetPage.reload()
      await presetPage.locator('#main[aria-busy="false"]').waitFor()
      const saved = await presetPage.evaluate(() => magpie.options.get())
      await chooseScope(presetPage, "openai")
      assert.equal(await presetPage.locator("#scopeMode").inputValue(), "inherit")
      assert.equal(await presetPage.locator("#promptPreset").isEnabled(), true)
      await presetPage.locator("#promptPreset").selectOption("codex")
      await presetPage.locator("#dialogConfirm").click()
      assert.equal(await presetPage.locator("#scopeMode").inputValue(), "custom")
      assert.equal(await presetPage.locator("#prompt").isEnabled(), true)
      await presetPage.locator("#advanced").evaluate((details) => { details.open = true })
      await presetPage.getByRole("checkbox", { name: "claude", exact: true }).uncheck()
      await presetPage.getByRole("checkbox", { name: "claude", exact: true }).check()
      await presetPage.locator("#promptPreset").selectOption("gemini-cli")
      await presetPage.locator("#dialogConfirm").click()
      await presetPage.locator("#save").click()
      await presetPage.waitForFunction(() => document.getElementById("saveStatus").textContent === "所有更改已保存")
      const result = await presetPage.evaluate(() => magpie.options.get())
      assert.equal(result.system_prompt, saved.system_prompt)
      assert.deepEqual(result.channels.anthropic, saved.channels.anthropic)
      assert.deepEqual(result.channels.openai.modelOverrides, saved.channels.openai.modelOverrides)
      assert.deepEqual(result.channels.openai.agents, ["codex", "claude"])
      assert.equal(result.channels.openai.system_prompt, PROMPT_PRESETS.find((preset) => preset.id === "gemini-cli").prompt)
      assert.equal(Object.hasOwn(result.channels.openai, "override"), false)
      assert.equal(Object.hasOwn(result.channels.openai, "enabled"), false)
      assert.equal(Object.hasOwn(result.channels.openai, "preset"), false)
    })
  })

  await check("模型预设只作用于当前模型，其他范围不随预设选择改变", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (presetPage) => {
      const saved = await presetPage.evaluate(() => magpie.options.get())
      await chooseScope(presetPage, "openai", "gpt-5.2")
      await presetPage.locator("#promptPreset").selectOption("grok-build")
      await presetPage.locator("#dialogConfirm").click()
      assert.equal(await presetPage.locator("#promptPreset").inputValue(), "grok-build")
      await presetPage.locator("#save").click()
      await presetPage.waitForFunction(() => document.getElementById("saveStatus").textContent === "所有更改已保存")
      const expected = structuredClone(saved)
      expected.channels.openai.modelOverrides["gpt-5.2"].system_prompt = PROMPT_PRESETS.find((preset) => preset.id === "grok-build").prompt
      assert.deepEqual(await presetPage.evaluate(() => magpie.options.get()), expected)
      await chooseScope(presetPage, "")
      assert.equal(await presetPage.locator("#prompt").inputValue(), saved.system_prompt)
      assert.equal(await presetPage.locator("#promptPreset").inputValue(), "")
    })
  })

  await check("选预设不绕过停用状态，全局暂停时不自动启用注入", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (presetPage) => {
      await presetPage.locator("#scopeMode").selectOption("off")
      assert.equal(await presetPage.locator("#promptPreset").isEnabled(), false)
      await chooseScope(presetPage, "openai", "gpt-5.2-codex")
      assert.equal(await presetPage.locator("#promptPreset").isEnabled(), true)
      await presetPage.locator("#promptPreset").selectOption("cline")
      await presetPage.locator("#dialogConfirm").click()
      assert.equal(await presetPage.locator("#globalPauseStatus").isVisible(), true)
      assert.match(await presetPage.locator("#effectivePrompt").textContent(), /不注入/)
      await presetPage.locator("#scopeMode").selectOption("off")
      assert.equal(await presetPage.locator("#promptPreset").isEnabled(), false)
    })
  })

  await check("预设下拉框在 320px 深色可用且不溢出，焦点和实时预览正确", async () => {
    await isolatedPage({ viewport: { width: 320, height: 844 }, colorScheme: "dark" }, async (presetPage) => {
      await presetPage.locator("#prompt").fill("")
      await presetPage.locator("#promptPreset").selectOption("opencode")
      assert.equal(await presetPage.evaluate(() => document.activeElement.id), "prompt")
      assert.equal(await presetPage.locator("#effectivePrompt").textContent(), PROMPT_PRESETS.find((preset) => preset.id === "opencode").prompt)
      assert.equal(await presetPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      assert.equal(await presetPage.locator("#promptPreset").evaluate((select) => select.getBoundingClientRect().height >= 44), true)
      const fit = await presetPage.locator("#promptPreset").evaluate((select) => {
        const style = getComputedStyle(select)
        const measure = document.createElement("canvas").getContext("2d")
        measure.font = style.fontSize + " " + style.fontFamily
        const available = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        return [...select.options].filter((option) => option.value && !option.disabled).map((option) => ({ name: option.textContent, fits: measure.measureText(option.textContent).width <= available }))
      })
      assert.ok(fit.every((option) => option.fits), "窄屏完整显示每个可用预设的类型与变量提示：" + JSON.stringify(fit))
      assert.equal(await presetPage.locator("#presetSource summary").evaluate((summary) => summary.getBoundingClientRect().height >= 44), true)
      await presetPage.screenshot({ path: new URL("presets-mobile-dark.png", artifactRoot).pathname, fullPage: true, animations: "disabled" })
    })
  })

  await check("Claude Code 身份标识与完整 CLI 原文均可选填入、确认替换、编辑及保存回读，仅修改当前模型范围", async () => {
    await isolatedPage({ viewport: { width: 320, height: 844 }, colorScheme: "dark" }, async (presetPage) => {
      const identityPreset = PROMPT_PRESETS.find((entry) => entry.id === "claude-code-identity")
      const preset = PROMPT_PRESETS.find((entry) => entry.id === "claude-code")
      const saved = await presetPage.evaluate(() => magpie.options.get())
      await chooseScope(presetPage, "openai", "gpt-5.2")
      const original = await presetPage.locator("#prompt").inputValue()
      assert.equal(await presetPage.locator('#promptPreset option[value="claude-code-identity"]').evaluate((option) => option.parentElement.label), "精简身份标识 · 可直接注入")
      assert.equal(await presetPage.locator('#promptPreset option[value="claude-code"]').isEnabled(), true)
      assert.equal(await presetPage.locator('#promptPreset option[value="claude-code"]').evaluate((option) => option.parentElement.label), "完整系统提示词 · 固定版本原文")
      await presetPage.locator("#promptPreset").selectOption("claude-code-identity")
      await presetPage.locator("#dialogConfirm").click()
      assert.equal(await presetPage.locator("#prompt").inputValue(), "You are Claude Code, Anthropic's official CLI for Claude.")
      assert.equal(await presetPage.locator("#presetKind").textContent(), "社区收录 · 身份标识")
      await presetPage.locator("#promptPreset").selectOption("claude-code")
      await presetPage.locator("#dialogCancel").click()
      assert.equal(await presetPage.locator("#prompt").inputValue(), identityPreset.prompt)
      await presetPage.locator("#promptPreset").selectOption("claude-code")
      await presetPage.locator("#confirmDialog").waitFor()
      await presetPage.keyboard.press("Escape")
      assert.equal(await presetPage.locator("#prompt").inputValue(), identityPreset.prompt)
      await presetPage.locator("#promptPreset").selectOption("claude-code")
      await presetPage.locator("#dialogConfirm").click()
      assert.equal(await presetPage.locator("#prompt").inputValue(), preset.prompt)
      assert.equal(await presetPage.locator("#scopeMode").inputValue(), "custom")
      assert.equal(await presetPage.locator("#presetKind").textContent(), "社区原文 · CLI 快照")
      assert.deepEqual(await presetPage.evaluate(() => magpie.options.get()), saved)
      await presetPage.locator("#save").click()
      await presetPage.waitForFunction(() => document.getElementById("saveStatus").textContent === "所有更改已保存")
      const expected = structuredClone(saved)
      expected.channels.openai.modelOverrides["gpt-5.2"].system_prompt = preset.prompt
      assert.deepEqual(await presetPage.evaluate(() => magpie.options.get()), expected)
      await presetPage.reload()
      await presetPage.locator('#main[aria-busy="false"]').waitFor()
      await chooseScope(presetPage, "openai", "gpt-5.2")
      assert.equal(await presetPage.locator("#prompt").inputValue(), preset.prompt)
      assert.equal(await presetPage.locator("#promptPreset").inputValue(), "claude-code")
      await presetPage.locator("#presetSource summary").click()
      assert.match(await presetPage.locator("#presetNote").textContent(), /不是 Anthropic 官方发布/)
      assert.equal(await presetPage.locator("#presetLink").getAttribute("href"), preset.reference)
      assert.equal(await presetPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await presetPage.screenshot({ path: new URL("claude-code-mobile-dark.png", artifactRoot).pathname, fullPage: true, animations: "disabled" })
      const edited = preset.prompt + "\n用户补充：保持中文回复。"
      await presetPage.locator("#prompt").fill(edited)
      assert.equal(await presetPage.locator("#presetSource").isVisible(), false)
      assert.equal(await presetPage.locator("#promptPreset").inputValue(), "")
      await presetPage.locator("#save").click()
      await presetPage.waitForFunction(() => document.getElementById("saveStatus").textContent === "所有更改已保存")
      expected.channels.openai.modelOverrides["gpt-5.2"].system_prompt = edited
      assert.deepEqual(await presetPage.evaluate(() => magpie.options.get()), expected)
      await presetPage.reload()
      await presetPage.locator('#main[aria-busy="false"]').waitFor()
      await chooseScope(presetPage, "openai", "gpt-5.2")
      assert.equal(await presetPage.locator("#prompt").inputValue(), edited)
      await chooseScope(presetPage)
      assert.equal(await presetPage.locator("#prompt").inputValue(), saved.system_prompt)
    })
  })

  await check("三项参考链接明确区分社区来源，320px 可读且不溢出", async () => {
    await isolatedPage({ viewport: { width: 320, height: 844 }, colorScheme: "dark" }, async (referencePage) => {
      await referencePage.locator("#promptReferences summary").click()
      assert.match(await referencePage.locator(".reference-note").textContent(), /第三方收录，不代表官方发布/)
      assert.equal(await referencePage.locator("#referenceCheckedAt").textContent(), "核验 2026-12-01")
      assert.equal(await referencePage.locator("#referenceList a").count(), 3)
      for (const [index, reference] of PROMPT_REFERENCES.entries()) {
        const link = referencePage.locator("#referenceList a").nth(index)
        assert.equal(await link.getAttribute("href"), reference.url)
        assert.equal(await link.getAttribute("target"), "_blank")
        assert.equal(await link.getAttribute("rel"), "noopener noreferrer")
        assert.equal(await link.evaluate((element) => element.getBoundingClientRect().height >= 44), true)
        assert.equal(await referencePage.locator("#referenceList time").nth(index).getAttribute("datetime"), reference.lastCommitAt)
      }
      assert.equal(await referencePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      assert.equal(await referencePage.locator("#save").isDisabled(), true)
      await referencePage.screenshot({ path: new URL("official-references-320-dark.png", artifactRoot).pathname, fullPage: true, animations: "disabled" })
    })
  })

  await check("allow-scripts 沙箱中参考链接可复制，剪贴板受限时可手动选择且不丢草稿", async () => {
    const sandboxContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })
    try {
      const sandboxPage = await sandboxContext.newPage()
      const sandboxErrors = []
      sandboxPage.on("pageerror", (error) => sandboxErrors.push(error.message))
      await sandboxPage.route(address + "/sandbox-test", (route) => route.fulfill({ contentType: "text/html", body: '<!doctype html><html lang="zh-CN"><meta name="viewport" content="width=device-width,initial-scale=1"><title>沙箱验证</title><style>html,body{margin:0;height:100%}iframe{display:block;width:100%;height:100%;border:0}</style><iframe title="插件配置" sandbox="allow-scripts" src="/index.html"></iframe></html>' }))
      await sandboxPage.goto(address + "/sandbox-test")
      const frame = sandboxPage.frameLocator("iframe")
      await frame.locator('#main[aria-busy="false"]').waitFor()
      await frame.locator("#prompt").fill("沙箱中的未保存草稿")
      await frame.locator("#promptReferences summary").click()
      const link = frame.locator("#referenceList a").first()
      await link.click()
      await frame.locator("#referenceDialog").waitFor()
      assert.equal(await frame.locator("#referenceUrl").inputValue(), PROMPT_REFERENCES[0].url)
      assert.equal(await frame.locator("#referenceUrl").evaluate((input) => input.selectionEnd - input.selectionStart), PROMPT_REFERENCES[0].url.length)
      await frame.locator("#copyReference").click()
      await frame.getByText("无法直接写入剪贴板，请长按链接或按 ⌘C / Ctrl+C 复制。", { exact: true }).waitFor()
      assert.equal(await frame.locator("#referenceUrl").evaluate((input) => input.selectionEnd - input.selectionStart), PROMPT_REFERENCES[0].url.length)
      await sandboxPage.screenshot({ path: new URL("official-reference-sandbox-mobile.png", artifactRoot).pathname, animations: "disabled" })
      await sandboxPage.keyboard.press("Escape")
      assert.equal(await frame.locator("#referenceDialog").isVisible(), false)
      assert.equal(await link.evaluate((element) => document.activeElement === element), true)
      assert.equal(await frame.locator("#prompt").inputValue(), "沙箱中的未保存草稿")
      assert.equal(await frame.locator("#save").isEnabled(), true)
      assert.equal(sandboxPage.url(), address + "/sandbox-test")
      assert.equal(sandboxContext.pages().length, 1)
      await frame.locator("#prompt").fill("")
      await frame.locator("#promptPreset").selectOption("grok-build")
      await frame.locator('#presetSource:not([hidden])').waitFor()
      await frame.locator("#presetSource summary").click()
      await frame.locator("#presetLink").click()
      assert.equal(await frame.locator("#referenceUrl").inputValue(), availablePresets.find((preset) => preset.id === "grok-build").reference)
      await frame.locator("#closeReference").click()
      assert.equal(await frame.locator("#presetLink").evaluate((element) => document.activeElement === element), true)
      assert.deepEqual(sandboxErrors, [])
    } finally { await sandboxContext.close() }
  })

  await check("未应用 JSON 切换渠道可取消，确认后只丢弃未应用文本", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (guardPage) => {
      const original = await guardPage.locator("#prompt").inputValue()
      await guardPage.locator("#jsonToggle").click()
      await guardPage.locator("#jsonEditor").fill('{"system_prompt":"尚未应用的 JSON"}')
      await guardPage.locator("#channelSelect").selectOption("anthropic")
      await guardPage.locator("#dialogCancel").click()
      assert.equal(await guardPage.locator("#channelSelect").inputValue(), "")
      assert.equal(await guardPage.locator("#jsonView").isVisible(), true)
      assert.equal(await guardPage.locator("#jsonEditor").inputValue(), '{"system_prompt":"尚未应用的 JSON"}')
      await guardPage.locator("#channelSelect").selectOption("anthropic")
      await guardPage.locator("#dialogConfirm").click()
      assert.equal(await guardPage.locator("#channelSelect").inputValue(), "anthropic")
      assert.equal(await guardPage.locator("#visualView").isVisible(), true)
      assert.equal(await guardPage.locator("#prompt").inputValue(), "请用简体中文回答，保留必要的技术术语。")
      await chooseScope(guardPage)
      assert.equal(await guardPage.locator("#prompt").inputValue(), original)
      assert.equal(await guardPage.locator("#save").isDisabled(), true)
    })
  })

  await check("未应用 JSON 时取消添加模型不改草稿，确认新增后可直接编辑", async () => {
    await isolatedPage({ viewport: { width: 320, height: 844 } }, async (guardPage) => {
      const saved = await guardPage.evaluate(() => magpie.options.get())
      await chooseScope(guardPage, "openai")
      await guardPage.locator("#jsonToggle").click()
      const original = await guardPage.locator("#jsonEditor").inputValue()
      await guardPage.locator("#jsonEditor").fill(original + " ")
      await guardPage.locator("#addModel").click()
      await guardPage.locator("#modelId").fill("vendor/new-model")
      await guardPage.locator("#confirmModel").click()
      await guardPage.locator("#dialogCancel").click()
      assert.equal(await guardPage.locator("#jsonEditor").inputValue(), original + " ")
      assert.equal(await guardPage.locator('#modelSelect option[value="vendor/new-model"]').count(), 0)
      await guardPage.locator("#confirmModel").click()
      await guardPage.locator("#dialogConfirm").click()
      await guardPage.locator("#visualView:not([hidden])").waitFor()
      assert.equal(await guardPage.locator("#modelSelect").inputValue(), "vendor/new-model")
      assert.equal(await guardPage.evaluate(() => document.activeElement.id), "modelSelect")
      await guardPage.locator("#jsonToggle").click()
      const expected = structuredClone(saved)
      expected.channels.openai.modelOverrides["vendor/new-model"] = {}
      assert.deepEqual(JSON.parse(await guardPage.locator("#jsonEditor").inputValue()), expected)
      assert.deepEqual(await guardPage.evaluate(() => magpie.options.get()), saved)
    })
  })

  await check("预览页切换渠道模型保持当前页签且不改配置", async () => {
    await isolatedPage({ viewport: { width: 1440, height: 1000 } }, async (previewPage) => {
      const saved = await previewPage.evaluate(() => magpie.options.get())
      await previewPage.locator("#previewTab").click()
      await chooseScope(previewPage, "openai", "gpt-5.2-codex")
      assert.equal(await previewPage.locator("#previewView").isVisible(), true)
      assert.equal(await previewPage.locator("#previewTab").getAttribute("aria-selected"), "true")
      assert.equal(await previewPage.locator("#effectivePrompt").textContent(), saved.channels.openai.modelOverrides["gpt-5.2-codex"].system_prompt)
      assert.equal(await previewPage.locator("#save").isDisabled(), true)
      await previewPage.locator("#configTab").click()
      await previewPage.locator('.scope-button[data-channel="anthropic"]').click()
      assert.equal(await previewPage.locator("#channelSelect").inputValue(), "anthropic")
      assert.equal(await previewPage.locator("#modelSelect").inputValue(), "")
      assert.equal(await previewPage.evaluate(() => document.activeElement.dataset.channel), "anthropic")
      assert.deepEqual(await previewPage.evaluate(() => magpie.options.get()), saved)
      await previewPage.screenshot({ path: new URL("rollover-layout-final-desktop.png", artifactRoot).pathname, animations: "disabled" })
    })
  })

  await check("渠道自动级联真实目录与已有规则，只选择模型不生成配置", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (cascadePage) => {
      const saved = await cascadePage.evaluate(() => magpie.options.get())
      await chooseScope(cascadePage, "openai", "vendor/discovered-model")
      assert.equal(await cascadePage.locator("#scopeMode").inputValue(), "inherit")
      assert.equal(await cascadePage.locator("#prompt").isDisabled(), true)
      assert.equal(await cascadePage.locator("#removeScope").isVisible(), false)
      assert.equal(await cascadePage.locator("#save").isDisabled(), true)
      assert.equal(await cascadePage.locator('#modelSelect option[value="gpt-5.2"]').count(), 1)
      assert.equal(await cascadePage.locator('#modelSelect option[value="deepseek-chat"]').count(), 0)
      await cascadePage.locator("#jsonToggle").click()
      assert.deepEqual(JSON.parse(await cascadePage.locator("#jsonEditor").inputValue()), saved)
      await cascadePage.locator("#configTab").click()
      await cascadePage.locator("#scopeMode").selectOption("custom")
      await cascadePage.locator("#prompt").fill("发现模型的独立规则")
      await cascadePage.locator("#save").click()
      await cascadePage.waitForFunction(() => document.getElementById("saveStatus").textContent === "所有更改已保存")
      const actual = await cascadePage.evaluate(() => magpie.options.get())
      assert.equal(actual.channels.openai.modelOverrides["vendor/discovered-model"].system_prompt, "发现模型的独立规则")
      assert.equal(actual.system_prompt, saved.system_prompt)
      assert.deepEqual(actual.channels.anthropic, saved.channels.anthropic)
      await cascadePage.locator("#removeScope").click()
      await cascadePage.locator("#dialogConfirm").click()
      assert.equal(await cascadePage.locator('#modelSelect option[value="vendor/discovered-model"]').count(), 1)
      await cascadePage.screenshot({ path: new URL("cascade-mobile-light.png", artifactRoot).pathname, animations: "disabled" })
    })
  })

  await check("快速切换渠道不会串模型，同名模型规则按渠道隔离", async () => {
    await isolatedPage({ viewport: { width: 1440, height: 1000 } }, async (cascadePage) => {
      await chooseScope(cascadePage, "anthropic", "vendor/shared-model")
      await cascadePage.locator("#scopeMode").selectOption("custom")
      await cascadePage.locator("#prompt").fill("Anthropic 独立规则")
      await chooseScope(cascadePage, "deepseek", "vendor/shared-model")
      assert.notEqual(await cascadePage.locator("#prompt").inputValue(), "Anthropic 独立规则")
      await cascadePage.locator("#scopeMode").selectOption("custom")
      await cascadePage.locator("#prompt").fill("DeepSeek 独立规则")
      await chooseScope(cascadePage, "anthropic", "vendor/shared-model")
      assert.equal(await cascadePage.locator("#prompt").inputValue(), "Anthropic 独立规则")
      assert.equal(await cascadePage.locator('#modelSelect option[value="deepseek-chat"]').count(), 0)
      await chooseScope(cascadePage, "deepseek")
      assert.equal(await cascadePage.locator("#modelSelect").inputValue(), "")
      assert.equal(await cascadePage.locator('#modelSelect option[value="claude-sonnet-4-5"]').count(), 0)
    })
  })

  await check("目录延迟返回时按当前渠道更新，不覆盖选择或触发保存", async () => {
    const slowContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })
    try {
      const slowPage = await slowContext.newPage()
      let release
      const gate = new Promise((resolve) => { release = resolve })
      await slowPage.route("**/model-catalog.js?*", async (route) => { await gate; await route.fulfill({ contentType: "text/javascript", body: "globalThis.systemPromptModelCatalog = " + JSON.stringify(previewModels) }) })
      await slowPage.goto(address, { waitUntil: "domcontentloaded" })
      await slowPage.locator('#main[aria-busy="false"]').waitFor()
      await chooseScope(slowPage, "openai", "gpt-5.2-codex")
      await chooseScope(slowPage, "deepseek")
      assert.equal(await slowPage.locator("#modelSelect").getAttribute("aria-busy"), "true")
      release()
      await slowPage.locator('#modelSelect option[value="deepseek-chat"]').waitFor({ state: "attached" })
      assert.equal(await slowPage.locator("#channelSelect").inputValue(), "deepseek")
      assert.equal(await slowPage.locator("#modelSelect").inputValue(), "")
      assert.equal(await slowPage.locator('#modelSelect option[value="gpt-5.2-codex"]').count(), 0)
      assert.equal(await slowPage.locator("#save").isDisabled(), true)
    } finally { await slowContext.close() }
  })

  await check("目录读取失败保留已有模型，刷新恢复且不丢草稿", async () => {
    const failedContext = await browser.newContext({ viewport: { width: 320, height: 844 }, colorScheme: "dark", reducedMotion: "reduce" })
    try {
      const failedPage = await failedContext.newPage()
      let fail = true
      await failedPage.route("**/model-catalog.js?*", (route) => fail ? route.fulfill({ status: 404, body: "" }) : route.fulfill({ contentType: "text/javascript", body: "globalThis.systemPromptModelCatalog = " + JSON.stringify(previewModels) }))
      await ready(failedPage)
      await chooseScope(failedPage, "openai", "gpt-5.2-codex")
      await failedPage.locator("#prompt").fill("目录失败仍保留的草稿")
      await failedPage.waitForFunction(() => document.getElementById("modelSelect").getAttribute("aria-busy") === "false")
      assert.match(await failedPage.locator("#modelCatalogStatus").textContent(), /暂不可用/)
      assert.equal(await failedPage.locator("#addModel").isEnabled(), true)
      fail = false
      await failedPage.locator("#refreshModels").click()
      await failedPage.locator('#modelSelect option[value="vendor/discovered-model"]').waitFor({ state: "attached" })
      assert.equal(await failedPage.locator("#modelSelect").inputValue(), "gpt-5.2-codex")
      assert.equal(await failedPage.locator("#prompt").inputValue(), "目录失败仍保留的草稿")
      assert.equal(await failedPage.locator("#modelCatalogStatus").isVisible(), false)
      assert.equal(await failedPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await failedPage.screenshot({ path: new URL("cascade-mobile-dark.png", artifactRoot).pathname, animations: "disabled" })
    } finally { await failedContext.close() }
  })

  await check("目录刷新删除模型时保留当前选择和手工规则，空渠道可手动补充", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (cascadePage) => {
      await chooseScope(cascadePage, "openai", "vendor/discovered-model")
      await cascadePage.route("**/model-catalog.js?*", (route) => route.fulfill({ contentType: "text/javascript", body: 'globalThis.systemPromptModelCatalog = {version:1,providers:[]}' }))
      await cascadePage.locator("#refreshModels").click()
      await cascadePage.waitForFunction(() => document.getElementById("modelSelect").getAttribute("aria-busy") === "false")
      assert.equal(await cascadePage.locator("#modelSelect").inputValue(), "vendor/discovered-model")
      assert.equal(await cascadePage.locator('#modelSelect option[value="gpt-5.2-codex"]').count(), 1)
      assert.equal(await cascadePage.locator("#save").isDisabled(), true)
      await chooseScope(cascadePage, "deepseek")
      assert.match(await cascadePage.locator("#modelCatalogStatus").textContent(), /暂无本机模型目录/)
      await cascadePage.locator("#addModel").click()
      await cascadePage.locator("#modelId").fill("vendor/manual-model")
      await cascadePage.locator("#confirmModel").click()
      assert.equal(await cascadePage.locator("#modelSelect").inputValue(), "vendor/manual-model")
    })
  })

  await check("全屏编辑复用当前范围草稿，保留选区、焦点、字符计数与未保存内容", async () => {
    await isolatedPage({ viewport: { width: 1320, height: 900 } }, async (editorPage) => {
      const saved = await editorPage.evaluate(() => magpie.options.get())
      await chooseScope(editorPage, "openai", "gpt-5.2-codex")
      const original = await editorPage.locator("#prompt").inputValue()
      await editorPage.locator("#prompt").evaluate((input) => input.setSelectionRange(2, 7))
      await editorPage.locator("#openPromptEditor").click()
      assert.equal(await editorPage.locator("#promptDialog").evaluate((dialog) => dialog.matches(":modal")), true)
      assert.equal(await editorPage.locator("#promptFullscreen").inputValue(), original)
      assert.equal(await editorPage.evaluate(() => document.activeElement.id), "promptFullscreen")
      assert.deepEqual(await editorPage.locator("#promptFullscreen").evaluate((input) => [input.selectionStart, input.selectionEnd]), [2, 7])
      assert.equal(await editorPage.locator("#promptDialogScope").textContent(), "OpenAI / gpt-5.2-codex")
      const edited = original + "\n新增中文与 emoji：🌿"
      await editorPage.locator("#promptFullscreen").fill(edited)
      const counter = Array.from(edited).length.toLocaleString("zh-CN") + " 字符"
      assert.equal(await editorPage.locator("#promptDialogCounter").textContent(), counter)
      assert.equal(await editorPage.locator("#promptCounter").textContent(), counter)
      assert.equal(await editorPage.locator("#prompt").inputValue(), edited)
      assert.deepEqual(await editorPage.evaluate(() => magpie.options.get()), saved)
      await editorPage.keyboard.press("Escape")
      assert.equal(await editorPage.locator("#promptDialog").isVisible(), false)
      assert.equal(await editorPage.evaluate(() => document.activeElement.id), "openPromptEditor")
      assert.equal(await editorPage.locator("#prompt").inputValue(), edited)
      await chooseScope(editorPage, "anthropic")
      assert.equal(await editorPage.locator("#prompt").inputValue(), saved.channels.anthropic.system_prompt)
      await chooseScope(editorPage, "openai", "gpt-5.2-codex")
      assert.equal(await editorPage.locator("#prompt").inputValue(), edited)
      await editorPage.locator("#openPromptEditor").click()
      await editorPage.locator("#savePromptDialog").click()
      await editorPage.waitForFunction(() => document.getElementById("promptDialogStatus").textContent === "所有更改已保存")
      const expected = structuredClone(saved)
      expected.channels.openai.modelOverrides["gpt-5.2-codex"].system_prompt = edited
      assert.deepEqual(await editorPage.evaluate(() => magpie.options.get()), expected)
      await editorPage.screenshot({ path: new URL("ux-editor-desktop-light.png", artifactRoot).pathname, animations: "disabled" })
      await editorPage.locator("#closePromptDialog").click()
      await editorPage.reload()
      await editorPage.locator('#main[aria-busy="false"]').waitFor()
      await chooseScope(editorPage, "openai", "gpt-5.2-codex")
      assert.equal(await editorPage.locator("#prompt").inputValue(), edited)
    })
  })

  await check("手机全屏编辑适配窄屏与缩短视口，长文本可滚动且操作不被遮挡", async () => {
    await isolatedPage({ viewport: { width: 320, height: 844 }, colorScheme: "dark", hasTouch: true, isMobile: true }, async (editorPage) => {
      await editorPage.locator("#prompt").fill(availablePresets.find((entry) => entry.id === "claude-code").prompt)
      await editorPage.locator("#openPromptEditor").click()
      await editorPage.locator("#promptFullscreen").evaluate((input) => { input.scrollTop = 10000 })
      await editorPage.screenshot({ path: new URL("ux-editor-mobile-dark.png", artifactRoot).pathname, animations: "disabled" })
      await editorPage.setViewportSize({ width: 320, height: 400 })
      await editorPage.waitForFunction(() => document.getElementById("promptDialog").getBoundingClientRect().height <= innerHeight)
      const fit = await editorPage.evaluate(() => {
        const dialog = document.getElementById("promptDialog").getBoundingClientRect()
        const field = document.getElementById("promptFullscreen").getBoundingClientRect()
        const button = document.getElementById("savePromptDialog").getBoundingClientRect()
        return { width: dialog.width, top: dialog.top, bottom: dialog.bottom, field: field.height, button: button.bottom, overflow: document.documentElement.scrollWidth > innerWidth }
      })
      assert.equal(fit.width, 320)
      assert.ok(fit.top >= 0 && fit.bottom <= 400)
      assert.ok(fit.field >= 150)
      assert.ok(fit.button <= 400)
      assert.equal(fit.overflow, false)
      assert.equal(await editorPage.locator("#promptFullscreen").evaluate((input) => input.scrollHeight > input.clientHeight), true)
      await editorPage.screenshot({ path: new URL("ux-editor-keyboard-height.png", artifactRoot).pathname, animations: "disabled" })
      await editorPage.locator("#closePromptDialog").click()
      assert.equal(await editorPage.locator("#prompt").inputValue(), availablePresets.find((entry) => entry.id === "claude-code").prompt)
    })
  })

  await check("手机编辑跟随可见视口缩小与偏移，不依赖页面整体缩短", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async (editorPage) => {
      await editorPage.locator("#openPromptEditor").click()
      await editorPage.evaluate(() => {
        Object.defineProperty(visualViewport, "height", { configurable: true, get: () => 420 })
        Object.defineProperty(visualViewport, "offsetTop", { configurable: true, get: () => 12 })
        visualViewport.dispatchEvent(new Event("resize"))
      })
      await editorPage.waitForFunction(() => {
        const rect = document.getElementById("promptDialog").getBoundingClientRect()
        return rect.top === 12 && rect.height === 420
      })
      const fit = await editorPage.evaluate(() => ({ dialog: document.getElementById("promptDialog").getBoundingClientRect().toJSON(), save: document.getElementById("savePromptDialog").getBoundingClientRect().toJSON(), pageHeight: innerHeight }))
      assert.equal(fit.pageHeight, 844)
      assert.equal(fit.dialog.top, 12)
      assert.equal(fit.dialog.height, 420)
      assert.ok(fit.save.bottom <= 432)
      await editorPage.screenshot({ path: new URL("ux-editor-visual-viewport.png", artifactRoot).pathname, animations: "disabled" })
      await editorPage.evaluate(() => {
        delete visualViewport.height
        delete visualViewport.offsetTop
        visualViewport.dispatchEvent(new Event("resize"))
      })
      await editorPage.waitForFunction(() => document.getElementById("promptDialog").getBoundingClientRect().height === innerHeight)
      await editorPage.locator("#closePromptDialog").click()
      await editorPage.waitForFunction(() => !document.getElementById("promptDialog").style.getPropertyValue("--editor-height"))
    })
  })

  await check("全屏编辑保存失败可见、可重试，失败和返回均不丢草稿", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (editorPage) => {
      await editorPage.evaluate(() => { window.originalSet = magpie.options.set; magpie.options.set = async () => { throw new Error("网络暂不可用，请重试。") } })
      await editorPage.locator("#openPromptEditor").click()
      await editorPage.locator("#promptFullscreen").fill("全屏编辑中的未保存草稿")
      await editorPage.locator("#savePromptDialog").click()
      await editorPage.waitForFunction(() => document.getElementById("promptDialogStatus").textContent === "网络暂不可用，请重试。")
      assert.equal(await editorPage.locator("#promptDialogStatus").isVisible(), true)
      assert.equal(await editorPage.locator("#promptFullscreen").inputValue(), "全屏编辑中的未保存草稿")
      assert.equal(await editorPage.locator("#savePromptDialog").isEnabled(), true)
      await editorPage.screenshot({ path: new URL("ux-editor-save-error.png", artifactRoot).pathname, animations: "disabled" })
      await editorPage.evaluate(() => { magpie.options.set = window.originalSet })
      await editorPage.locator("#savePromptDialog").click()
      await editorPage.waitForFunction(() => document.getElementById("promptDialogStatus").textContent === "所有更改已保存")
      await editorPage.locator("#closePromptDialog").click()
      assert.equal(await editorPage.locator("#prompt").inputValue(), "全屏编辑中的未保存草稿")
    })
  })

  await check("全屏保存支持快捷键，保存途中继续编辑不会被回执覆盖", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (editorPage) => {
      await editorPage.evaluate(() => {
        const originalSet = magpie.options.set
        magpie.options.set = (value) => new Promise((resolve) => { window.finishSave = async () => { resolve(await originalSet(value)); magpie.options.set = originalSet } })
      })
      await editorPage.locator("#openPromptEditor").click()
      await editorPage.locator("#promptFullscreen").fill("本次提交的文本")
      await editorPage.keyboard.press("Control+s")
      await editorPage.waitForFunction(() => typeof window.finishSave === "function")
      assert.equal(await editorPage.locator("#savePromptDialog").isDisabled(), true)
      await editorPage.locator("#promptFullscreen").fill("提交后继续输入的新草稿")
      await editorPage.evaluate(() => window.finishSave())
      await editorPage.waitForFunction(() => document.getElementById("promptDialogStatus").textContent === "有未保存的更改")
      assert.equal(await editorPage.locator("#promptFullscreen").inputValue(), "提交后继续输入的新草稿")
      assert.equal(await editorPage.locator("#prompt").inputValue(), "提交后继续输入的新草稿")
      assert.equal(await editorPage.evaluate(async () => (await magpie.options.get()).system_prompt), "本次提交的文本")
      assert.equal(await editorPage.locator("#savePromptDialog").isEnabled(), true)
      await editorPage.locator("#savePromptDialog").click()
      await editorPage.waitForFunction(() => document.getElementById("promptDialogStatus").textContent === "所有更改已保存")
      assert.equal(await editorPage.evaluate(async () => (await magpie.options.get()).system_prompt), "提交后继续输入的新草稿")
    })
  })

  await check("恢复继承前确认影响，取消和 Esc 保留独立规则及其他范围", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (guardPage) => {
      const saved = await guardPage.evaluate(() => magpie.options.get())
      await chooseScope(guardPage, "openai", "gpt-5.2-codex")
      const original = await guardPage.locator("#prompt").inputValue()
      await guardPage.locator("#scopeMode").selectOption("inherit")
      assert.match(await guardPage.locator("#dialogMessage").textContent(), /独立提示词、注入选项和筛选规则将移除/)
      await guardPage.locator("#dialogCancel").click()
      assert.equal(await guardPage.locator("#scopeMode").inputValue(), "custom")
      assert.equal(await guardPage.locator("#prompt").inputValue(), original)
      assert.equal(await guardPage.locator("#save").isDisabled(), true)
      await guardPage.locator("#scopeMode").selectOption("inherit")
      await guardPage.locator("#confirmDialog").waitFor()
      await guardPage.keyboard.press("Escape")
      assert.equal(await guardPage.locator("#prompt").inputValue(), original)
      await guardPage.locator("#scopeMode").selectOption("inherit")
      await guardPage.screenshot({ path: new URL("ux-inherit-confirm-mobile.png", artifactRoot).pathname, animations: "disabled" })
      await guardPage.locator("#dialogConfirm").click()
      assert.equal(await guardPage.locator("#scopeMode").inputValue(), "inherit")
      assert.equal(await guardPage.locator("#openPromptEditor").isDisabled(), true)
      assert.equal(await guardPage.locator("#prompt").inputValue(), saved.system_prompt)
      await guardPage.locator("#jsonToggle").click()
      const expected = structuredClone(saved)
      expected.channels.openai.modelOverrides["gpt-5.2-codex"] = {}
      assert.deepEqual(JSON.parse(await guardPage.locator("#jsonEditor").inputValue()), expected)
      assert.deepEqual(await guardPage.evaluate(() => magpie.options.get()), saved)
    })
  })

  await check("复制失败使用只读弹窗，不替换正在编辑的 JSON 或改变草稿", async () => {
    await isolatedPage({ viewport: { width: 320, height: 844 }, colorScheme: "dark" }, async (copyPage) => {
      const saved = await copyPage.evaluate(() => magpie.options.get())
      await copyPage.locator("#jsonToggle").click()
      await copyPage.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => new Promise((resolve, reject) => { window.rejectCopy = reject }) } }))
      await copyPage.locator("#copyScope").click()
      const pending = '{"system_prompt":"尚未应用的 JSON 编辑"}'
      await copyPage.locator("#jsonEditor").fill(pending)
      await copyPage.evaluate(() => window.rejectCopy(new Error("剪贴板不可用")))
      await copyPage.locator("#copyDialog").waitFor()
      assert.equal(await copyPage.locator("#copyText").evaluate((input) => input.readOnly), true)
      assert.equal(JSON.parse(await copyPage.locator("#copyText").inputValue()).system_prompt, saved.system_prompt)
      assert.equal(await copyPage.locator("#copyText").evaluate((input) => input.selectionEnd - input.selectionStart === input.value.length), true)
      assert.equal(await copyPage.locator("#jsonEditor").inputValue(), pending)
      assert.deepEqual(await copyPage.evaluate(() => magpie.options.get()), saved)
      await copyPage.keyboard.press("Control+s")
      assert.equal(await copyPage.locator("#jsonEditor").inputValue(), pending)
      assert.deepEqual(await copyPage.evaluate(() => magpie.options.get()), saved)
      assert.equal(await copyPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await copyPage.screenshot({ path: new URL("ux-copy-fallback-mobile.png", artifactRoot).pathname, animations: "disabled" })
      await copyPage.locator("#closeCopyDialog").click()
      assert.equal(await copyPage.locator("#jsonEditor").inputValue(), pending)
      assert.equal(await copyPage.evaluate(() => document.activeElement.id), "jsonEditor")
      await copyPage.locator("#configTab").click()
      await copyPage.locator("#dialogCancel").click()
      assert.equal(await copyPage.locator("#jsonEditor").inputValue(), pending)
    })
  })

  await check("复制有效 JSON 不隐式应用，取消离开保留文本，正式草稿不变", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (copyPage) => {
      const saved = await copyPage.evaluate(() => magpie.options.get())
      await copyPage.locator("#jsonToggle").click()
      const pending = JSON.stringify({ ...saved, system_prompt: "复制但尚未应用的 JSON" }, null, 2)
      await copyPage.locator("#jsonEditor").fill(pending)
      await copyPage.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text) => { window.lastCopied = text } } }))
      for (const button of ["copyJson", "copyScope"]) {
        await copyPage.locator("#" + button).click()
        assert.equal(await copyPage.evaluate(() => JSON.parse(window.lastCopied).system_prompt), "复制但尚未应用的 JSON")
        assert.equal(await copyPage.locator("#jsonEditor").inputValue(), pending)
        assert.deepEqual(await copyPage.evaluate(() => magpie.options.get()), saved)
        await copyPage.locator("#configTab").click()
        await copyPage.locator("#dialogCancel").click()
        assert.equal(await copyPage.locator("#jsonEditor").inputValue(), pending)
      }
      await copyPage.locator("#configTab").click()
      await copyPage.locator("#dialogConfirm").click()
      assert.equal(await copyPage.locator("#prompt").inputValue(), saved.system_prompt)
      assert.equal(await copyPage.locator("#save").isDisabled(), true)
    })
  })

  await check("手机主要操作、展开编辑、注入开关与预览控件具有 44px 点击热区", async () => {
    await isolatedPage({ viewport: { width: 320, height: 844 }, hasTouch: true, isMobile: true }, async (touchPage) => {
      for (const selectors of [["#addChannel", "#openPromptEditor", ".switch", "#override", "#append", "#prepend"], ["#previewProtocol", ".check-label", "#showPayload"]]) {
        if (selectors.includes("#previewProtocol")) await touchPage.locator("#previewTab").click()
        for (const selector of selectors) {
          const rect = await touchPage.locator(selector).evaluate((element) => { const rect = element.getBoundingClientRect(); return { width: rect.width, height: rect.height } })
          assert.ok(rect.width >= 44 && rect.height >= 44, selector + "：" + JSON.stringify(rect))
        }
      }
      assert.equal(await touchPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    })
  })

  await check("模型范围是唯一模型入口，高级设置同步已开启 Agent 并在无候选时展示空状态", async () => {
    await isolatedPage({ viewport: { width: 320, height: 844 }, colorScheme: "dark" }, async (scopePage) => {
      assert.equal(await scopePage.locator("#models").count(), 0)
      assert.equal(await scopePage.locator("#copyLegacy").count(), 0)
      await scopePage.waitForFunction(() => document.querySelectorAll("#agentOptions input").length === 2)
      for (const scope of [[""], ["openai"], ["openai", "gpt-5.2-codex"]]) {
        await chooseScope(scopePage, ...scope)
        await scopePage.locator("#advanced").evaluate((details) => { details.open = true })
        assert.equal(await scopePage.locator("#addAgentPanel").isVisible(), false)
        assert.equal(await scopePage.locator("#allAgents").isVisible(), true)
        assert.equal(await scopePage.locator("#allAgents").isChecked(), true)
        assert.deepEqual(await scopePage.locator("#agentOptions input").evaluateAll((inputs) => inputs.map((input) => input.value)), ["codex", "dsh"])
        assert.equal(await scopePage.locator('#agentOptions .agent-choice[data-active="true"] .agent-live-dot').count(), 2)
        assert.equal(await scopePage.locator("#agentEmpty").isVisible(), false)
        assert.equal(await scopePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      }
      await chooseScope(scopePage, "")
      await scopePage.locator("#advanced").evaluate((details) => { details.open = true })
      await scopePage.route("**/model-catalog.js?*", (route) => route.fulfill({ contentType: "text/javascript", body: 'globalThis.systemPromptModelCatalog = {version:1,providers:[],agents:[]}' }))
      await scopePage.locator("#refreshAgents").click()
      await scopePage.waitForFunction(() => document.querySelectorAll("#agentOptions input").length === 0)
      assert.equal(await scopePage.locator("#agentEmpty").isVisible(), true)
      assert.equal(await scopePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await scopePage.screenshot({ path: new URL("model-scope-only-mobile-dark.png", artifactRoot).pathname, fullPage: true, animations: "disabled" })
    })
  })

  await check("Agent 候选合并 Magpie 已开启列表与配置规则，去重且保留精确 ID，不修改已保存数据", async () => {
    await isolatedPage({ viewport: { width: 1440, height: 1000 } }, async (agentPage) => {
      await agentPage.waitForFunction(() => document.querySelectorAll("#agentOptions input").length === 2)
      const saved = await agentPage.evaluate(() => magpie.options.get())
      const special = '<agent "name">&中文'
      const input = {
        ...saved, agents: ["codex", "codex"], future: { agents: ["not-a-rule"] },
        channels: {
          ...saved.channels,
          openai: { ...saved.channels.openai, agents: ["claude", "Codex"], modelOverrides: { ...saved.channels.openai.modelOverrides, "gpt-5.2-codex": { ...saved.channels.openai.modelOverrides["gpt-5.2-codex"], agents: [special] } } },
        },
      }
      await agentPage.locator("#jsonToggle").click()
      await agentPage.locator("#jsonEditor").fill(JSON.stringify(input))
      await agentPage.locator("#applyJson").click()
      await agentPage.locator("#configTab").click()
      await agentPage.locator("#advanced").evaluate((details) => { details.open = true })
      assert.deepEqual((await agentPage.locator("#agentOptions input").evaluateAll((inputs) => inputs.map((input) => input.value))).sort(), ["codex", "dsh", "claude", "Codex", special].sort())
      assert.equal(await agentPage.locator('#agentOptions .agent-choice[data-active="true"]').count(), 2)
      assert.equal(await agentPage.locator('#agentOptions .agent-choice[data-active="false"]').count(), 3)
      assert.equal(await agentPage.locator("#agentOptions agent").count(), 0)
      assert.equal(await agentPage.getByRole("checkbox", { name: special, exact: true }).isChecked(), false)
      assert.equal(await agentPage.locator("#filterCount").textContent(), "1 个 Agent")
      await agentPage.locator("#jsonToggle").click()
      assert.deepEqual(JSON.parse(await agentPage.locator("#jsonEditor").inputValue()), input)
      assert.deepEqual(await agentPage.evaluate(() => magpie.options.get()), saved)
    })
  })

  await check("Agent 支持键盘多选、手动添加、刷新、清空后重新选择，不自动保存且焦点不丢失", async () => {
    await isolatedPage({ viewport: { width: 1440, height: 1000 } }, async (agentPage) => {
      await agentPage.waitForFunction(() => document.querySelectorAll("#agentOptions input").length === 2)
      const saved = await agentPage.evaluate(() => magpie.options.get())
      const input = { ...saved, agents: ["codex"], channels: { ...saved.channels, anthropic: { ...saved.channels.anthropic, agents: ["claude"] } } }
      await agentPage.locator("#jsonToggle").click()
      await agentPage.locator("#jsonEditor").fill(JSON.stringify(input))
      await agentPage.locator("#applyJson").click()
      await agentPage.locator("#configTab").click()
      await agentPage.locator("#advanced").evaluate((details) => { details.open = true })
      const claude = agentPage.locator('#agentOptions input[value="claude"]')
      const codex = agentPage.locator('#agentOptions input[value="codex"]')
      await claude.focus()
      await agentPage.keyboard.press("Space")
      assert.equal(await claude.evaluate((input) => input === document.activeElement), true)
      assert.equal(await claude.isChecked(), true)
      assert.equal(await codex.isChecked(), true)
      assert.equal(await agentPage.locator("#allAgents").isChecked(), false)
      assert.equal(await agentPage.locator("#filterCount").textContent(), "2 个 Agent")
      await agentPage.waitForFunction(() => document.getElementById("filterPreview").textContent === "适用 Agent：codex、claude；预览使用 codex")
      await agentPage.locator("#addAgent").click()
      await agentPage.locator("#agentId").fill("bad id")
      await agentPage.locator("#confirmAgent").click()
      assert.match(await agentPage.locator("#agentError").textContent(), /Agent ID/)
      await agentPage.locator("#agentId").fill("custom-agent")
      await agentPage.locator("#agentId").press("Enter")
      assert.equal(await agentPage.locator("#addAgentPanel").isVisible(), false)
      assert.equal(await agentPage.locator('#agentOptions input[value="custom-agent"]').isChecked(), true)
      assert.equal(await agentPage.locator('#agentOptions input[value="custom-agent"]').evaluate((input) => input === document.activeElement), true)
      assert.equal(await agentPage.locator("#filterCount").textContent(), "3 个 Agent")
      await agentPage.locator("#allAgents").check()
      assert.equal(await claude.isChecked(), false)
      assert.equal(await codex.isChecked(), false)
      assert.equal(await agentPage.locator('#agentOptions input[value="custom-agent"]').isChecked(), false)
      assert.equal(await agentPage.locator("#agentOptions input").count(), 4)
      await codex.check()
      await codex.uncheck()
      assert.equal(await agentPage.locator("#allAgents").isChecked(), true)
      await claude.check()
      await agentPage.locator("#jsonToggle").click()
      assert.deepEqual(JSON.parse(await agentPage.locator("#jsonEditor").inputValue()), { ...input, agents: ["claude"] })
      assert.deepEqual(await agentPage.evaluate(() => magpie.options.get()), saved)
      await agentPage.locator("#save").click()
      await agentPage.waitForFunction(() => document.getElementById("saveStatus").textContent === "所有更改已保存")
      await agentPage.reload()
      await agentPage.locator('#main[aria-busy="false"]').waitFor()
      await agentPage.waitForFunction(() => document.querySelectorAll("#agentOptions input").length === 3)
      await agentPage.locator("#advanced").evaluate((details) => { details.open = true })
      assert.equal(await agentPage.locator('#agentOptions input[value="claude"]').isChecked(), true)
      assert.deepEqual(await agentPage.locator("#agentOptions input").evaluateAll((inputs) => inputs.map((input) => input.value)), ["codex", "dsh", "claude"])
      await agentPage.route("**/model-catalog.js?*", (route) => route.fulfill({ contentType: "text/javascript", body: 'globalThis.systemPromptModelCatalog = {version:1,providers:[],agents:[{id:"codex",name:"Codex"},{id:"cindy",name:"Cindy"}]}' }))
      await agentPage.locator("#refreshAgents").click()
      await agentPage.waitForFunction(() => [...document.querySelectorAll("#agentOptions input")].some((input) => input.value === "cindy"))
      assert.deepEqual(await agentPage.locator("#agentOptions input").evaluateAll((inputs) => inputs.map((input) => input.value)), ["codex", "cindy", "claude"])
      await agentPage.screenshot({ path: new URL("agent-options-desktop-light.png", artifactRoot).pathname, fullPage: true, animations: "disabled" })
    })
  })

  await check("继承与停用范围只读，全部 Agent 可清除上级限制且不改其他范围", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (agentPage) => {
      await agentPage.waitForFunction(() => document.querySelectorAll("#agentOptions input").length === 2)
      const saved = await agentPage.evaluate(() => magpie.options.get())
      const input = { ...saved, agents: ["codex"], future: { preserved: true } }
      await agentPage.locator("#jsonToggle").click()
      await agentPage.locator("#jsonEditor").fill(JSON.stringify(input))
      await agentPage.locator("#applyJson").click()
      await agentPage.locator("#configTab").click()
      await chooseScope(agentPage, "openai")
      await agentPage.locator("#advanced").evaluate((details) => { details.open = true })
      const codex = agentPage.locator('#agentOptions input[value="codex"]')
      assert.equal(await codex.isChecked(), true)
      assert.equal(await codex.isDisabled(), true)
      assert.equal(await agentPage.locator("#addAgent").isDisabled(), true)
      assert.equal(await agentPage.locator("#refreshAgents").isDisabled(), true)
      await agentPage.locator("#scopeMode").selectOption("custom")
      assert.equal(await agentPage.locator("#addAgent").isDisabled(), false)
      await agentPage.locator("#allAgents").check()
      assert.equal(await codex.isChecked(), false)
      await chooseScope(agentPage, "openai", "gpt-5.2")
      assert.equal(await agentPage.locator("#allAgents").isChecked(), true)
      assert.equal(await agentPage.locator("#allAgents").isDisabled(), true)
      await chooseScope(agentPage, "openai")
      await agentPage.locator("#scopeMode").selectOption("off")
      assert.equal(await codex.isDisabled(), true)
      assert.equal(await agentPage.locator("#addAgent").isDisabled(), true)
      await agentPage.locator("#scopeMode").selectOption("custom")
      await agentPage.locator("#jsonToggle").click()
      const draft = JSON.parse(await agentPage.locator("#jsonEditor").inputValue())
      assert.deepEqual(draft.agents, input.agents)
      assert.deepEqual(draft.channels.openai.agents, [])
      assert.deepEqual(draft.channels.openai.modelOverrides, input.channels.openai.modelOverrides)
      assert.deepEqual(draft.channels.anthropic, input.channels.anthropic)
      assert.deepEqual(draft.future, input.future)
      await agentPage.locator("#configTab").click()
      await agentPage.locator("#scopeMode").selectOption("inherit")
      await agentPage.locator("#dialogCancel").click()
      assert.equal(await agentPage.locator("#allAgents").isChecked(), true)
      await agentPage.locator("#scopeMode").selectOption("inherit")
      await agentPage.locator("#dialogConfirm").click()
      assert.equal(await codex.isChecked(), true)
      assert.equal(await codex.isDisabled(), true)
      assert.deepEqual(await agentPage.evaluate(() => magpie.options.get()), saved)
    })
  })

  await check("320px 深色下长 Agent ID 自动换行，原生选项可触摸操作", async () => {
    await isolatedPage({ viewport: { width: 320, height: 844 }, colorScheme: "dark", hasTouch: true, isMobile: true }, async (agentPage) => {
      await agentPage.waitForFunction(() => document.querySelectorAll("#agentOptions input").length === 2)
      const saved = await agentPage.evaluate(() => magpie.options.get())
      const longAgent = "custom/agent-with-an-extra-long-configured-identifier-0123456789"
      const input = { ...saved, agents: ["codex", "claude", longAgent] }
      await agentPage.locator("#jsonToggle").click()
      await agentPage.locator("#jsonEditor").fill(JSON.stringify(input))
      await agentPage.locator("#applyJson").click()
      await agentPage.locator("#configTab").click()
      await agentPage.locator("#advanced summary").tap()
      await agentPage.locator('#agentOptions input[value="claude"]').locator("..").tap()
      assert.equal(await agentPage.locator('#agentOptions input[value="claude"]').isChecked(), false)
      assert.equal(await agentPage.locator('#agentOptions input[value="codex"]').isChecked(), true)
      assert.equal(await agentPage.getByRole("checkbox", { name: longAgent, exact: true }).isChecked(), true)
      for (const rect of await agentPage.locator(".agent-choice, #refreshAgents, #addAgent").evaluateAll((els) => els.map((el) => { const rect = el.getBoundingClientRect(); return { width: rect.width, height: rect.height } }))) assert.ok(rect.width >= 44 && rect.height >= 44, JSON.stringify(rect))
      assert.equal(await agentPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await agentPage.locator("#toast").evaluate((toast) => { toast.hidden = true })
      await agentPage.locator("#advanced").scrollIntoViewIfNeeded()
      await agentPage.screenshot({ path: new URL("agent-options-mobile-dark.png", artifactRoot).pathname, animations: "disabled" })
    })
  })

  await check("已有旧模型筛选不再生效，清理先留在草稿且只在用户保存后写回", async () => {
    await isolatedPage({ viewport: { width: 390, height: 844 } }, async (scopePage) => {
      const original = await scopePage.evaluate(() => magpie.options.get())
      original.models = ["not-this-model"]
      original.channels.openai.models = ["not-this-model"]
      original.channels.openai.modelOverrides["gpt-5.2-codex"].models = ["not-this-model"]
      original.future = { models: ["保留扩展数据"] }
      await scopePage.evaluate((seed) => {
        let saved = structuredClone(seed)
        window.modelScopeWrites = 0
        magpie.options.get = async () => structuredClone(saved)
        magpie.options.set = async (value) => { window.modelScopeWrites++; saved = structuredClone(value); return structuredClone(saved) }
      }, original)
      await scopePage.locator("#reload").click()
      await scopePage.locator("#removedModelsNotice").waitFor()
      assert.match(await scopePage.locator("#removedModelsNotice").textContent(), /保存后清理/)
      assert.equal(await scopePage.evaluate(() => window.modelScopeWrites), 0)
      assert.deepEqual(await scopePage.evaluate(() => magpie.options.get()), original)
      await chooseScope(scopePage, "openai", "gpt-5.2-codex")
      await scopePage.locator("#previewTab").click()
      await scopePage.locator("#showPayload").click()
      assert.equal(JSON.parse(await scopePage.locator("#payload").textContent()).instructions, original.channels.openai.modelOverrides["gpt-5.2-codex"].system_prompt)
      await scopePage.locator("#jsonToggle").click()
      const expected = structuredClone(original)
      delete expected.models
      delete expected.channels.openai.models
      delete expected.channels.openai.modelOverrides["gpt-5.2-codex"].models
      assert.deepEqual(JSON.parse(await scopePage.locator("#jsonEditor").inputValue()), expected)
      await scopePage.locator("#save").click()
      await scopePage.waitForFunction(() => document.getElementById("saveStatus").textContent === "所有更改已保存")
      assert.deepEqual(await scopePage.evaluate(() => magpie.options.get()), expected)
      assert.equal(await scopePage.evaluate(() => window.modelScopeWrites), 1)
      assert.equal(await scopePage.locator("#removedModelsNotice").isVisible(), false)
    })
  })

  await check("JSON 导入清理旧 models，当前范围导出保留停用状态与 Agent", async () => {
    await isolatedPage({ viewport: { width: 1440, height: 900 } }, async (scopePage) => {
      const saved = await scopePage.evaluate(() => magpie.options.get())
      await scopePage.locator("#jsonToggle").click()
      await scopePage.locator("#jsonEditor").fill(JSON.stringify({ ...saved, models: "已停用的旧格式" }))
      await scopePage.locator("#applyJson").click()
      assert.deepEqual(JSON.parse(await scopePage.locator("#jsonEditor").inputValue()), saved)
      assert.deepEqual(await scopePage.evaluate(() => magpie.options.get()), saved)
      await scopePage.locator("#configTab").click()
      await scopePage.locator("#scopeMode").selectOption("off")
      await scopePage.locator("#jsonToggle").click()
      await scopePage.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (value) => { window.copiedScope = value } } }))
      await scopePage.locator("#copyScope").click()
      const exported = await scopePage.evaluate(() => JSON.parse(window.copiedScope))
      assert.equal(exported.enabled, false)
      assert.equal(exported.system_prompt, saved.system_prompt)
      assert.equal(Object.hasOwn(exported, "models"), false)
      assert.deepEqual(await scopePage.evaluate(() => magpie.options.get()), saved)
    })
  })

  await check("渠道摘要包含模型配置，不把独立模型误报为整渠道继承", async () => {
    await isolatedPage({ viewport: { width: 1440, height: 1000 } }, async (statusPage) => {
      const saved = await statusPage.evaluate(() => magpie.options.get())
      assert.equal(await statusPage.locator('#channelSelect option[value="openai"]').textContent(), "OpenAI · 已配 1 个模型")
      assert.equal(await statusPage.locator('#channelSelect option[value="anthropic"]').textContent(), "Anthropic · 独立")
      assert.equal(await statusPage.locator('#channelSelect option[value="deepseek"]').textContent(), "DeepSeek · 继承")
      await chooseScope(statusPage, "openai")
      assert.equal(await statusPage.locator("#scopeMode").inputValue(), "inherit")
      assert.match(await statusPage.locator("#channelSelect").getAttribute("title"), /渠道默认：继承全局；已配 1 个模型/)
      assert.match(await statusPage.locator('.scope-button[data-channel="openai"]:not([data-model])').getAttribute("aria-label"), /已配 1 个模型/)
      await chooseScope(statusPage, "openai", "gpt-5.2-codex")
      assert.equal(await statusPage.locator("#scopeMode").inputValue(), "custom")
      assert.equal(await statusPage.locator("#prompt").inputValue(), saved.channels.openai.modelOverrides["gpt-5.2-codex"].system_prompt)
      assert.deepEqual(await statusPage.evaluate(() => magpie.options.get()), saved)
      assert.equal(await statusPage.locator("#save").isDisabled(), true)
      await statusPage.screenshot({ path: new URL("channel-summary-desktop-light.png", artifactRoot).pathname, fullPage: true, animations: "disabled" })
    })
  })

  await check("模型配置摘要随新增、停用、恢复继承和移除同步，不计空规则", async () => {
    await isolatedPage({ viewport: { width: 320, height: 844 }, colorScheme: "dark" }, async (statusPage) => {
      const saved = await statusPage.evaluate(() => magpie.options.get())
      const channelOption = statusPage.locator('#channelSelect option[value="openai"]')
      await chooseScope(statusPage, "openai", "gpt-5.2")
      assert.equal(await channelOption.textContent(), "OpenAI · 已配 1 个模型")
      await statusPage.locator("#scopeMode").selectOption("custom")
      assert.equal(await channelOption.textContent(), "OpenAI · 已配 2 个模型")
      await statusPage.locator("#scopeMode").selectOption("off")
      assert.equal(await channelOption.textContent(), "OpenAI · 已配 2 个模型")
      await statusPage.locator("#scopeMode").selectOption("inherit")
      await statusPage.locator("#dialogCancel").click()
      assert.equal(await channelOption.textContent(), "OpenAI · 已配 2 个模型")
      await statusPage.locator("#scopeMode").selectOption("inherit")
      await statusPage.locator("#dialogConfirm").click()
      assert.equal(await channelOption.textContent(), "OpenAI · 已配 1 个模型")
      await chooseScope(statusPage, "openai")
      await statusPage.locator("#scopeMode").selectOption("custom")
      assert.equal(await channelOption.textContent(), "OpenAI · 独立 · 已配 1 个模型")
      await statusPage.locator("#scopeMode").selectOption("off")
      assert.equal(await channelOption.textContent(), "OpenAI · 已停用 · 已配 1 个模型")
      await chooseScope(statusPage, "openai", "gpt-5.2-codex")
      await statusPage.locator("#removeScope").click()
      await statusPage.locator("#dialogConfirm").click()
      assert.equal(await channelOption.textContent(), "OpenAI · 已停用")
      assert.equal(await statusPage.locator('#channelSelect option[value="anthropic"]').textContent(), "Anthropic · 独立")
      assert.deepEqual(await statusPage.evaluate(() => magpie.options.get()), saved)
      await statusPage.locator("#scopeMode").selectOption("inherit")
      await statusPage.locator("#dialogConfirm").click()
      assert.equal(await channelOption.textContent(), "OpenAI · 继承")
      assert.equal(await statusPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    })
  })

  await check("渠道模型摘要保存回读和 JSON 导入一致，手机选择不写配置", async () => {
    await isolatedPage({ viewport: { width: 320, height: 844 }, colorScheme: "dark" }, async (statusPage) => {
      const saved = await statusPage.evaluate(() => magpie.options.get())
      const input = structuredClone(saved)
      input.channels.deepseek = { modelOverrides: { "deepseek-chat": { system_prompt: "模型规则" }, empty: {}, unknown: { future: true }, stopped: { enabled: false } } }
      await statusPage.locator("#jsonToggle").click()
      await statusPage.locator("#jsonEditor").fill(JSON.stringify(input))
      await statusPage.locator("#applyJson").click()
      assert.equal(await statusPage.locator('#channelSelect option[value="deepseek"]').textContent(), "DeepSeek · 已配 2 个模型")
      assert.deepEqual(await statusPage.evaluate(() => magpie.options.get()), saved)
      await statusPage.locator("#save").click()
      await statusPage.waitForFunction(() => document.getElementById("saveStatus").textContent === "所有更改已保存")
      await statusPage.reload()
      await statusPage.locator('#main[aria-busy="false"]').waitFor()
      await chooseScope(statusPage, "deepseek", "deepseek-chat")
      assert.equal(await statusPage.locator('#channelSelect option[value="deepseek"]').textContent(), "DeepSeek · 已配 2 个模型")
      assert.equal(await statusPage.locator("#scopeMode").inputValue(), "custom")
      assert.deepEqual(await statusPage.evaluate(() => magpie.options.get()), input)
      assert.equal(await statusPage.locator("#save").isDisabled(), true)
      assert.equal(await statusPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await statusPage.screenshot({ path: new URL("channel-summary-mobile-dark.png", artifactRoot).pathname, fullPage: true, animations: "disabled" })
    })
  })

  await check("连接失败不伪装成功、不允许保存", async () => {
    const failedPage = await context.newPage()
    await failedPage.route("**/_magpie/bridge.js", (route) => route.fulfill({ contentType: "text/javascript", body: 'window.magpie={ready:Promise.resolve(),options:{get:async()=>{throw new Error("模拟连接失败")}}}' }))
    await failedPage.goto(address)
    await failedPage.locator('#main[aria-busy="false"]').waitFor()
    assert.equal(await failedPage.locator("#save").isEnabled(), false)
    assert.equal(await failedPage.locator("#prompt").isEnabled(), false)
    assert.equal(await failedPage.locator("#promptPreset").isEnabled(), false)
    assert.match(await failedPage.locator("#connectionMessage").textContent(), /模拟连接失败/)
    await failedPage.close()
  })

  await check("无未处理的浏览器脚本错误", async () => assert.deepEqual(errors, []))
  await context.close()
} finally {
  await browser.close()
  await new Promise((resolve) => server.close(resolve))
}
if (failures.length) { console.error(failures.join("\n\n")); process.exitCode = 1 }
console.log("浏览器检查：" + checks + " 项通过，" + failures.length + " 项失败。截图位于 .artifacts/")
