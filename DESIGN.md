---
name: Magpie System Prompt Visual
description: Native Magpie plugin workbench for hierarchical Global, Channel, and Model system prompt configuration with live host-token inheritance.
colors:
  cobalt-accent: "#2563eb"
  cobalt-hover: "#1c50c0"
  cobalt-ink: "#2154c6"
  cobalt-soft: "#ebf2ff"
  cobalt-accent-dark: "#70a8ff"
  on-accent-light: "#ffffff"
  on-accent-dark: "#0c1729"
  switch-cobalt-dark: "#3b82f6"
  live-emerald: "#126b33"
  live-emerald-soft: "#ebf6ed"
  live-emerald-dark: "#4ade80"
  warning-amber: "#9a5100"
  warning-amber-soft: "#fcf0e8"
  warning-amber-dark: "#fbbf24"
  danger-carmine: "#c62828"
  danger-carmine-hover: "#a71d1d"
  danger-carmine-soft: "#ffeeeb"
  danger-carmine-dark: "#f87171"
  canvas-light: "#ffffff"
  surface-well-light: "#f7f8f8"
  surface-soft-light: "#f0f0f1"
  border-hairline-light: "#e1e2e3"
  input-stroke-light: "#9da2ab"
  ink-primary-light: "#14171f"
  ink-secondary-light: "#44464e"
  ink-muted-light: "#5c6472"
  canvas-dark: "#131518"
  surface-well-dark: "#1a1c1f"
  border-hairline-dark: "#282a2e"
  ink-primary-dark: "#eef0f4"
  ink-muted-dark: "#949ba8"
  toast-obsidian: "#181b22"
  toast-cloud: "#f8f9fb"
typography:
  headline:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    fontSize: "22px"
    fontWeight: 680
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  section-title:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    fontSize: "20px"
    fontWeight: 660
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  app-title:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    fontSize: "16.5px"
    fontWeight: 620
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  prompt-body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.75
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    fontSize: "14.5px"
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    fontSize: "13px"
    fontWeight: 550
    lineHeight: 1.2
  label:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    fontSize: "12.5px"
    fontWeight: 600
    lineHeight: 1.4
  mono-label:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "11.5px"
    fontWeight: 500
    lineHeight: 1.4
    fontFeature: '"tnum" 1'
  mono-code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.75
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  dialog: "12px"
  pill: "999px"
spacing:
  2xs: "4px"
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "22px"
  2xl: "24px"
  3xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.cobalt-accent}"
    textColor: "{colors.on-accent-light}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "6px 14px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.cobalt-hover}"
    textColor: "{colors.on-accent-light}"
  button-accent-soft:
    backgroundColor: "{colors.cobalt-soft}"
    textColor: "{colors.cobalt-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "6px 14px"
    height: "36px"
  button-secondary:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-secondary-light}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "6px 14px"
    height: "36px"
  button-secondary-hover:
    backgroundColor: "{colors.surface-soft-light}"
    textColor: "{colors.ink-primary-light}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink-secondary-light}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "6px 14px"
    height: "36px"
  button-danger:
    backgroundColor: "{colors.danger-carmine}"
    textColor: "{colors.on-accent-light}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "6px 14px"
    height: "36px"
  button-icon:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-secondary-light}"
    rounded: "{rounded.md}"
    width: "38px"
    height: "38px"
  page-tabs-tray:
    backgroundColor: "{colors.surface-well-light}"
    rounded: "{rounded.md}"
    padding: "3px"
  page-tab-active:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-primary-light}"
    typography: "{typography.control}"
    rounded: "{rounded.sm}"
    padding: "4px 16px"
    height: "31px"
  select-default:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-primary-light}"
    rounded: "{rounded.md}"
    padding: "7px 32px 7px 12px"
    height: "38px"
  select-compact:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-primary-light}"
    typography: "{typography.control}"
    rounded: "{rounded.sm}"
    padding: "5px 30px 5px 10px"
    height: "34px"
  workbench-header:
    backgroundColor: "{colors.surface-well-light}"
    textColor: "{colors.ink-muted-light}"
    rounded: "{rounded.lg}"
    padding: "10px 12px"
  prompt-canvas:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-primary-light}"
    typography: "{typography.prompt-body}"
    rounded: "{rounded.lg}"
    padding: "16px 18px 20px"
  switch-track:
    backgroundColor: "{colors.input-stroke-light}"
    rounded: "{rounded.pill}"
    width: "38px"
    height: "22px"
  switch-track-checked:
    backgroundColor: "{colors.cobalt-accent}"
  disclosure-card:
    backgroundColor: "{colors.surface-well-light}"
    textColor: "{colors.ink-secondary-light}"
    typography: "{typography.control}"
    rounded: "{rounded.lg}"
    padding: "13px 16px"
  dialog-surface:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-primary-light}"
    rounded: "{rounded.dialog}"
    padding: "22px 24px"
  toast:
    backgroundColor: "{colors.toast-obsidian}"
    textColor: "{colors.toast-cloud}"
    typography: "{typography.control}"
    padding: "9px 16px"
