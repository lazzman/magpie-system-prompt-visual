# System Prompt 可视化

Magpie 系统提示词插件，提供全局、渠道、渠道内模型三级配置。模型只按顶部选择的渠道与完整模型 ID 生效，不再提供旧版模型前缀筛选。

## 安装

项目已包含构建产物，可直接在项目目录执行：

~~~sh
magpie plugin add .
~~~

进入 Magpie 的插件页面，打开“系统提示词”。新安装默认不注入，写入提示词并保存后生效。

本项目不会自动安装到你的真实 Magpie，也不会关闭或修改原插件。

## 配置导入

1. 在原插件的 Options 中复制原配置，或运行下面的命令查看。
2. 打开本插件的 JSON 编辑器，粘贴原 JSON 或导入 JSON 文件。
3. 点击“应用到草稿”，检查配置后点击“保存更改”。
4. 停用原插件，避免同一请求被重复注入。确认本插件正常后再决定是否卸载原插件。

~~~sh
magpie plugin options system-prompt
magpie plugin off system-prompt
~~~

也可直接设置本插件的基础配置：

~~~sh
magpie plugin options magpie-system-prompt-visual '{"system_prompt":"请使用简体中文回答。","override":true,"position":"append","agents":["codex"]}'
~~~

本地安装应使用完整包名 magpie-system-prompt-visual，或 magpie plugin list 显示的项目绝对路径，不省略包名前缀。

不再承诺原版配置行为完全兼容。旧 models 前缀筛选即使留在已保存配置中也不再参与注入；读取或导入时仅在页面草稿中清理，并显示一次清理提示，只有用户点击保存后才写回。提示词、Agent、注入选项、渠道模型规则和未知扩展字段不因此丢失。若原来依赖前缀限制生效模型，请先用顶部渠道／模型范围建立明确规则。

## 可视化配置

- **全局默认**：适用于所有未设置独立配置的渠道与模型。选择“暂停所有提示词”会暂停全部范围；渠道和模型页面会在编辑区上方说明暂停原因，仍可预先编辑规则。
- **渠道**：从 Magpie 自动读取渠道 ID 和名称，也可手动添加渠道 ID。
- **渠道状态**：下有独立或停用模型规则时显示“已配 N 个模型”，空继承条目不计数；渠道本身独立或停用时同时保留该状态。渠道默认仍可继承全局，摘要不会改变实际规则或自动保存。
- **模型**：选择渠道后，“模型范围”自动带出该渠道的本机模型目录，并合并已配置的模型规则；只选择模型不会创建规则或触发保存，选择“单独设置提示词”或填入预设后才建立局部规则。模型在该渠道内精确、区分大小写匹配，不做前缀匹配。目录未包含的模型仍可用加号手动添加。
- **使用全局／渠道提示词**：继承上一级规则，页面显示提示词最终来源并提供“编辑来源”；继承内容只读，仍可全屏查看。从单独设置切回时，确认后清除当前范围 system_prompt、override、position、agents 及 enabled，不删除渠道的模型子规则或未知扩展字段。
- **单独设置提示词**：以当前生效值建立可编辑配置。JSON 中未指定的字段继续逐字段继承。全局显示“启用全局提示词”。
- **不添加提示词**：暂停当前范围；渠道停用后，可以在指定模型中显式 enabled: true 重新启用。全局总开关不允许子范围绕过。
- **顶部范围选择**：先选作用渠道，再选该渠道的全部模型或指定模型；用旁边的加号添加 ID。顶部同一区域直接列出“已配置渠道”，无需打开下拉框逐一查找；模型仍由模型范围选择，手机无需先展开导航。
- **已配置渠道**：仅列出自身有独立／停用规则、或下级有独立／停用模型规则的渠道；空继承条目、仅未知扩展字段不占位。每项显示渠道名称、状态、已配模型数和未保存标记，当前渠道有选中提示。点击进入该渠道默认范围，不修改或保存配置；预览页保持预览，未应用 JSON 切换仍需确认。新增、恢复继承、删除、导入、保存回读和撤销草稿会同步列表。桌面两列、手机一列；长名称换行，条目至少 44px，长列表限制高度并可滚动，没有已配置渠道时不显示。
- **页签**：配置、预览、JSON 分开显示，编辑器独占内容宽度；切换保留草稿。JSON 未应用时离开或切换范围会先确认，取消不丢内容。键盘左右方向键移动页签焦点，Enter／Space 激活。
- **请求预览**：展示四种协议的本次请求结果和“已添加／已拼接／未添加”的原因，未保存时明确标注草稿。关闭拼接且请求已有系统提示词时，结果只显示请求原文，不再把规则文本误报为已注入。当前规则内容单独折叠，文本与 Agent、拼接、启用字段分别显示真实来源；不会发送上游请求。
- **添加条件**：关闭拼接时，仅在请求没有系统提示词时添加；开启后保留原文并拼接。默认值不变，折叠摘要与开关下方均明确显示条件，触屏无需悬停查看。
- **更多设置**：注入方式、Agent 筛选、移除规则和提示词参考集中在默认折叠的入口。摘要展示当前拼接方式与 Agent 限制；关闭拼接时隐藏位置选项，保留所选位置。展开与收起不修改配置，继承及停用范围的设置只读，参考链接仍可访问。删除和恢复继承仍需确认。
- **Agent 筛选**：使用复选项，自动同步当前 Magpie 开启（已接入）状态的 Agent（展示名称与精确 `ctx.agent` ID，带绿色在线圆点），并与已加载配置和当前草稿中的 `agents` 合并去重。支持多选、手动点 `+` 添加自定义 Agent ID 及点击刷新重新读取；选择“全部 Agent”或取消最后一项会清除当前范围的 Agent 限制。继承范围只读显示上级选择。选择只改草稿，保存后才生效。
- **保存**：“保存全部更改”始终提交所有范围的草稿，按钮显示范围数，顶栏及全屏窗口可打开待保存清单。展开单个范围可对照已保存／待保存字段，前往该范围或确认撤销其草稿，保留其他范围和渠道下的模型修改。JSON 尚未应用时，清单仅预览候选并明确提示；不隐式应用或撤销，JSON 无效时阻止保存。支持 ⌘S / Ctrl+S；写入失败保留错误及草稿，其他窗口改动仍拒绝覆盖。
- **手机布局**：渠道和模型选择直接显示在顶部，选择后保留焦点；窄屏单列、不挤占编辑区。保存按钮和页签保持吸顶，错误提示持续显示。

