import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { PROMPT_PRESETS, PROMPT_REFERENCES, REFERENCE_CHECKED_AT } from "../src/presets.js"

const available = PROMPT_PRESETS.filter((preset) => typeof preset.prompt === "string")
const identityPresets = available.filter((preset) => preset.category === "identity")
const fullPresets = available.filter((preset) => preset.category === "full")
const officialFull = fullPresets.filter((preset) => preset.sourceType !== "community")
const expectedHashes = {
  "claude-code-identity": "2719b7a469d904b3281d8488976f33103944211279bddf04c05bca44d184dae6",
  "codex-identity": "8d330e1e8b78e72d238979fb359ec8fdeda5b7c3670048a68eeb12fbcd570c9f",
  "cursor-identity": "c1652bb1fff21229320ede2d6b282e66197ce2f3e4876e1ad5689a792f0517ad",
  "gemini-cli-identity": "e64e5b0b773dabcb33001ccd2945f8c16a84987da9af4cbd46a7e4ec5f460fc0",
  "antigravity-identity": "f89710c6d4408b5e931d900178fc3539864b96275764d7cdc5ab73ac5816ec5e",
  "github-copilot-identity": "2ba9455397a280833953c2b20ce5cbd4af9124547a6d6ef9f624ca044d5aef1e",
  "opencode-identity": "c23c9f79bd9b26fdbd9e5b2f0f5b73c78b9ba0b882ab314114d4f916f11b13d4",
  "kimi-code-identity": "7ed19e88e901c7bfe4cca98da3e4d69021ac8fc3ac23064d7c2d209fd8acf67d",
  "qwen-code-identity": "b5ff724b252d1118cedc827eb984aa456b42726ec22f9df8b41fe265039b1c9e",
  "pi-identity": "52b86ec55caba7168f91b679de867d700924bf2641d661550566408fd6a59e48",
  "cline-identity": "323cc081f9b4b5d9dadf737dfc62b22fea10d62b131775d555f0ae521f025138",
  "goose-identity": "547047560073aa8fb99d81d62f93b03ca938abb634a655a0a4b82aa9e6b1284c",
  "kiro-identity": "c1d99c57719b84c6f0ed4947d26eebc9da6bd37d5d45a00a0b6a84424a3d520f",
  "trae-identity": "e30a8b1ebd6705a5e528745490e2e92a0d177caf5abd05b8c55422a7d6b8d2d9",
  "qoder-identity": "7ba3afc840f8a07f08d8cb5e7c1a4c7afd13303ecf856ee50a39d88f9a0ea720",
  "grok-build-identity": "49e772873a1236d6bacb4ac3717f1581674857e641c0b6392e9c0810bbb259bb",
  "claude-code": "6d401e1dcff1d864d4da164d1d1a995158833b75e7f754065ea40446acf37f26",
  codex: "ac8ae107a0d72fe3476b430afb161ea4e67da2e446d778aefc44828160559807",
  cursor: "d0b29a77fd270b80562eaa91eb79a902658ba248188d07e27d54c1752cdc0ec5",
  "gemini-cli": "b57987ffdc580948f9cfba07c0596263dfad5305cecc1e88b3c3f6800bd38660",
  antigravity: "be02be0b01c6783665188051e1bf41018116068a7379794eaa597d3cd369b4cc",
  "github-copilot": "0dd3f82bc7063a1a22e1a20b410e79b0f561b7ace0c9da29e28297b6b1dd3c81",
  opencode: "ea6fc452d3c2e499b357aa6dac18b3db050a8c5336c01922bd7036f582f7134c",
  "kimi-code": "7b5d21fe914df1449ccd543c7625612a78c58a63e45421fc4970dd68d38cc641",
  "qwen-code": "ddc7f12e7ad4d86dc13a35180274f6bd781569c750d4860eaa0ae6ea89726afe",
  pi: "ff9b9f3463f0bd571d6b579caa8f92841468fef02c221c588df726b0cd792fbc",
  cline: "547ae68061360a69ef9c39141dcbd67f079edca40ac6a22941badd7aa0cbea1c",
  goose: "e0a59861edd6791f3df404e27de8bc360d5e5053f535a14b2d775f7815fdb3f0",
  kiro: "775282f6fb703d43253f704cae23b1b2d0523a12ab02b4271db1ffbbbec4501d",
  trae: "ba1e10afc6aa978b7668273643687303bfd98448c749aad6da75db5bd8d3b43b",
  qoder: "8b4a2bcbe4c0441f2230e545d4af8080f6b5c849932e9919b97744081af5a87f",
  "grok-build": "f31b8827bf571d606221c734af7aee1c259c633956c9b81cf9c8dd02c2fdd14b",
}