---

# Design System: Magpie System Prompt Visual

## Overview

**Creative North Star: "The Magpie Native Workbench"**

This design system makes a Magpie plugin configuration page feel indistinguishable from the host desktop application while elevating three-tier prompt administration (`Global -> Channel -> Model`) into a calm, precision workbench. Rather than imposing an alien palette or an editorial stationery aesthetic, every background, ink tone, hairline border, accent fill, and font stack inherits directly from Magpie's live `--magpie-*` CSS custom properties and degrades gracefully to a calibrated cool-neutral and cobalt fallback pair in standalone Light and Dark modes.

The surface is built strictly for **Operate** mode: operators arrive to inspect which prompt scope is active, compose natural-language instructions without clutter, check four wire-protocol previews, and commit drafts deliberately via `⌘S` / `Ctrl+S` or the sticky primary action. Visual density stays crisp and compact—neutral OKLab-tinted surface wells group controls cleanly without heavy drop shadows, warm cream backgrounds, marketing banners, or decorative dashboard chrome. Under a strict offline Content Security Policy (`img-src 'self'`), the entire visual grammar ships with zero external fonts, zero remote icons, and zero raster dependencies.

**Key Characteristics:**
- Live Magpie host-token inheritance (`--magpie-bg`, `--magpie-fg`, `--magpie-muted`, `--magpie-border`, `--magpie-accent`, `--magpie-font`) with calibrated Light and Dark fallbacks
- Dynamic OKLab surface and hairline derivation (`color-mix(in oklab, ...)`) so neutral wells, soft hover fills, and borders remain harmonized across any host theme
- Single-column `920px` seamless shell uniting sticky topbar, segmented page tabs, shared scope routing card, docked prompt workbench, and grouped injection settings
- Strict offline self-containment using native HTML/CSS controls (`<dialog>`, `<details>`, `popover="manual"`, `role="switch"`) and uniform `1.7px`-stroke inline SVGs
- Full Light/Dark parity, `forced-colors: active` high-contrast fallbacks, `prefers-reduced-motion: reduce` compliance, and `44px` mobile/coarse-pointer touch targets

## Colors

A cool-neutral host-inherited canvas paired with one live cobalt accent and three disciplined semantic status hues, dynamically mixed in OKLab so surfaces adapt cleanly to both Light and Dark themes.

### Primary
- **Cobalt Accent** (`cobalt-accent` light / `cobalt-accent-dark` dark): Reads `var(--magpie-accent, #2563eb)` in Light mode and `var(--magpie-accent, #70a8ff)` in Dark mode. Used for the primary save button, focus rings (`:focus-visible` and input focus halos), active checkbox/control `accent-color`, inline brand mark stroke, and configured-scope indicator dots.
- **Cobalt Hover & Ink** (`cobalt-hover`, `cobalt-ink`): Computed live via `color-mix(in oklab, var(--accent) 86%, #000000)` (light hover) / `86%` with `#ffffff` (dark hover) and `82%` with `#0b1630` (`cobalt-ink` in light; raw `--accent` in dark) so accent text on tinted surfaces maintains strong legibility.
- **Cobalt Soft Fill** (`cobalt-soft`): Derived at `9%` accent over `--bg` in Light mode (`15%` in Dark mode) with a `34%` / `38%` accent-mixed border (`--accent-border`). Powers soft-accent secondary actions, checked Agent tiles, filter count pills, and the inline brand mark backdrop.
- **On-Accent & Dark Switch Track** (`on-accent-light`, `on-accent-dark`, `switch-cobalt-dark`): Light primary labels sit in pure white; dark primary labels switch to deep navy (`#0c1729`) on the brighter `#70a8ff` fill. The checked switch track falls back to `#3b82f6` in Dark mode so the white toggle thumb retains crisp contrast.