Magpie 0.1.5225 的页面桥接只开放 providers:list、usage:summary、usage:day，不提供模型目录或 agents:list。本插件后台在 Magpie 已有插件宿主中读取已缓存模型、宿主配置中的模型，以及当前已开启（已接入）状态的 Agent（从 `applied.json` 提取精确 ID，并结合 `magpie ls` 补齐原生/导入接入客户端及展示名），仅提取 ID、名称写入本地脚本资源 `page/model-catalog.js`；页面不访问密钥、账户、登录文件或远程 /models。启动及每 30 秒更新目录，模型范围和 Agent 筛选旁的刷新按钮均可重新读取最新快照；若上游模型或 Agent 开关有变化，等待后台更新后点击刷新即可。没有目录或后台暂不可用时，已配置模型、已配置 Agent 和草稿均保留，仍可手动添加。目录不伪造未开启客户端清单，也不使用用量排行充当列表。

模型 ID 可包含供应商分段，例如 google/gemini-3.8-flash；这里的路径属于模型名称，不是顶层渠道 ID。自动列出模型不等于已为它配置规则，移除模型规则后该模型仍可在目录中选择。

## 工具提示词预设

### 编辑与内容保护

- 编辑框右上角可展开为专注编辑：手机使用整屏，桌面保留独立编辑窗口，持续显示当前渠道／模型、字符数和保存状态。
- 展开编辑与普通编辑共用当前范围草稿。返回配置或按 Esc 只收起窗口，不丢内容、不自动保存；保存失败在窗口内保留原因，可直接重试。
- 短提示词在支持 field-sizing 的浏览器中按内容调整高度，长文本限制高度并可滚动；其他浏览器保留常规可调整编辑框。
- 将独立配置切换为继承上级前，先确认提示词、注入选项和筛选规则的移除范围；取消或 Esc 保留原规则，其他范围不变。
- 剪贴板不可用时，完整／当前范围配置在独立只读窗口内供长按或快捷键复制，不替换 JSON 编辑器或修改正在编辑的草稿。
- 复制读取当前 JSON 文本并校验，但不隐式应用到草稿或保存；复制后离开未应用的 JSON，仍会保留确认提示。

