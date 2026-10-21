---
name: TUI Terminal Suite
colors:
  surface: '#111318'
  surface-dim: '#111318'
  surface-bright: '#37393e'
  surface-container-lowest: '#0c0e12'
  surface-container-low: '#1a1c20'
  surface-container: '#1e2024'
  surface-container-high: '#282a2e'
  surface-container-highest: '#333539'
  on-surface: '#e2e2e8'
  on-surface-variant: '#bdcab8'
  inverse-surface: '#e2e2e8'
  inverse-on-surface: '#2f3035'
  outline: '#879484'
  outline-variant: '#3e4a3c'
  surface-tint: '#67df70'
  primary: '#67df70'
  on-primary: '#00390d'
  primary-container: '#3fb950'
  on-primary-container: '#004311'
  inverse-primary: '#006e21'
  secondary: '#a2c9ff'
  on-secondary: '#00315c'
  secondary-container: '#0071c7'
  on-secondary-container: '#f0f4ff'
  tertiary: '#d8baff'
  on-tertiary: '#430882'
  tertiary-container: '#bb8bfe'
  on-tertiary-container: '#4c188b'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#83fc89'
  primary-fixed-dim: '#67df70'
  on-primary-fixed: '#002105'
  on-primary-fixed-variant: '#005317'
  secondary-fixed: '#d3e4ff'
  secondary-fixed-dim: '#a2c9ff'
  on-secondary-fixed: '#001c38'
  on-secondary-fixed-variant: '#004882'
  tertiary-fixed: '#eddcff'
  tertiary-fixed-dim: '#d8baff'
  on-tertiary-fixed: '#290055'
  on-tertiary-fixed-variant: '#5b2b9a'
  background: '#111318'
  on-background: '#e2e2e8'
  surface-variant: '#333539'
typography:
  headline-lg:
    fontFamily: JetBrains Mono
    fontSize: 1.75rem
    fontWeight: '700'
    lineHeight: 2.25rem
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: JetBrains Mono
    fontSize: 1.375rem
    fontWeight: '700'
    lineHeight: 1.75rem
    letterSpacing: -0.01em
  headline-md:
    fontFamily: JetBrains Mono
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: 1.625rem
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: JetBrains Mono
    fontSize: 1rem
    fontWeight: '600'
    lineHeight: 1.375rem
    letterSpacing: 0em
  body-lg:
    fontFamily: JetBrains Mono
    fontSize: 0.9375rem
    fontWeight: '400'
    lineHeight: 1.5rem
    letterSpacing: 0em
  body-md:
    fontFamily: JetBrains Mono
    fontSize: 0.8125rem
    fontWeight: '400'
    lineHeight: 1.375rem
    letterSpacing: 0em
  body-sm:
    fontFamily: JetBrains Mono
    fontSize: 0.75rem
    fontWeight: '400'
    lineHeight: 1.125rem
    letterSpacing: 0.01em
  label-lg:
    fontFamily: JetBrains Mono
    fontSize: 0.8125rem
    fontWeight: '600'
    lineHeight: 1rem
    letterSpacing: 0.05em
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 0.75rem
    fontWeight: '600'
    lineHeight: 0.875rem
    letterSpacing: 0.06em
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 0.6875rem
    fontWeight: '600'
    lineHeight: 0.75rem
    letterSpacing: 0.08em
spacing:
  gutter: 0.5rem
  gutter-mobile: 0.25rem
  margin: 0.75rem
  margin-mobile: 0.5rem
  space-xs: 0.25rem
  space-sm: 0.375rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.5rem
---

## Brand & Style

This design system targets developers, terminal power-users, and infrastructure engineers who live inside modal editors and command-line interfaces. The emotional experience balances raw terminal speed with modern application fluidity: immediate response times, keyboard-driven navigation, zero visual fluff, and tactile spatial clarity.