### Semantic Status
- **Live Emerald** (`live-emerald` light / `live-emerald-dark` dark / `live-emerald-soft` fill): Signals configured channel/model options, enabled Agent candidates, and live Magpie bridge connection dots. The soft fill mixes `#16a34a` at `10%` in Light (`#22c55e` at `14%` in Dark) over `--bg`.
- **Warning Amber** (`warning-amber` light / `warning-amber-dark` dark / `warning-amber-soft` fill): Signals unsaved drafts (`未保存` tab pill and footer dirty status), disabled/off injection states (`当前范围不注入`, global pause banner), legacy field cleanup notices, and the local preview badge. Soft fill mixes `#d97706` at `11%` (Light) / `#f59e0b` at `14%` (Dark).
- **Danger Carmine** (`danger-carmine` light / `danger-carmine-hover` light hover / `danger-carmine-dark` dark / `danger-carmine-soft` fill): Reserved strictly for destructive confirmations, save/connection error banners, and invalid JSON states. Dark destructive button text shifts to `#260c0c` (`--on-danger`).

### Neutral
- **Host Canvas** (`canvas-light` / `canvas-dark`): Reads `var(--magpie-bg)` edge-to-edge across `html`, `body`, `.app-shell`, sticky topbars, active tab pills, and editor writing fields.
- **Primary, Secondary & Muted Ink** (`ink-primary-light`, `ink-secondary-light`, `ink-muted-light` / `ink-primary-dark`, `ink-muted-dark`): Reads `var(--magpie-fg)` and `var(--magpie-muted)`, with secondary ink mixed dynamically at `76%` foreground over background for calm secondary button labels, disclosure headers, and unselected segmented options.
- **OKLab Neutral Surface Wells & Soft Fills** (`surface-well-light`, `surface-soft-light` / `surface-well-dark`): Derived via `color-mix(in oklab, var(--fg) 2.8%, var(--bg))` (Light) / `3.8%` (Dark) for Scope Control Card, workbench header bar, grouped rule list, disclosure headers, and code/preview trays; `--soft` (`5.5%` Light / `7.5%` Dark) provides quiet hover fills and segmented control tracks.
- **Hairline Borders & Input Strokes** (`border-hairline-light`, `input-stroke-light` / `border-hairline-dark`): Structural borders read `var(--magpie-border)` with an `11%` Light / `12%` Dark foreground fallback; internal dividers step down to `6.5%` / `7%` (`--line-subtle`); editable field outlines mix `--muted` at `58%` Light / `56%` Dark (`--input-line`) and deepen on hover (`46%` / `42%` foreground).
- **Inverted Toast Surface** (`toast-obsidian`, `toast-cloud`): High-contrast inverted floating feedback (`#181b22` bg / `#f8f9fb` fg / `#2c313d` border in Light; `#eef0f4` bg / `#131518` fg / `#d5d9e2` border in Dark).

### Named Rules
**The Host-Token Inheritance Rule.** Every canvas, ink, muted copy, border, and accent role reads Magpie's `--magpie-*` custom properties first and falls back to calibrated cool-neutral and cobalt hex values; secondary surfaces, hover fills, and hairlines derive live via `color-mix(in oklab, ...)` so host theme switches never break surface cohesion.

**The Semantic Restraint Rule.** The host cobalt accent is reserved for primary commitment actions, active focus rings, selected controls, and the inline brand mark; emerald, amber, and carmine appear exclusively as state signals (live injection, unsaved or paused warning, destructive action or error) and never as decorative chrome.

## Typography

**UI & Body Font:** `var(--magpie-font, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)`
**Label/Mono Font:** `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`