### 内置预设

从“从工具预设开始…”进入，先搜索并选择工具，再在两种类型中选择：**精简身份标识**与**完整系统提示词（固定版本原文）**。选择前可阅读用途、来源说明和内容片段，点击“填入当前范围”后才更新草稿。覆盖 **16 个主流 Coding Agent（共 32 条预设）**，完整原文和许可证保持不变。

| Agent | 精简身份标识 | 完整系统提示词来源与固定版本 |
| --- | --- | --- |
| CC / Claude Code | `You are Claude Code, Anthropic's official CLI for Claude.` | 社区收录 CLI 核心段落（`asgeirtj` `6a053c2`） |
| Codex | `You are a coding agent running in the Codex CLI, a terminal-based coding assistant. Codex CLI is an open source project led by OpenAI.` | 官方 `openai/codex` 基础指令（`9a8b299`） |
| Cursor | `You are a coding agent in the Cursor IDE that helps the USER with software engineering tasks.` | 社区收录 Agent 快照（`asgeirtj` `6a053c2`） |
| Gemini CLI | `You are an interactive CLI agent specializing in software engineering tasks.` | 官方 `google-gemini/gemini-cli` DEFAULT 快照（`60f8082`） |
| Antigravity (AGY) | `You are Antigravity, a powerful agentic AI assistant designed by the Google Deepmind team.` | 社区收录核心段落（`asgeirtj` `6a053c2`） |
| GitHub Copilot | `You are an expert AI programming assistant, working with a user in the VS Code editor.` + 名称声明 | 社区收录 VS Code Agent 快照（`x1xhlol` `162db92`） |
| OpenCode | `You are an AI agent running in OpenCode, a coding agent harness.` | 官方 `anomalyco/opencode` 基础模板（`92f3993`） |
| Kimi Code | `You are Kimi Code CLI, an interactive general AI agent running on a user's computer.` | 官方 `MoonshotAI/kimi-cli` 源码模板（`9ab1286`） |
| Qwen Code | `You are Qwen Code, an interactive CLI agent developed by Alibaba Group, specializing in software engineering tasks.` | 官方 `QwenLM/qwen-code` 基础测试快照（`fa32a72`） |
| Pi | `You are a coding assistant running inside pi, a coding agent harness. Help users inspect files, run commands, and modify code.` | 身份取自官方 `badlogic/pi-mono`（`3fc56bc`）；完整核心段取自社区收录（`asgeirtj` `6a053c2`） |
| Cline | `You are Cline, an AI coding agent.` | 官方 `cline/cline` SDK Act 模板（`d92f939`） |
| Goose | `You are a general-purpose AI agent called goose, created by AAIF (Agentic AI Foundation).` + 开源说明 | 官方 `block/goose` 源码模板（`8c075f5`） |
| Kiro | `You are Kiro, an AI assistant and IDE built to assist developers.` | 社区收录 Vibe 快照（`x1xhlol` `162db92`） |
| Trae | `You are a powerful agentic AI coding assistant. You operate exclusively in Trae AI, the world's best IDE.` | 社区收录 Builder 快照（`x1xhlol` `162db92`） |
| Qoder | `You are Qoder, a powerful AI coding assistant, integrated with a fantastic agentic IDE to work both independently and collaboratively with a USER.` | 社区收录 IDE 快照（`x1xhlol` `162db92`） |
| Grok Build | `You are Grok Build released by xAI. You are an interactive CLI tool that helps users with software engineering tasks.` | 官方 `xai-org/grok-build` 源码模板（`2bdd1d6`） |

社区收录条目（Claude Code、Cursor、Antigravity、GitHub Copilot、Pi 完整核心快照、Kiro、Trae、Qoder）均保留明确仓库来源与固定提交，不冒充官方发布或最新运行时，且均已排除本机隐私路径与冗余工具定义。

