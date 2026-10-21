---
name: Terminal Monolith
colors:
  surface: '#121316'
  surface-dim: '#121316'
  surface-bright: '#38393c'
  surface-container-lowest: '#0d0e11'
  surface-container-low: '#1b1b1f'
  surface-container: '#1f1f23'
  surface-container-high: '#292a2d'
  surface-container-highest: '#343538'
  on-surface: '#e3e2e6'
  on-surface-variant: '#bbcac1'
  inverse-surface: '#e3e2e6'
  inverse-on-surface: '#2f3034'
  outline: '#85948b'
  outline-variant: '#3c4a43'
  surface-tint: '#48dea9'
  primary: '#5df0ba'
  on-primary: '#003827'
  primary-container: '#38d39f'
  on-primary-container: '#00563d'
  inverse-primary: '#006c4e'
  secondary: '#bec7d2'
  on-secondary: '#29313a'
  secondary-container: '#414a53'
  on-secondary-container: '#b0b9c4'
  tertiary: '#ffcdaf'
  on-tertiary: '#512400'
  tertiary-container: '#ffa76b'
  on-tertiary-container: '#783a04'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#6afbc4'
  primary-fixed-dim: '#48dea9'
  on-primary-fixed: '#002115'
  on-primary-fixed-variant: '#00513a'
  secondary-fixed: '#dae3ee'
  secondary-fixed-dim: '#bec7d2'
  on-secondary-fixed: '#141c24'
  on-secondary-fixed-variant: '#3f4850'
  tertiary-fixed: '#ffdcc7'
  tertiary-fixed-dim: '#ffb787'
  on-tertiary-fixed: '#311300'
  on-tertiary-fixed-variant: '#723601'
  background: '#121316'
  on-background: '#e3e2e6'
  surface-variant: '#343538'
typography:
  headline-lg:
    fontFamily: JetBrains Mono
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: JetBrains Mono
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 22px
    letterSpacing: 0em
  headline-sm:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.02em
  body-lg:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
    letterSpacing: 0em
  body-md:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: 0em
  label-lg:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
    letterSpacing: 0.04em
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.04em
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.05em
spacing:
  gutter: 1rem
  gutter-sm: 0.5rem
  margin: 1rem
  margin-sm: 0.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.5rem
---

## Brand & Style

This design system embraces an ultra-minimalist, distraction-free modern Terminal User Interface (TUI) philosophy. Inspired by clean developer tool environments like Ghostty, Alacritty, and stripped-down Neovim setups, it replaces the noise of traditional TUIs—heavy ASCII boxes, excessive badge clusters, and diagnostic sprawl—with serene structure, rigorous whitespace, and uncompromising precision.

### Philosophy & Mood
- **Hyper-Focused & Quiet:** The interface acts as a silent substrate for deep work, eliminating visual friction and cognitive fatigue.
- **Architectural Rigor:** Form strictly follows content. Structure is maintained through clean typographic column alignments, 1px hairline rules, and subtle tonal shifts rather than decorative containers.
- **Restrained Utility:** Accent colors are never applied decoratively. Color communicates strictly execution state, direct keyboard focus, or cursor presence.

## Colors

The color palette is built around deep charcoal values, mid-tone slate neutrals, and a single precise muted phosphor accent (`#38d39f`). Visual hierarchy is achieved through text luminance steps rather than contrasting surface containers.

### Palette Roles
- **Canvas Base (`#121316`):** The default root viewport background, producing a deep, low-eye-strain backdrop.
- **Elevated Canvas / Panel Surface (`#16181d`):** Used sparingly for floating command pickers, popovers, or split regions requiring distinct grounding.
- **Subtle Hairline Borders (`#1e2025`):** Monolithic 1px boundary lines used between terminal splits, gutters, and status regions.
- **Primary Text (`#e6edf3`):** High-readability crisp light text reserved for primary file content, user input, and focused headers.
- **Secondary / Subdued Text (`#8b949e`):** The primary workhorse for labels, inactive panes, line numbers, and metadata.
- **Muted Accent (`#38d39f`):** Controlled phosphor green reserved exclusively for the active cursor, focused item indicator, and immediate interactive state.
- **Danger / Warning (`#e06c75` / `#d19a66`):** De-saturated functional signals; rendered strictly inline at 12px or 13px without loud background badges.

## Typography

The typographic system relies solely on **JetBrains Mono**. Monospaced consistency enforces character-grid alignment across all windows, prompts, and panels.