**Character:** Crisp, platform-native sans-serif typography tuned for mixed Chinese and Latin technical UI copy, with tight negative tracking on section headlines and generous `1.75` leading inside the natural-language prompt writing canvas. No decorative display scale is used; hierarchy relies on restrained size steps (`11.5px` to `22px`) and semibold weights (`550` to `680`).

### Hierarchy
- **Headline** (`680`, `22px` desktop / `20px` mobile, `1.25` line-height, `-0.025em` tracking): Active scope title (`#scopeTitle`) directly above the workbench, balanced with `text-wrap: balance` and `overflow-wrap: anywhere` for long model IDs.
- **Section Title** (`660`, `20px`, `1.25` line-height, `-0.02em` tracking): Secondary tab view headings (`生效预览`, `JSON 编辑器`); dialog headings step down to `17px` / `650` (`16.5px` in the fullscreen prompt dialog).
- **App Title** (`620`, `16.5px` desktop / `16px` mobile / `15.5px` at `≤380px`, `1.25` line-height, `-0.015em` tracking): Sticky topbar plugin title paired with the `30px` inline brand mark.
- **Prompt Body** (`400`, `15px` inline / `16px` mobile and fullscreen, `1.75` inline / `1.8` fullscreen line-height): Authoring surface for natural-language system prompts (`#prompt`, `#promptFullscreen`, and `.effective-prompt` at `14.5px / 1.75`), with `white-space: pre-wrap`, `overflow-wrap: break-word`, and `tab-size: 2`.
- **Body** (`400`, `14.5px`, `1.5` line-height): Root document baseline; setting rows, notices, dialog paragraphs, and select fields run at `13px–13.5px` (`16px` for inputs, selects, and textareas on `≤600px` viewports to prevent mobile browser focus zoom).
- **Control** (`500–600`, `12.5px–13px`, `1.2` line-height): Action buttons (`550` default, `600` primary/accent-soft/danger-solid), segmented tabs (`500` idle, `600` active), and disclosure headers (`13px / 600`).
- **Label** (`600`, `12px–12.5px`, `1.4` line-height): Field labels (`作用渠道`, `模型范围`), section headers (`系统提示词`, `注入方式`), scope badges (`11.5px / 600`), and muted helper text (`12px`).
- **Monospace Label & Code** (`500` at `11px–11.5px` with `font-variant-numeric: tabular-nums` for counters, `<kbd>`, commit hashes, and reference dates; `400` at `12.5px–13px`, `1.7–1.75` line-height for `#jsonEditor`, `<pre>` payloads, and `#copyText` / `#referenceUrl`).

### Named Rules
**The Natural-Language Prompt Rule.** System prompts are authored as natural-language prose in the host sans-serif face (`15px / 1.75` inline, `16px / 1.8` fullscreen) with soft wrapping and zero line-number gutters; monospace is strictly scoped to tabular counters, commit hashes, keyboard hints, URLs, and raw JSON or payload blocks.

**The Zero-External-Asset Rule.** No remote web fonts, icon fonts, or external images may be loaded under strict offline CSP (`img-src 'self'`); typography relies exclusively on `--magpie-font` and platform system stacks, and every icon is a uniform inline stroke SVG (`1.7px` UI stroke, `1.9px` brand mark).

## Layout

The page occupies a single centered `920px` max-width column (`min-height: 100dvh`) resting directly on `--bg` with no outer card shell or left sidebar tree. Two sticky bands anchor the top: `.topbar` (`min-height: 64px` desktop, `56px` mobile, `z-index: 6`) and `.page-nav` (`z-index: 5`, positioned at `top: var(--topbar-height, 64px)`). A `ResizeObserver` measures both sticky bands and writes `--topbar-height` and `--sticky-height` to `:root`, driving `scroll-padding-block-start: calc(var(--sticky-height, 114px) + 14px)` so keyboard jumps and focus targets are never occluded—even when an inline `#saveError` alert expands the topbar height.