- 选工具及内容类型不改变草稿；点击“填入当前范围”后可像普通文本一样自由编辑。
- 有内容时先确认替换；取消或按 Esc 保留原文本。选择同一份未修改预设不会重复覆盖。
- 在继承中的渠道或模型使用预设，只建立该范围的独立 system_prompt；上级规则、模型子规则、override、position 和 Agent 筛选保持不变。
- 不自动保存、不自动开启停用范围；点击“保存更改”后才写入 Magpie。若全局已暂停，子范围仍可预先编辑，但不会绕过总开关注入。
- 填入后显示原文类型、固定 commit 和文件来源，区分官方与社区；手工修改后取消原文匹配标记。保存和刷新不会修改文字或自动恢复预设。
- 预设不会切换模型、工具或权限。对预设的编辑只保存为普通提示词，不新增配置格式，不与以后预设版本自动同步。

原文保存在 src/presets.json，包含完整来源路径、commit、Git blob、SHA-256、许可证或授权状态和提取方式。只去除 Cline 的字符串声明包装、Gemini 的测试快照包装及 Claude Code 的非系统提示词段，不翻译、不总结、不替换变量或环境。本页不会渲染模板；使用前应按实际宿主检查工具约定与占位符。**官方基础文件、源码模板和测试快照不等同于所有工具、权限和环境追加后的完整运行时系统提示词。**许可证、社区来源与授权边界说明随包放在 licenses/，详见 THIRD_PARTY_NOTICES.md。

### 提示词项目参考

页面提供折叠的项目参考区。以下仓库在 2026-12-01 核验时未归档，列出的日期为当时默认分支最近提交日期，不承诺持续更新：

- https://github.com/x1xhlol/system-prompts-and-models-of-ai-tools — 2026-10-12。
- https://github.com/Piebald-AI/claude-code-system-prompts — 2026-12-01。
- https://github.com/asgeirtj/system_prompts_leaks — 2026-11-29。

这些是第三方收录，不代表工具官方发布，也不意味着第三方能为原提示词授予再分发权。Claude Code 预设取自第一个仓库，其余项目仅作参考导航；社区仓库许可证与收录文本的授权状态分别记录，不将本项目 MIT 许可证套用到第三方原文。独立浏览器中使用安全的新标签页链接；Magpie 的 allow-scripts 沙箱限制外部跳转时，显示可复制、可长按选择的完整链接，不扩大页面权限、不打开额外服务，也不丢失配置草稿。

## 配置格式

全局默认配置无需额外包装：

~~~json
{
  "system_prompt": "请使用用户的语言回答。",
  "override": true,
  "position": "append",
  "agents": ["claude"]
}
~~~

当前字段：

| 字段 | 行为 |
| --- | --- |
| system_prompt | 注入的系统提示词；空字符串不注入 |
| override | 默认 false。请求已有提示词时，true 表示继续拼接，不是删除或替换原提示词 |
| position | append 为默认值，追加在原提示词后；prepend 插入在前；各字符串之间使用一个换行 |
| agents | 精确匹配 Agent ID；缺省或空数组表示不限 |

渠道与模型配置使用 channels 与 modelOverrides：

~~~json
{
  "system_prompt": "全局提示词",
  "override": true,
  "position": "append",
  "channels": {
    "my-openai": {
      "system_prompt": "渠道提示词",
      "modelOverrides": {
        "gpt-5.2": { "system_prompt": "仅该渠道的此模型使用" },
        "gpt-5.2-codex": { "enabled": false }
      }
    },
    "my-anthropic": { "enabled": false }
  }
}
~~~

优先级：模型字段 > 渠道字段 > 全局字段。agents 筛选数组可以逐级覆盖；空数组可清除父级 Agent 筛选。渠道或模型 system_prompt: "" 明确表示不注入，不会回退到上一级。顶层 enabled: false 暂停整个插件。模型只精确匹配对应渠道下的 ID，没有第二层前缀条件。

JSON 编辑器保留未知字段，不擅自补齐默认值；明确退役的 models 字段除外。可复制完整配置，或复制当前范围解析后的字段配置，包含 enabled 停用状态。当前范围导出不包含渠道树，也不再提供旧版格式导出。

## 协议与路由

| 协议 | 提示词位置 |
| --- | --- |
| Anthropic | system 字符串或文本块数组 |
| Chat Completions | 第一条 system / developer 消息，保留原角色和文本块结构 |
| Responses | instructions |
| Gemini | systemInstruction.parts，同时兼容已有 system_instruction |

只有全局配置时在 onRequest 注入；存在渠道配置时，注入延迟到 onProvider，按每次实际尝试的渠道和完整模型 ID 解析。所有路径均不读取旧 models 前缀字段。路由组与故障切换不会把一个渠道的提示词带入其他渠道的重试。