### Typographic Principles
- **No Scaled Heading Bloat:** Headings avoid oversized display scales, peaking at `18px`. Scale shifts are subtle and prioritize horizontal compactness.
- **Tracking & Case:** Use uppercase sparingly and strictly for `label-sm` status toggles or breadcrumbs, styled with relaxed tracking (`0.05em`).
- **Vertical Rhythm:** Line heights correlate directly to an explicit 4px / 8px baseline grid to ensure multiline terminal outputs remain aligned across horizontal splits.

## Layout & Spacing

Layout in this design system is driven by a rigid, terminal-split column and pane model rather than fluid web containers. 

### Spacing Philosophy
- **Restrained Density:** While information density is prioritized, panels breathe using disciplined padding (`space-sm` to `space-md`) inside buffers to prevent line crowding against split borders.
- **Hairline Dividers:** Panes and split windows are demarcated by 1px rules (`#1e2025`) or a clean `0.5rem` / `1rem` structural gutter with zero borders.
- **Breakpoints & Adaptation:**
  - **Mobile (<640px):** Single-pane fullscreen stack. Splits collapse into switchable tabs or a modal overlay. Statusline docks cleanly to the screen bottom with `margin-sm`.
  - **Desktop (>=640px):** Multi-pane split architecture (horizontal and vertical). Panes scale using proportional column fractions (e.g., 25% sidebar, 75% editor/output).

## Elevation & Depth

This system avoids ambient shadows, drop shadows, and 3D skeuomorphism entirely. Depth is conveyed strictly through **tonal separation** and **low-contrast hairlines**.

### Surface Hierarchy
1. **Level 0 (Base Canvas):** `#121316` — The foundational workspace across all inactive and active buffers.
2. **Level 1 (Separation Rules):** 1px border lines in `#1e2025` defining horizontal splits, statuslines, and file trees.
3. **Level 2 (Active/Floating Overlays):** `#16181d` — Dedicated for command palettes (FZF/Telescope-like pickers), autocompletion floating popups, and hover documentation. Floating layers employ a clean 1px border in `#2a2d35` without box shadows.
4. **Active Selection:** Rendered flat using `#1e2025` background shading accompanied by a 2px left stroke or text color switch to `#38d39f`.

## Shapes

In alignment with raw terminal aesthetics and monospaced purity, all shapes have a roundedness level of `0` (0px radius).

### Boundary Rules
- Every card, popover, dialog window, tag, and button uses right-angle, unrounded geometry (`border-radius: 0`).
- Interactive focus states maintain sharp, razor-thin outlines or block highlights, respecting the terminal cell geometry.

## Components

### Buttons & Actions
- **Structure:** Zero-radius buttons with no background by default; framed purely by a 1px `#1e2025` border or bracket syntax (`[ action ]`).
- **States:** Hover transforms the border to `#8b949e`. Focused/Active swaps the background to `#1e2025` with primary text illuminated in `#38d39f`.

### Text Inputs & Prompts
- **Structure:** Minimal single-line prompts introduced with a quiet glyph (`›` or `$`).
- **Cursor:** A sharp rectangular block or thin bar tinted in `#38d39f`.
- **Field Base:** Flush with canvas or underpinned by a 1px baseline rule. No heavy inset boxes.

### List Items & Navigation
- **Structure:** High-density, single-line items. Line height pinned to `20px` or `22px`.
- **Active State:** Selected rows do not use loud saturated pills. They receive an unobtrusive `#1e2025` background fill and an optional single-character glyph prefix (`>` or `•`) colored in `#38d39f`.
- **Secondary Metadata:** Aligned to the right margin in `#8b949e`.

### Checkboxes & Radio Selectors
- **Syntax:** Authentic terminal bracket notation: `[ ]` for unchecked, `[x]` for checked, with the `x` highlighted in `#38d39f`.
- **Radio Buttons:** Rendered as `( )` and `(*)`.

### Cards & Grouping Containers
- **Elimination of Containers:** Traditional cards are discouraged. Group related information with generous vertical breathing room (`space-lg`) and minimal 1px dividing rules rather than isolated boxed containers.
- **Floating Modals / Command Pickers:** Rendered as floating terminal windows over Level 0 canvas with a `#16181d` fill and a single 1px outline in `#2a2d35`.

### Statuslines & Breadcrumbs
- **Structure:** Anchored 24px bar along the window bottom or panel boundary.
- **Content:** Minimal tokenized indicators: active mode (e.g., `NORMAL` in `#38d39f`), current file path in `#e6edf3`, followed by branch and cursor position (`LN 42, COL 12`) in `#8b949e`.