Inside `.page-content`, the Scope Control Card includes the channel/model pickers and a directly visible Configured Channels list, followed by the Prompt Workbench with `22px` separation (`10px` mobile), one More Settings disclosure (`16px` margin), and the footer (`28px` margin). The configured list is a filtered view of existing rules, not a second scope tree: each row opens that channel default using the same draft-preserving scope action. Repeated all-scope pills, visible scope headings, and live-state badges remain removed. More Settings groups injection behavior, Agent filtering, remove-rule action, and references. Horizontal gutters remain `32px` desktop, `20px` tablet, `14px` mobile, and `10px` at `≤380px`.

Responsive adaptation prioritizes first-viewport prompt reachability and touch ergonomics:
- **`≤850px` (Tablet):** Gutters narrow to `20px`; `<kbd>⌘S</kbd>` shortcut chips hide inside header buttons.
- **`≤720px` (Compact Nav):** `.page-tabs` stretches to `100%` width with equal `flex: 1 1 0` segments.
- **`≤600px` (Mobile):** The preview badge hides; rule selection and preset action stack. Configured channels become one column; two short entries keep the initial prompt within `560px`. Long lists scroll within `176px` rather than indefinitely displacing the editor. Inputs and textareas stay `16px`, touch controls at least `44px`, and the fullscreen editor follows `window.visualViewport` with safe-area insets.
- **`≤380px` (Narrow):** `.brand-mark` hides and gutters tighten to `10px`.

### Named Rules
**The Single-Column Continuity Rule.** Configuration, Preview, and JSON views share one centered `920px` column and a single top Scope Control Card; navigation stays flat with no left sidebar tree, and mobile layouts stack controls vertically while preserving full prompt editor width.

## Elevation & Depth

This system uses **tonal layering first** and restrained ambient elevation second. Resting page regions sit flush on the host canvas (`--bg`) and separate through subtle OKLab neutral tinting (`--surface`) and `1px` hairlines (`--line`, `--line-subtle`) rather than drop shadows. Ambient shadows appear strictly to lift tactile active controls, inline drawers, floating top-layer toasts, and modal dialogs above the canvas.

### Shadow Vocabulary
- **Tactile Rest / Active Pill** (`--shadow-sm`: `0 1px 2px rgb(15 23 42 / 6%)` light / `0 1px 2px rgb(0 0 0 / 28%)` dark): Applied to enabled `.primary` buttons, active `.page-tab[aria-selected="true"]` pills, active `.segmented button[aria-pressed="true"]` segments, and expanded `.inline-panel` add drawers.
- **Floating Feedback** (`--shadow-md`: `0 6px 18px rgb(15 23 42 / 10%), 0 1px 3px rgb(15 23 42 / 6%)` light / `0 8px 22px rgb(0 0 0 / 40%), 0 1px 3px rgb(0 0 0 / 28%)` dark): Applied to the top-layer `#toast` (`popover="manual"`) and focused `.skip-link`.
- **Modal Overlay** (`--shadow-dialog`: `0 14px 28px rgb(15 23 42 / 16%), 0 2px 6px rgb(15 23 42 / 7%)` light / `0 16px 32px rgb(0 0 0 / 50%), 0 2px 8px rgb(0 0 0 / 32%)` dark): Applied to native `<dialog>` elements paired with `backdrop-filter: blur(2px)` over `--backdrop` (`rgb(15 23 42 / 34%)` light / `rgb(0 0 0 / 56%)` dark).
- **Focus Halo** (`0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent)` on form controls; `16%` on `.prompt-shell:focus-within`; `18%` `--danger` on invalid `#jsonEditor`): Soft accent ring paired with border promotion to `--accent`, complementing the global `2px solid var(--accent)` `:focus-visible` outline (`2px` offset).

**Motion Grammar:** Controls transition color, border, and fill in `140ms ease` with a `1px` downward press (`120ms ease`) on standard buttons. Scope changes play a crisp `190ms cubic-bezier(.16, 1, .3, 1)` settle (`4px` upward travel from `0.72` opacity). Switch thumbs glide over `180ms cubic-bezier(.2, .8, .2, 1)`. Native `<dialog>` overlays enter and exit in `180ms` via `@starting-style` and `transition-behavior: allow-discrete` (`6px` vertical + `0.985` scale settle). All animations and transitions disable cleanly under `@media (prefers-reduced-motion: reduce)`.