The visual style merges **TUI Brutalism** with **Modern CLI Precision**:
- High-density information display using crisp single-pixel rules and box-drawing aesthetics.
- Strict monospaced hierarchy inspired by modern terminal emulators (Ghostty, Alacritty) and statusline frameworks (Lualine).
- Deep contrast ratios engineered for prolonged coding sprints in low-light environments.
- Modal state signaling (Normal, Insert, Visual, Command) directly integrated into structural frame borders, statuslines, and focus rings.

## Colors

The palette derives from deep OLED darks contrasted against phosphor terminal accents. 

### Palette Tokens
- **Canvas Base (`#0a0c10`)**: The deepest background layer, reserved for the root terminal viewport.
- **Surface Level 1 (`#0f141c`)**: Sidebars, file trees, and peripheral toolpanels.
- **Surface Level 2 (`#161b22`)**: Active buffers, modals, fuzzy command palettes, and floating popovers.
- **Border Default (`#21262d`)**: Inactive pane dividers, structural frames, and table grids.
- **Border Active (`#30363d`)**: Focused pane separators, modal borders, and command line dividers.
- **Primary / Green Phosphor (`#3fb950` / `#2ea043`)**: `-- NORMAL --` mode indicators, diff additions, Git status clean, success feedback.
- **Secondary / Cyan Terminal (`#58a6ff`)**: Focus highlights, active selections, links, command prompt prefixes (`:`).
- **Tertiary / Magenta (`#bc8cff`)**: `-- VISUAL --` mode indicators, keyword operators, structural syntax tokens.
- **Amber Accent (`#d29922`)**: `-- INSERT --` mode indicator, unsaved modifications, warnings, line numbers on focus.
- **Red Signal (`#f85149`)**: Errors, lint diagnostics, destructive actions, `-- REPLACE --` mode.
- **Text Primary (`#e6edf3`)**: Primary code/content tokens.
- **Text Secondary (`#8b949e`)**: Comments, unselected files, inactive pane contents.
- **Text Muted (`#484f58`)**: Inactive line numbers, folded code indicators, empty buffer tildes (`~`).

## Typography

Typography relies entirely on `JetBrains Mono` across all structural, content, and interface roles to maintain strict grid alignment and character-cell metrics.

- **Monospaced Grid Alignment**: Ensure line heights and glyph bounds snap to predictable vertical character cells.
- **Tabular Numerics**: Numbers, timestamps, and column indices naturally align without proportional jitter.
- **Ligature Policy**: Ligatures are enabled for programming symbols (`->`, `!=`, `===`), but disabled for mode badges and keyboard shortcuts to retain discrete character clarity.

## Layout & Spacing

The layout is built upon a non-overlapping tiling window paradigm (resembling Neovim split panes and tmux sessions). 

### Layout Model
- **Tiling Pane Architecture**: Canvas area divides horizontally and vertically into discrete panes. Panes are separated by a 1px solid rule using `#21262d` (or `#30363d` for the active focus).
- **Zero Gutter Collisions**: Panes touch border-to-border; interior padding (`space-sm` or `space-md`) ensures content never clips edge dividers.
- **Command Line & Statusline Anchor**: The bottom-most row of any frame contains the global statusline and CLI input prompt, permanently fixed to a single character row height.

### Breakpoints & Adaptive Reflow
- **Desktop (>= 1024px)**: Full multi-pane splits (sidebar, main buffer, secondary inspection pane, terminal drawer).
- **Tablet (768px - 1023px)**: Two-pane maximum. Collapses peripheral sidebars into modal drawers triggered by shortcuts (e.g., `<Space>e`).
- **Mobile (< 768px)**: Single-pane stack. Statusline condenses to mode tag and file name. Splits transform into tabbed buffers with a top breadcrumb strip.

## Elevation & Depth

This system intentionally rejects ambient blur and drop shadows in favor of **Tonal Layering** and **High-Contrast Borders**:

- **Pane Depth**: Background tones denote hierarchy. Base desktop sits at `#0a0c10`, resting panels at `#0f141c`, and foreground buffers at `#161b22`.
- **Active Focus**: Indicated not by elevation, but by an immediate shift of the 1px bounding border to the active accent color (`#58a6ff` or current modal color).
- **Overlays & Command Palettes**: Centered modal dialogs (Raycast-style palettes) sit on `#161b22` surrounded by a rigid 1px border (`#30363d`) and an optional backdrop mask with 60% opacity (`#00000099`). 
- **Z-Index Layering**:
  - `Base (0)`: Inactive tiled panes and splits.
  - `Active Pane (10)`: Focused buffer pane with highlighted border.
  - `Status / Floats (20)`: Lualine status bar, floating cursor diagnostics, autocomplete dropdowns.
  - `Modals / CLI Palette (30)`: Command palette, quick-open picker, floating notifications.

## Shapes

The design system enforces a sharp geometric radius (`0px`) throughout all components:

- **Sharp Geometry (`0px`)**: Bounding frames, buttons, command line inputs, popovers, and code blocks maintain sharp 90-degree corners to preserve the raw TUI terminal feel.
- **Micro Radii Exception**: If rendering within modern OS window containers (e.g., native macOS/Windows frames), outer application edges conform to OS standards, while internal UI elements remain strictly sharp.

## Components

### Mode Indicator & Statusline (Lualine Pattern)
- Composed of segmented rectangular pill blocks rendered end-to-end.
- **Normal Mode**: Block background `#3fb950`, foreground `#0a0c10`, bold uppercase text: `-- NORMAL --`.
- **Insert Mode**: Block background `#d29922`, foreground `#0a0c10`, bold uppercase text: `-- INSERT --`.
- **Visual Mode**: Block background `#bc8cff`, foreground `#0a0c10`, bold uppercase text: `-- VISUAL --`.
- Trailing status blocks (Git branch, filename, encoding, cursor line/col `42:18`) use alternating surfaces (`#161b22` and `#0f141c`) with `#8b949e` typography.

### Command Bar & Search (CLI Bar)
- Positioned globally at the base or launched as a floating palette.
- Prefixed with an accent prompt symbol (e.g., `:`, `>`, or `~`) in `#58a6ff`.
- Sharp rectangular container with `#161b22` background and `#30363d` border.
- Real-time argument parsing with colorized syntax flags (`--force` in `#bc8cff`, string arguments in `#3fb950`).

### Keyboard Shortcut Badges (`<Kbd>`)
- Built for inline documentation and contextual tooltips.
- Background: `#0f141c`, border: 1px solid `#30363d`, text: `#e6edf3`.
- Compact padding (`0.125rem 0.375rem`), monospaced sizing, label-sm typography.
- Displays keys with terminal conventions: `<Space>`, `<CR>`, `<Esc>`, `Ctrl+P`, `:w`.

### Buttons
- **Primary Action**: Background `#3fb950`, text `#0a0c10`, font-weight `600`, sharp borders. Hover state shifts to `#2ea043`.
- **Secondary Action**: Background `#161b22`, border 1px solid `#30363d`, text `#e6edf3`. Hover state shifts border to `#58a6ff` with foreground highlight.
- **Ghost / TUI Action**: Transparent background with explicit bracket framing: `[ Enter ]` or `[ Cancel ]`.

### Lists & File Tree View
- High-density rows with `0.25rem` vertical padding.
- Selection indicator: Inverted highlight row (background `#21262d`) with a 2px left border accent in `#58a6ff`.
- Box-drawing glyphs (`│`, `├──`, `└──`) or minimal indentation rules for nested directory trees.
- Trailing status labels: modified indicators (`M` in `#d29922`), untracked (`?` in `#3fb950`), deleted (`D` in `#f85149`).

### Input Fields & Terminal Prompts
- Background `#0a0c10`, bottom border or full 1px border `#30363d`.
- Focus state: border turns to `#58a6ff` without outer glow.
- Cursor: Block cursor (`█`) that pulses or blinks at 1Hz in foreground color.

### Checkboxes & Radio Selection
- Terminal ASCII representation:
  - Unchecked: `[ ]`
  - Checked: `[x]` in `#3fb950`
  - Radio Unselected: `( )`
  - Radio Selected: `(*)` in `#58a6ff`
- Keyboard navigable with focus outline (`#58a6ff` outline offset by 1px).