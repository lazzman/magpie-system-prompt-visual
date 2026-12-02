# 第三方来源

## System Prompt

- 原项目：magpie-community/plugins 的 packages/system-prompt。
- 包名：@magpie-community/middleware-system-prompt。
- 初始参考版本：0.1.1；当前不承诺与旧版配置行为完全兼容。
- 原项目许可证：MIT，版权归 magpie-community contributors 所有。
- src/legacy.js 基于原版保留四协议的提示词拼接方式，已删除模型前缀筛选与旧双钩子兼容调度。
- test/fixtures/system-prompt-0.1.1.js 为原版源码快照，仅用于离线协议回归；基准会先移除 models 条件，不作为完整兼容性声明。
- 原许可证完整保留于 LICENSE。发布包包含许可证与本说明。

## 工具提示词预设

插件代码沿用根目录 MIT 许可证；src/presets.json 中的官方原文分别遵循下列上游许可证，不因本项目的 MIT 许可证而更改。

| 工具与官方仓库 | 固定 commit | 文件路径 | 上游许可证与随包文件 |
| --- | --- | --- | --- |
| OpenAI Codex / openai/codex | 9a8b299471fb645d2c2b6d6191d465bdfe4642e3 | codex-rs/protocol/src/prompts/base_instructions/default.md | Apache-2.0；licenses/codex/LICENSE、NOTICE |
| Grok Build / xai-org/grok-build | 2bdd1d6a6369de0e8c68132ea4539e9abd9e14a8 | crates/codegen/xai-grok-agent/templates/prompt.md | Apache-2.0；licenses/grok-build/LICENSE |
| Gemini CLI / google-gemini/gemini-cli | 60f8082b14ffa7f10b608270232f3f57b5abbec8 | packages/core/src/core/__snapshots__/prompts.test.ts.snap | Apache-2.0；licenses/gemini-cli/LICENSE |
| OpenCode / anomalyco/opencode | 92f399384e9489753ee81de982deb54f415f140a | packages/core/src/session/runner/prompt/system.txt | MIT；licenses/opencode/LICENSE |
| Cline / cline/cline | d92f9393acec3f7f6d8b2bdf59f2c7e1d23ccb87 | sdk/packages/shared/src/prompt/system/act.ts | Apache-2.0；licenses/cline/LICENSE |
| Kimi Code / MoonshotAI/kimi-cli | 9ab1286b8fe4e6bcd116949a27ce5e0ac3389c82 | src/kimi_cli/agents/default/system.md | Apache-2.0；licenses/kimi-code/LICENSE |
| Qwen Code / QwenLM/qwen-code | fa32a726f0e94d01f68460358e2805f3bedb14fc | packages/core/src/core/__snapshots__/prompts.test.ts.snap | Apache-2.0；licenses/qwen-code/LICENSE |
| Pi / badlogic/pi-mono（身份标识） | 3fc56bc45b66005fad703a09fc75ebd7283a2bbd | packages/coding-agent/src/core/system-prompt.ts | MIT；licenses/pi/LICENSE |
| Goose / block/goose | 8c075f52d5142f95a274ff8e737705682dd3a7dc | crates/goose/src/prompts/system.md | Apache-2.0；licenses/goose/LICENSE |

完整的官方文件 URL、Git blob、源文件 SHA-256、内置文本 SHA-256 和提取方式均记录于 src/presets.json。Codex、Grok Build、OpenCode、Kimi Code、Goose 保留文件完整文本和换行。Cline 仅移除 CLINE_SYSTEM_PROMPT_ACT_MODE 的 TypeScript 声明包装，保留字符串原文及全部占位符。Gemini CLI 与 Qwen Code 分别提取官方 Vitest 核心系统提示词快照，仅去掉测试包装引号、解码反引号转义，不执行上游源码；精确快照键见 selector。Pi 身份标识提取自官方 system-prompt.ts 中的默认 preamble 字符串。

这些文本未经翻译、概括或自行补齐；基础文件、源码模板、官方测试快照都不应误称为所有客户端的完整运行时提示词。宿主、模型、工具和权限可能追加其他指令。工具名称仅标识来源，不代表官方背书。

### 社区收录原文（Claude Code、Cursor、Antigravity、GitHub Copilot、Pi 完整快照、Kiro、Trae、Qoder）

- **Claude Code**：来源 asgeirtj/system_prompts_leaks，固定提交 6a053c2e4706d9df92b08a090fd8150ba87c56ae，Anthropic/claude-code/claude-code-sonnet-4.6.md。精简身份标识提取首句 `You are Claude Code, Anthropic's official CLI for Claude.`；完整版提取该身份句起至 `## Claude in Chrome browser automation` 之前的核心 CLI 段落。仓库 CC0-1.0 声明及说明见 licenses/claude-code/LICENSE.repository 与 licenses/claude-code/NOTICE.md。
- **Cursor、Antigravity (AGY) 与 Pi 核心快照**：来源 asgeirtj/system_prompts_leaks 固定提交 6a053c2e4706d9df92b08a090fd8150ba87c56ae（Cursor/cursor.md、Google/antigravity/antigravity-ide.md 核心段与 Pi/instructions.md 开头核心段）。
- **GitHub Copilot、Kiro、Trae、Qoder**：来源 x1xhlol/system-prompts-and-models-of-ai-tools 固定提交 162db92f54d717d8ebd12292e155aeef32bb4b3c（VSCode Agent/claude-sonnet-4.txt、Kiro/Vibe_Prompt.txt、Trae/Builder Prompt.txt、Qoder/prompt.txt）。
- 上述社区收录仓库的许可证副本与声明分别保留于 licenses/community-snapshots/LICENSE.asgeirtj、licenses/community-snapshots/LICENSE.x1xhlol 与 licenses/community-snapshots/NOTICE.md；提示词的独立再分发授权未核实，均以 LicenseRef-*-Unverified 标记，本项目 MIT 许可证不覆盖这些文本。

### 参考项目链接

页面中的 x1xhlol/system-prompts-and-models-of-ai-tools、Piebald-AI/claude-code-system-prompts、asgeirtj/system_prompts_leaks 是社区参考，不作为上述官方来源或授权证明；不将第三方仓库许可证自动视为其收录的工具提示词许可证。核验日期和当时最近提交记录保留在 src/presets.js。

## 开发依赖

esbuild、Playwright 仅用于打包和测试，不作为插件运行时依赖发布。各自许可证随 npm 包提供。