### Named Rules
**The Tonal-First Depth Rule.** Resting page modules separate through OKLab neutral surface tinting (`--surface`) and `1px` hairline borders (`--line`), not drop shadows; shadows appear only on active segmented pills, primary commit buttons, inline drawers, toasts, and modal dialogs.

## Shapes

The form language follows a tight concentric radius ladder (`6px` -> `8px` -> `10px` -> `12px`, plus `999px` full pills) so nested controls sit harmoniously inside their containers without visual mushiness or razor-sharp brutality:
- **Small (`6px`, `--radius-sm`):** Compact selects inside toolbars, active segmented tab pills inside `8px` trays, inline text-danger buttons, and payload toggle buttons.
- **Medium (`8px`, `--radius-md`):** Standard buttons, icon buttons, text inputs, default selects, segmented tab and control trays, inline add drawers, notice banners, and Agent filter tiles.
- **Large (`10px`, `--radius-lg`):** Structural containers—Scope Control Card, docked Prompt Workbench, grouped Injection Settings rule list, Disclosure Cards, preview surface, and JSON editor.
- **Dialog (`12px`, `--radius-dialog`):** Floating native `<dialog>` surfaces (flattening to `0px` on edge-to-edge mobile fullscreen editor).
- **Full Pill (`999px`):** Status pills (`.nav-effective`), scope badges, unsaved `.dirty-mark` pills, `.preview-badge`, scope shortcut pills, switch tracks, and circular `.info-button` triggers.

**Docked Seam Geometry:** The Prompt Workbench fuses up to three stacked bands into a single `10px`-rounded frame: `.spec-meta-bar` rounds top corners only (`10px 10px 0 0`, no bottom border), the optional `.preset-source` provenance ribbon sits flush in the middle (`0px` radius, `1px` top subtle rule), and `.prompt-shell` closes the module with bottom corners only (`0 0 10px 10px`).

**Stroke & High-Contrast Geometry:** Every structural stroke is `1px solid`, and every inline icon uses `16px × 16px` (`15px` for select chevrons and info icons) with `stroke-width: 1.7`, round linecaps, round linejoins, and `fill: none`. The inline brand mark uses a `30px` container (`rx="8"`) with `1.9px` foreground bracket strokes. Under `@media (forced-colors: active)`, selected tabs, scope pills, segmented buttons, and checked Agent choices switch to `2px solid Highlight` borders and switch tracks gain a `1px solid ButtonText` outline.

## Components

Controls feel crisp, low-glare, and immediately legible in both Light and Dark Magpie windows, relying on native HTML semantics rather than custom ARIA shims.

### Buttons
Tactile native buttons (`min-height: 36px` desktop, `44px` mobile/coarse pointer, `13px / 550`, `8px` radius, `6px 14px` padding) with six clear hierarchy variants:
- **Primary (`.primary`):** Solid `--accent` fill, `--on-accent` text, `600` weight, `--shadow-sm`, optional embedded `<kbd>⌘S</kbd>` chip (`4px` radius, translucent scrim). Hover darkens (Light) or lightens (Dark) via `--accent-hover`; disabled state flattens to `--disabled-bg` / `--disabled-text` with zero shadow rather than fading opacity.
- **Accent-Soft (`.accent-soft-btn`):** `--accent-soft` fill, `--accent-border`, `--accent-ink` `600` text for scoped draft confirmations (`添加渠道`, `应用到草稿`, `复制链接`); hover intensifies tint to `14%` accent and promotes border to `--accent`.
- **Secondary (`.secondary-btn`):** `--surface-elevated` fill, `1px` `--line` border, `--text-secondary` text; hover shifts to `--soft` fill, `--input-line` border, and `--text`.
- **Quiet (`.quiet`):** Transparent border and fill at rest (`重新加载`, `取消`); reveals `--soft` pill-like surface on hover.
- **Destructive (`.text-danger` / `.danger-solid`):** Quiet carmine text (`12.5px`, `6px` radius) reveals `--danger-soft` + `--danger-border` on hover for inline removal; solid `--danger` fill (`--on-danger` text) is reserved for modal confirmation buttons.
- **Icon & Info Triggers (`.icon-button`, `.info-button`):** `38px × 38px` bordered square (`8px` radius) for add/refresh/expand controls (with `850ms` spin keyframe during catalog refresh; `.expand-button` stays `44px × 44px` borderless inside the prompt header); `28px × 28px` circular ghost `.info-button` (`44px` on touch/mobile).