test("两组三十二份预设完整保留，覆盖十六个主流 Agent 的精简身份标识与完整原文", () => {
  assert.equal(PROMPT_PRESETS.length, 32)
  assert.equal(available.length, 32)
  assert.equal(identityPresets.length, 16)
  assert.equal(fullPresets.length, 16)
  assert.equal(officialFull.length, 8)
  assert.equal(new Set(PROMPT_PRESETS.map((preset) => preset.id)).size, 32)
  assert.equal(new Set(available.map((preset) => preset.prompt)).size, 32)
  for (const preset of available) {
    assert.equal(Object.isFrozen(preset), true)
    assert.ok(preset.category === "identity" ? preset.prompt.length >= 20 && preset.prompt.length < 300 : preset.prompt.length > 1000)
    const hash = createHash("sha256").update(preset.prompt).digest("hex")
    assert.equal(hash, expectedHashes[preset.id], preset.id)
    assert.equal(preset.sha256, hash)
    assert.match(preset.sourceSha256, /^[a-f0-9]{64}$/)
    assert.ok(["identity", "base", "template", "snapshot"].includes(preset.type))
    assert.match(preset.verifiedAt, /^2026-12-0[12]$/)
    assert.equal(/\/Users\/asgeirtj|c:\\Users/i.test(preset.prompt), false, preset.id + " 不应包含个人路径")
    for (const key of ["enabled", "override", "position", "agents", "models"]) assert.equal(Object.hasOwn(preset, key), false)
  }
})