## 开发与测试

要求 Node.js 22+。只有构建和测试需要 npm 依赖，运行插件不需要后台 Node 服务。

~~~sh
npm ci
npm run build
npm run dev
~~~

本地预览地址：http://127.0.0.1:3493。页面明确显示“本地预览”，所有渠道和提示词均为示例。预览保存只写当前浏览器的本地存储，不会操作真实 Magpie 配置。

~~~sh
npm run check
npm test
npm run test:browser
npm run test:moejs
npm pack
~~~

- test：23,328 组协议回归情景，确保删除 models 限制后仍保留协议注入、Agent、继承、路由隔离、停用和原型安全行为；包含各级旧模型字段清理测试。
- test:browser：保存与回读、冲突保护、错误状态、JSON 往返、渠道模型编辑、浅/深色和 320/390/768 像素布局；截图写入 .artifacts。默认使用已安装的 Google Chrome，也可通过 BROWSER_CHANNEL 指定 Playwright 支持的已安装浏览器。
- test:moejs：要求 Go 1.25+，在 Magpie 使用的 moejs 真实沙箱内编译、运行生成的独立中间件。
- npm pack：生成本地安装包；prepack 会先构建、做语法检查及单元测试。

## 安全边界

原生页面只声明 providers:list 读取权限，正式配置只通过官方 magpie.options.get/set 保存，遵守每秒一次写入限制。后台目录模块运行于 Magpie 已有插件宿主，只读取已缓存的模型、宿主配置中的模型字段，以及用于识别开启状态 Agent 的 `applied.json` 键名与 `magpie ls` 状态；不打开端口、不直接请求外网、不读取账户分片、密钥或登录文件，不修改 providers.json、plugins.json 或中间件规则。生成的 page/model-catalog.js 只包含模型与已开启 Agent 的 ID、名称及生成时间，按本机数据处理，已排除 Git 和 npm 分发包；复制整个项目目录前应删除该生成文件。导入文件上限 1 MB，保存前检查结构与类型。官方 API 不提供原子 compare-and-swap：保存前的冲突检查能避免已发生的外部更改，但不能消除检查与写入之间极短窗口内的并发竞争。

页面源码位于 src/app.js，构建后以普通 script 文件运行，兼容 sandbox="allow-scripts"、禁止网络与内联脚本的 Magpie 页面。中间件打包成单个 ES 模块，不依赖 Node API、外部模块或 DOM。

## 目录

~~~text
src/legacy.js                    基于原项目的四协议注入适配，不含模型前缀逻辑
src/engine.js                    配置解析、继承与验证
src/middleware.js                全局 / 渠道与模型范围调度
src/app.js                       可视化编辑器源码
src/model-catalog.js             模型目录归一化与已有规则合并
model-catalog.plugin.js          宿主模型目录发布入口
server/model-catalog.js          只读缓存提取与原子目录快照
system-prompt.middleware.js      可直接安装的独立中间件
page/                           原生插件页面与构建产物
scripts/                        构建、本地预览、浏览器测试
test/                           单元、差分与 moejs 测试
~~~

第三方归属及原版许可证见 THIRD_PARTY_NOTICES.md 和 LICENSE。

## 本次验证

2026 年 12 月 1 日，基于本机 Magpie 0.1.5225 完成目录安装识别、原生 allow-scripts iframe 加载、真实 options.get/set 保存回读与现有插件配置未变校验。测试使用隔离配置目录和独立网关端口，不安装到真实配置。

当前模型范围版本通过 21 项 Node 测试、23,328 组去除前缀限制后的协议回归情景、48 项浏览器检查，以及 moejs 沙箱测试。浏览器检查覆盖模型入口唯一性、旧字段清理不自动写回、具体模型不再被旧前缀拦截、当前范围导出，以及既有编辑、保存、预设和目录功能。模型目录测试覆盖元数据脱敏、精确去重、无缓存、损坏缓存、跳过账户分片／符号链接和静态脚本转义。打包前重新执行构建、语法检查和 Node 测试，并确认包内不含本机模型目录。生成的 tgz 为 npm 分发包；当前 Magpie 本地安装请使用项目目录，不将 tgz 路径当作插件入口。
