# term:journal

A quiet, keyboard-first journal for plain Markdown files. Pick a folder on your
disk and write. There is no backend, no account, and no database — every entry
stays a normal `.md` file that you can read, search, back up, or commit to Git.

Built with React, Vite, Tailwind CSS, CodeMirror 6, and the File System Access
API.

## Features

- **Local-first** — reads and writes directly to a folder you choose
- **Daily notes** — YAML frontmatter, tasks, journal prose, and streak check-ins
- **Calendar** — browse entries, inspect tasks and word counts, open any day
- **Markdown tasks** — toggle, add, and delete tasks without leaving the file
- **Custom streaks** — define repeatable practices, check in daily, review
  GitHub-style heatmaps
- **Vim editor** — full motions on desktop, a blue block cursor in normal mode,
  and a red block cursor in insert mode
- **Keyboard-first shell** — pane switching, fuzzy finder, command palette,
  calendar navigation, and task controls
- **Responsive** — three panes on desktop, a bottom task panel on tablet, a
  drawer and touch controls on mobile
- **Portable vault** — `daily/`, `projects/`, `archive/`, and a single streak
  configuration file

## Requirements

Direct folder access requires a Chromium-based browser that exposes the File
System Access API:

- Chrome, Edge, Chromium, or another Chromium-based desktop browser (recommended)
- Chromium-based browsers on other platforms where the API is available

Firefox, Safari, and iOS browsers do not expose the File System Access API.
They are shown a compatibility gate instead of a fallback store. Local file
access requires a secure context: `http://localhost` during development or
HTTPS in production.

## Getting started

```bash
npm install
npm run dev
```

Open the printed URL in Chrome or Edge. On first launch, select an empty or
existing folder. Empty folders get this structure automatically:

```text
your-vault/
├── daily/
├── projects/
├── archive/
└── _journal/
    └── streaks.md
```

The directory handle is remembered in IndexedDB, but browsers require a fresh
user gesture after a restart. Use **Reconnect folder** when prompted. Permission
is scoped to the selected directory.

### Production build

```bash
npm run build
npm run preview
```

The static output is written to `dist/`.

## Keyboard

Press `?` inside the app for the full reference. `Ctrl` shortcuts also work
with `Cmd` on macOS. Vim is enabled at 1024px and wider on fine-pointer devices,
and disabled on touch or coarse-pointer devices.

### Global

| Keys | Action |
| --- | --- |
| `Ctrl/Cmd+P` | Fuzzy-find a note |
| `Ctrl/Cmd+Shift+P` | Command palette |
| `Ctrl/Cmd+S` | Save immediately |
| `/` | Find a note |
| `:` | Command palette |
| `Tab` / `Shift+Tab` | Focus next / previous pane |
| `1` / `2` / `3` | Journal / calendar / streaks |
| `g d`, `g c`, `g s` | Go to journal, calendar, streaks |
| `Space n`, `Space N` | New note, new folder |
| `Space d` | Open today |
| `Space w` | Save |
| `Space r` | Rescan the vault |
| `Space p` | Cycle source / split / preview |
| `Space e` | Focus explorer |
| `?` | Keyboard reference |

### Explorer

| Keys | Action |
| --- | --- |
| `j` / `k` | Move down / up |
| `h` / `l` | Collapse / expand folders, open notes |
| `Enter` | Open or toggle |
| `g g` / `G` | First / last item |
| `n` / `N` | New note / folder in the selected folder |
| `r` | Refresh the tree |

### Editor

The editor uses CodeMirror Vim motions: `i`, `a`, `o`, `Esc`, `h j k l`, `w b e`,
`d w`, `u`, `Ctrl+R`, `/` for buffer search, and the usual Vim operators.
Additional bindings:

| Keys | Action |
| --- | --- |
| `:w`, `:wq` | Write the note to disk |
| `Ctrl/Cmd+S` | Write the note to disk |
| `Tab` / `Shift+Tab` | Move to the next / previous pane |

### Tasks

| Keys | Action |
| --- | --- |
| `j` / `k` | Select task |
| `x`, `Enter` | Toggle task |
| `a` | Add task |
| `d d` | Delete selected task |
| `g g` / `G` | First / last task |

### Calendar

| Keys | Action |
| --- | --- |
| `h` / `l` | Previous / next day |
| `j` / `k` | Previous / next week |
| `Enter` | Open the selected daily note |
| `t` | Jump to today |
| `[` / `]` | Previous / next month |

### Streaks

| Keys | Action |
| --- | --- |
| `j` / `k` | Select streak |
| `n` | New streak |
| `t` | Open today |
| `d d` | Delete selected streak |
| `g g` / `G` | First / last streak |

## Vault format

Daily notes live at `daily/YYYY-MM-DD.md`:

```markdown
---
date: 2026-10-22
type: daily
---

# Thursday, 22 October 2026

## Tasks

- [x] Read the design references
- [ ] Write the release notes

## Journal

A quiet hour with the editor, then a walk before lunch.

## Streaks

- [x] Exercise
- [ ] Reading
```

- Tasks are ordinary Markdown checkboxes under a heading containing “Tasks”.
- Journal prose can use any Markdown supported by the preview, including GFM
  tables, task lists, and code blocks.
- Streak completion is stored as a checkbox under the “Streaks” heading.
- Non-daily notes can live anywhere under the selected folder. Use `archive/`
  for notes you want out of the active tree.
- Daily filenames are sorted newest-first; other files are alphabetical.

Custom streak definitions are stored in `_journal/streaks.md`:

```markdown
---
type: streaks
streaks:
  - id: exercise
    name: Exercise
    color: blue
  - id: reading
    name: Reading
    color: red
---

# Streak definitions
```

The app edits this frontmatter from the Streaks view. Existing checkboxes are
never deleted when a streak definition is removed.

## Git

The vault is a normal folder, so versioning is optional and straightforward:

```bash
cd your-vault
git init
git add .
git commit -m "Start my journal"
```

Commit as often or as little as you like. Because notes are plain Markdown,
diffs stay readable and history is portable.

## Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import it into Vercel.
3. Vercel detects Vite. Use:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Deploy and open the HTTPS URL in a supported Chromium browser.

No environment variables, server functions, or database are needed. Notes are
written only to the directory chosen in your browser.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run Oxlint |
| `npm run typecheck` | Run the TypeScript build check |

## Project layout

```text
src/
├── components/
│   ├── calendar/      calendar, mini calendar, heatmap
│   ├── editor/        CodeMirror editor and Markdown preview
│   ├── heatmap/       reusable activity heatmap
│   ├── layout/        shell, tabs, title bar, status line
│   ├── onboarding/    directory and compatibility gates
│   ├── overlays/      command palette, dialogs, help
│   ├── sidebar/       vault tree
│   ├── streaks/       streak views and checklist
│   ├── tasks/         daily task panel
│   └── ui/            shared primitives
├── context/           vault lifecycle, filesystem operations, autosave
├── hooks/             keyboard and media-query hooks
├── lib/
│   ├── markdown/      frontmatter, daily notes, tasks, streaks
│   └── vault/         File System Access API and IndexedDB persistence
└── types/
```

## Browser notes

- Pick a normal user folder, not a protected system directory.
- If the folder picker is cancelled, the current vault stays open.
- On browser restart, reconnect through the gate; this is a browser security
  requirement, not an app login.
- Unsaved edits autosave after a short delay, on pane switches, and when the tab
  is hidden. The browser also warns before closing with unsaved edits.

## License

This project is private and unlicensed. Add a license if you plan to distribute
it.