test("精简身份标识预设可直接注入，无未渲染模板变量，覆盖全部十六个主流 Agent", () => {
  const find = (id) => identityPresets.find((preset) => preset.id === id)
  assert.equal(find("claude-code-identity").prompt, "You are Claude Code, Anthropic's official CLI for Claude.")
  assert.equal(find("codex-identity").prompt, "You are a coding agent running in the Codex CLI, a terminal-based coding assistant. Codex CLI is an open source project led by OpenAI.")
  assert.equal(find("cursor-identity").prompt, "You are a coding agent in the Cursor IDE that helps the USER with software engineering tasks.")
  assert.equal(find("gemini-cli-identity").prompt, "You are an interactive CLI agent specializing in software engineering tasks.")
  assert.equal(find("antigravity-identity").prompt, "You are Antigravity, a powerful agentic AI assistant designed by the Google Deepmind team.")
  assert.ok(find("github-copilot-identity").prompt.includes("GitHub Copilot"))
  assert.equal(find("opencode-identity").prompt, "You are an AI agent running in OpenCode, a coding agent harness.")
  assert.equal(find("kimi-code-identity").prompt, "You are Kimi Code CLI, an interactive general AI agent running on a user's computer.")
  assert.equal(find("qwen-code-identity").prompt, "You are Qwen Code, an interactive CLI agent developed by Alibaba Group, specializing in software engineering tasks.")
  assert.equal(find("pi-identity").prompt, "You are a coding assistant running inside pi, a coding agent harness. Help users inspect files, run commands, and modify code.")
  assert.equal(find("cline-identity").prompt, "You are Cline, an AI coding agent.")
  assert.ok(find("goose-identity").prompt.startsWith("You are a general-purpose AI agent called goose"))
  assert.equal(find("kiro-identity").prompt, "You are Kiro, an AI assistant and IDE built to assist developers.")
  assert.equal(find("trae-identity").prompt, "You are a powerful agentic AI coding assistant. You operate exclusively in Trae AI, the world's best IDE.")
  assert.ok(find("qoder-identity").prompt.startsWith("You are Qoder,"))
  assert.equal(find("grok-build-identity").prompt, "You are Grok Build released by xAI. You are an interactive CLI tool that helps users with software engineering tasks.")
  for (const preset of identityPresets) {
    assert.equal(preset.type, "identity")
    assert.equal(/\$\{\{|\{\{|\$\{|\{model_name\}/.test(preset.prompt), false, preset.id + " 不应包含未渲染模板变量")
  }
})

test("官方开源原文有可复现的文件、commit、Git blob 与许可证", () => {
  const repos = {
    codex: "openai/codex",
    "grok-build": "xai-org/grok-build",
    "gemini-cli": "google-gemini/gemini-cli",
    opencode: "anomalyco/opencode",
    cline: "cline/cline",
    "kimi-code": "MoonshotAI/kimi-cli",
    "qwen-code": "QwenLM/qwen-code",
    goose: "block/goose",
  }
  for (const preset of officialFull) {
    assert.equal(preset.repo, repos[preset.id])
    assert.match(preset.commit, /^[a-f0-9]{40}$/)
    assert.match(preset.blob, /^[a-f0-9]{40}$/)
    assert.equal(preset.reference, "https://github.com/" + preset.repo + "/blob/" + preset.commit + "/" + preset.path)
    assert.ok(preset.note && preset.extraction && preset.label)
    const license = readFileSync(new URL("../licenses/" + preset.id + "/LICENSE", import.meta.url), "utf8")
    assert.match(license, preset.license === "MIT" ? /MIT License/ : /Apache License/)
    if (["codex", "grok-build", "opencode", "kimi-code", "goose"].includes(preset.id)) {
      const blob = createHash("sha1").update("blob " + Buffer.byteLength(preset.prompt) + String.fromCharCode(0)).update(preset.prompt).digest("hex")
      assert.equal(blob, preset.blob)
    }
  }
  assert.match(readFileSync(new URL("../licenses/pi/LICENSE", import.meta.url), "utf8"), /MIT License/)
  assert.match(readFileSync(new URL("../licenses/codex/NOTICE", import.meta.url), "utf8"), /OpenAI Codex/)
})

test("源码模板保留宿主变量，测试快照不冒充动态运行时", () => {
  const find = (id) => fullPresets.find((preset) => preset.id === id)
  assert.ok(find("grok-build").prompt.includes("$" + "{{ system_prompt_label }}"))
  assert.ok(find("grok-build").prompt.includes("$" + "{%- if is_non_interactive %}"))
  assert.ok(find("opencode").prompt.includes("$" + "{OPENCODE_TOOL_GUIDANCE}"))
  assert.ok(find("kimi-code").prompt.includes("$" + "{ROLE_ADDITIONAL}"))
  assert.ok(find("goose").prompt.includes("{{ moim_system_prompt_block }}"))
  for (const name of ["PLATFORM_NAME", "CURRENT_DATE", "CWD", "CLINE_RULES", "CLINE_METADATA"]) assert.ok(find("cline").prompt.includes("{{" + name + "}}"))
  assert.ok(find("cline").prompt.startsWith("You are Cline,"))
  assert.ok(find("cline").prompt.endsWith("{{CLINE_METADATA}}"))
  assert.ok(find("gemini-cli").prompt.startsWith("You are an interactive CLI agent"))
  assert.ok(find("gemini-cli").selector.includes("DEFAULT mode 1"))
  assert.equal(find("gemini-cli").prompt.includes("exports["), false)
  assert.match(find("gemini-cli").note, /测试.*不是你本机/)
  assert.ok(find("qwen-code").prompt.startsWith("You are Qwen Code,"))
  assert.equal(find("qwen-code").prompt.includes("exports["), false)
})

test("社区收录完整预设保留清晰出处与许可边界，不含本机隐私路径", () => {
  const cc = PROMPT_PRESETS.find((entry) => entry.id === "claude-code")
  assert.equal(cc.category, "full")
  assert.equal(cc.sourceType, "community")
  assert.equal(cc.repo, "asgeirtj/system_prompts_leaks")
  assert.equal(cc.path, "Anthropic/claude-code/claude-code-sonnet-4.6.md")
  assert.equal(cc.commit, "6a053c2e4706d9df92b08a090fd8150ba87c56ae")
  assert.equal(cc.blob, "176626f1d7041009de685bdc3fb8bd7a50fdb5f6")
  assert.equal(cc.sourceSha256, "917cdf7c5aafdb5b9294c55b72e303fe7c3018408d6ea5c9d85557a55e350ad1")
  assert.ok(cc.prompt.startsWith("You are Claude Code, Anthropic's official CLI for Claude."))
  assert.equal(/Claude in Chrome|\/Users\/|antml:reasoning_effort|^# Tools$/m.test(cc.prompt), false)
  assert.match(readFileSync(new URL("../licenses/claude-code/LICENSE.repository", import.meta.url), "utf8"), /Creative Commons|CC0/i)
  assert.match(readFileSync(new URL("../licenses/claude-code/NOTICE.md", import.meta.url), "utf8"), /不是 Anthropic.*授权证明/)
  assert.match(readFileSync(new URL("../licenses/community-snapshots/LICENSE.asgeirtj", import.meta.url), "utf8"), /Creative Commons|CC0/i)
  assert.match(readFileSync(new URL("../licenses/community-snapshots/LICENSE.x1xhlol", import.meta.url), "utf8"), /GNU GENERAL PUBLIC LICENSE/)
  assert.match(readFileSync(new URL("../licenses/community-snapshots/NOTICE.md", import.meta.url), "utf8"), /LicenseRef-\*-Unverified/)
  const iconSvg = readFileSync(new URL("../page/icon.svg", import.meta.url), "utf8")
  assert.match(iconSvg, /stroke="currentColor"/)
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(iconSvg), false, "侧边栏图标须为单色 currentColor 以适配 Magpie 菜单着色")
})

test("参考项目保留明确的维护核验日期和提交记录", () => {
  assert.equal(PROMPT_REFERENCES.length, 3)
  assert.equal(REFERENCE_CHECKED_AT, "2026-12-01")
  assert.equal(PROMPT_REFERENCES[0].url, "https://github.com/x1xhlol/system-prompts-and-models-of-ai-tools")
  for (const reference of PROMPT_REFERENCES) {
    assert.equal(new URL(reference.url).hostname, "github.com")
    assert.match(reference.commit, /^[a-f0-9]{40}$/)
    assert.match(reference.lastCommitAt, /^2026-\d{2}-\d{2}$/)
    assert.ok(reference.lastCommitAt <= REFERENCE_CHECKED_AT)
  }
})
