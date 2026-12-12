---
version: 1
slug: "page-index-html"
primary_target: "page/index.html"
related_targets: ["page/style.css","src/app.js"]
---

# Surface Brief: System Prompt Configuration Workbench (`page/index.html`)

- **Scope:** Magpie plugin single-column configuration page (`page/index.html`, `page/style.css`, `page/icon.svg`, `src/app.js` -> `page/app.js`), covering Configuration, Preview, JSON tabs, and all native modal dialogs.
- **Mode:** Operate
- **Outcome contract:** Preview must reflect the real example request and field-level provenance. Save explicitly commits all changed scopes and offers non-mandatory review/undo. Inherited text is read-only but viewable fullscreen with an Edit Source path. Presets first select a tool, then a content type, without mutating drafts until Fill.
- **Audience & Job:** Developers and AI power users configuring three-tier system prompt rules (`Global -> Channel -> Model`) inside Magpie, editing natural-language prompts, choosing verbatim tool presets, previewing 4 wire protocols, and saving deliberately without overwriting host state.
- **Hard Constraints:** Offline-safe assets, native HTML/CSS/JavaScript, a 920px centered column, live Magpie theme tokens, 320px–1440px responsive layouts, at least 44px touch targets, initial prompt within 560px on mobile with two configured channels, and all browser checks passing.
- **Configured Channels:** Directly visible inside the shared scope area, two columns on desktop and one on mobile, flat rows capped at 176px with internal scrolling. Only local known fields or configured child models qualify; show local status/model count, unsaved state and current channel. Route through the shared guarded scope action, preserving Preview and drafts; do not duplicate all channels or list empty inherited entries.
- **Signature Interaction & Motion Grammar:** The shared channel/model pickers lead directly to a compact rule selector, tool preset, and prompt canvas. One collapsed More Settings disclosure contains injection behavior, Agent choices, rule removal, and project references. Scope changes retain the 190ms/4px settle; native dialog and toast behavior remains unchanged.

## Direction contract

- **THESIS:** Integrates seamlessly with the Magpie desktop host via live `--magpie-*` theme tokens while elevating hierarchical three-tier prompt configuration (`Global -> Channel -> Model`) into a crisp, modern macOS/Linear-grade native workbench—uniting scope header, policy selector, tool preset bar, and prompt canvas into one coherent module, refusing both the old flat dated web form and mismatched warm-beige stationery aesthetics.
- **OWN-WORLD:** Edge-to-edge host-matched canvas (`var(--magpie-bg, #ffffff)` light / `var(--magpie-bg, #131518)` dark), neutral ink (`var(--magpie-fg, #14171f)` / `#eef0f4`), cool-slate muted copy (`var(--magpie-muted, #5c6472)` / `#949ba8`), dynamic `color-mix(in oklab, ...)` neutral surface wells and hairline borders (`var(--magpie-border)`), host-matched cobalt accent (`var(--magpie-accent, #2563eb)` / `#70a8ff`), and clear semantic indicators (emerald live `#15803d`/`#4ade80`, amber draft `#9a5100`/`#fbbf24`, carmine destructive `#c62828`/`#f87171`). Custom-chevron native selects, compact segmented pill tabs, grouped settings cards, tabular monospace counters, and zero heavy editorial borders or warm cream tints.
- **STORY:** The operator feels completely inside native Magpie, immediately identifies the active scope and injection status, edits natural-language prompts in a calm distraction-free workbench, previews four wire protocols, and saves deliberately without losing drafts.
- **FIRST VIEWPORT:** Sticky title/save bar and Configuration/Preview/JSON tabs, then the shared channel/model selector and prompt workbench. Rule choices directly name their action and source: 启用全局提示词, 使用全局／渠道提示词, 单独设置提示词, 不添加提示词, or 暂停所有提示词. Repeated scope shortcuts, visible scope headings, and live-state badges are removed. The prompt is followed by one More Settings disclosure showing its current behavior and Agent count.
- **FORM:** Magpie Native Precision Workbench (user-steered refinement from `model-pick` after explicit user feedback "这个风格跟magpie不太搭"), `seed:89fdf7f657ca71ac`.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
