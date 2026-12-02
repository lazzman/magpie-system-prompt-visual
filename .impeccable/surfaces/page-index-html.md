---
version: 1
slug: "page-index-html"
primary_target: "page/index.html"
related_targets: ["page/style.css","src/app.js"]
---

# Surface Brief: System Prompt Configuration Workbench (`page/index.html`)

- **Scope:** Magpie plugin single-column configuration page (`page/index.html`, `page/style.css`, `page/icon.svg`, `src/app.js` -> `page/app.js`), covering Configuration, Preview, JSON tabs, and all native modal dialogs.
- **Mode:** Operate
- **Audience & Job:** Developers and AI power users configuring three-tier system prompt rules (`Global -> Channel -> Model`) inside Magpie, editing natural-language prompts, choosing verbatim tool presets, previewing 4 wire protocols, and saving deliberately without overwriting host state.
- **Hard Constraints:** Zero external fonts/icons/images (strict offline CSP `img-src 'self'`), native HTML/CSS/JS, 920px centered column, full Light & Dark mode seamlessly inheriting Magpie host theme tokens (`--magpie-bg`, `--magpie-fg`, `--magpie-muted`, `--magpie-border`, `--magpie-accent`, `--magpie-font`), 320px–1440px responsive with >=44px mobile/touch targets, `#prompt` visible above 480px on 390px mobile, all 55 Playwright browser checks passing.
- **Signature Interaction & Motion Grammar:** Unified Magpie-Native Prompt Workbench where Scope Route Card (`#scopeList` + cascade selects with custom chevrons) flows cleanly into the active Scope Header and docked Prompt Workbench (`Policy + Tool Preset + Provenance Ribbon + Prompt Canvas`) with a 190ms/4px vertical settle; native `<dialog>` overlays transition via `@starting-style` + `transition-behavior: allow-discrete` under `prefers-reduced-motion: no-preference`; `#toast` uses `popover="manual"` top-layer promotion so it never clips behind modals.

## Direction contract

- **THESIS:** Integrates seamlessly with the Magpie desktop host via live `--magpie-*` theme tokens while elevating hierarchical three-tier prompt configuration (`Global -> Channel -> Model`) into a crisp, modern macOS/Linear-grade native workbench—uniting scope header, policy selector, tool preset bar, and prompt canvas into one coherent module, refusing both the old flat dated web form and mismatched warm-beige stationery aesthetics.
- **OWN-WORLD:** Edge-to-edge host-matched canvas (`var(--magpie-bg, #ffffff)` light / `var(--magpie-bg, #131518)` dark), neutral ink (`var(--magpie-fg, #14171f)` / `#eef0f4`), cool-slate muted copy (`var(--magpie-muted, #5c6472)` / `#949ba8`), dynamic `color-mix(in oklab, ...)` neutral surface wells and hairline borders (`var(--magpie-border)`), host-matched cobalt accent (`var(--magpie-accent, #2563eb)` / `#70a8ff`), and clear semantic indicators (emerald live `#15803d`/`#4ade80`, amber draft `#9a5100`/`#fbbf24`, carmine destructive `#c62828`/`#f87171`). Custom-chevron native selects, compact segmented pill tabs, grouped settings cards, tabular monospace counters, and zero heavy editorial borders or warm cream tints.
- **STORY:** The operator feels completely inside native Magpie, immediately identifies the active scope and injection status, edits natural-language prompts in a calm distraction-free workbench, previews four wire protocols, and saves deliberately without losing drafts.
- **FIRST VIEWPORT:** Seamless 920px centered native column on the host background: sticky compact topbar (`系统提示词` icon + title + preview pill on left; `重新加载` and host-accent `保存更改 ⌘S` on right); directly below sits a sticky hairline-bordered subbar holding compact segmented pill tabs (`配置 / 预览 / JSON`) on the left and a live status pill (`规则生效中` / `继承上级规则` / `当前范围不注入`) on the right; below sits the neutral tinted Scope Control Card (custom-chevron Channel/Model selects + structured icon buttons + status-dot shortcut pills), followed by the visible Scope Heading + Scope Badge + isolated Remove button, the docked Prompt Workbench (Policy + Tool Preset bar + System Prompt canvas header with tabular char pill & expand trigger + prompt canvas), and a grouped Injection Settings card underneath.
- **FORM:** Magpie Native Precision Workbench (user-steered refinement from `model-pick` after explicit user feedback "这个风格跟magpie不太搭"), `seed:89fdf7f657ca71ac`.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