### Navigation & Segmented Controls
Flat, tactile pill-in-tray navigation that keeps view switching anchored directly under the sticky topbar:
- **Segmented Page Tabs (`.page-tabs` / `.page-tab`):** `3px`-padded `--surface` tray (`8px` radius, `1px` `--line`) holding `配置`, `预览`, and `JSON` buttons (`31px` desktop / `44px` mobile, `6px` radius). Selected tab lifts onto `--bg` with `--line` border, `600` weight, and `--shadow-sm`. An inline amber `.dirty-mark` pill (`未保存`) sits inside the Configuration tab whenever draft state diverges from saved state.
- **Position Segmented Control (`.segmented`):** Compact `29px`-tall two-option toggle (`追加在后` / `插入在前`) in a `--soft` tray (`8px` radius), mirroring the active white pill elevation of page tabs.

### Inputs, Selects & Toggles
Clean, native form elements with custom inline vector affordances and unmistakable focus rings:
- **Custom-Chevron Native Select (`.select-wrap` / `.select-compact`):** Strips platform arrow chrome (`appearance: none`) and overlays a pointer-events-none `15px` inline SVG chevron at `right: 10px`. Default selects sit at `38px` height (`8px` radius, `13.5px`) inside the Scope Control Card; compact selects sit at `34px` (`6px` radius, `13px`) inside the workbench bar and preview bar.
- **Text & URL Inputs:** `38px` min-height (`44px` / `16px` mobile), `8px` radius, `--input-line` stroke, `--accent` caret, shifting to `--accent` border plus `3px` soft accent halo on focus.
- **Native Switch Toggle (`.switch`):** Visually hidden native `<input type="checkbox" role="switch">` over a `38px × 22px` `999px` track (`--input-line` off, `--switch-on` on) with a `16px` white circular thumb gliding `16px` right over `180ms`. Hit target stays `42px × 36px` desktop and `44px × 44px` mobile/coarse.

### Chips & Badges
Compact status signifiers that avoid visual bloat:
- **Preview Source (`.scope-badge`) & Counter Pill (`.counter-pill`):** A compact pill identifies the rule source in Preview; tabular counters remain in prompt headers. No scope-tier pill repeats the selected channel/model in Configuration.

### Cards & Containers
Grouped tonal containers built from `--surface` wells and `1px` `--line` hairlines:
- **Scope Control Card (`.scope-panel`):** `10px` radius, `15px 16px` padding, responsive auto-fit channel/model controls and add drawers. Below a subtle divider, “已配置渠道” lists only channels with known local configuration fields or configured child model rules. Empty inherited and extension-only entries are excluded; disabled rules are retained. Flat native buttons use two desktop columns, one mobile column, at least `52px` height, wrapping names and a `176px` scroll cap. Text gives local mode/model count and an unsaved marker; current channel uses `aria-current`, accent tint and a check icon. Inset focus outline avoids clipping; updates preserve focus and internal scroll. Clicking a channel resets to channel-default scope, retains Preview, guards unapplied JSON and never writes configuration.
- **Docked Prompt Workbench (`.workbench`):** Compact rule selector plus optional “从工具预设开始…” action, provenance ribbon, and prompt canvas. Inherited prompt content stays read-only with final-source text, Edit Source and Customize actions, and an available read-only fullscreen viewer. The existing host theme, soft wrapping, focus treatment, and 44px fullscreen trigger remain.
- **Injection Settings (`.rule-list`):** Flat rows inside More Settings, separated by a subtle line. The position row appears only when Override is enabled; toggling it never clears the saved position. The switch decoration does not intercept pointer events.
- **More Settings (`#advanced`):** One native disclosure with the resolved injection behavior and Agent count in its summary. Its disabled fieldset follows inherited/off scope state, while rule removal and nested project references remain reachable. Project References uses a flat divider instead of another framed card. All Agent choices retain `44px` touch targets.

### Request outcome and save boundary
- Preview shows the actual system prompt after applying the shared injection code to the example request. The status names Added, Appended, or Skipped with a reason, and labels unsaved drafts. Rule content is separate; field-level provenance never conflates a model Agent override with the prompt source.
- With override off, the summary explicitly says “仅在请求无系统提示词时添加”; the switch has a short always-visible explanation, usable without hover.
- Save always commits the whole draft. The primary label includes the number of changed scopes; a separate review action opens a native dialog with per-scope saved/draft comparison and explicit undo confirmation. Unapplied JSON is identified and only inspected; invalid JSON blocks save. Restoring parent scope fields retains child model drafts.
- Presets are an optional native dialog: searchable tool list, then at most two content types with purpose, source and excerpt. Only Fill changes the current scope; replacement confirmation, variable caveats, immutable verbatim assets and editing freedom remain.
- **Notices & Alerts (`.save-error`, `.notice`, `.policy-notice`, `.legacy-notice`):** `8px`-rounded semantic soft banners (`danger-soft` or `warning-soft`) with inline alert icon, message, and bordered recovery button (`重试保存`, `重新连接`, `前往全局`).

### Overlays & Feedback
Browser-native top-layer primitives with zero custom z-index fights:
- **Native Modal Dialogs (`<dialog>`):** `12px`-rounded `--bg` surfaces (`max-width: 440px` confirm/reference, `680px` manual copy fallback, `900px × 760px` desktop / full `visualViewport` mobile `.prompt-dialog`) with `overscroll-behavior: contain` and `@starting-style` transitions.
- **Top-Layer Toast (`#toast`):** Uses `popover="manual"` so status confirmations (`4000ms` auto-dismiss) always render above open `<dialog>` modals at `top: 12px`, centered with inverted obsidian/cloud contrast and `--shadow-md`.

## Do's and Don'ts

### Do:
- **Do** inherit Magpie host tokens (`--magpie-bg`, `--magpie-fg`, `--magpie-muted`, `--magpie-border`, `--magpie-accent`, `--magpie-font`) with cool-neutral and cobalt fallbacks, deriving secondary surfaces and borders via `color-mix(in oklab, ...)`.
- **Do** keep Configuration, Preview, and JSON inside the single `920px` centered column under one shared Scope Control Card, following **The Single-Column Continuity Rule**.
- **Do** keep system prompts in the host sans-serif face (`15px / 1.75` inline, `16px / 1.8` fullscreen) with soft line wrapping, reserving monospace strictly for tabular counters, commit hashes, keyboard shortcuts, URLs, and raw JSON/payloads.
- **Do** rely on native HTML primitives (`<dialog>`, `<details>`, `popover="manual"`, `role="switch"`, `<select>`) paired with uniform `1.7px`-stroke inline SVGs and `44px` touch targets on `≤600px` and coarse-pointer screens.
- **Do** preserve persistent inline error banners (`#saveError`, `#connectionError`, `#globalPauseStatus`) with explicit recovery actions rather than replacing failures with auto-dismissing toasts.
- **Do** keep `scroll-padding-block-start` dynamically synced to the combined sticky topbar and tab-bar height (`--sticky-height`) and respect both `prefers-reduced-motion: reduce` and `forced-colors: active`.

### Don't:
- **Don't** load external web fonts, icon packs, CDN stylesheets, or remote images; every visual asset must remain offline-safe under `img-src 'self'`.
- **Don't** reintroduce warm-beige stationery tints, retired forest-green brand tokens, heavy editorial framing borders, or drop shadows on resting page containers.
- **Don't** add promotional hero banners, dashboard KPI widgets, kickers/eyebrows, or code-editor line-number chrome to the natural-language prompt surface.
- **Don't** introduce a left sidebar tree or split scope selection across multiple competing navigation controls; the top Scope Control Card is the single scope entry point.
- **Don't** drop mobile inputs, selects, or textareas below `16px` or interactive touch controls below `44px` on narrow or coarse-pointer devices.
- **Don't** use raw Unicode arrows or emoji as UI icons in place of uniform inline stroke SVGs (only `<kbd>⌘S</kbd>` uses native shortcut notation).
