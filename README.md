# term:journal

A quiet, keyboard-first journal for plain Markdown files. Pick a folder on your
disk and write. There is no backend, no account, and no database — every entry
stays a normal `.md` file that you can read, search, back up, or commit to Git.

Built with React, Vite, Tailwind CSS, CodeMirror 6, and the File System Access
API.

## Features

- **Local-first** — reads and writes directly to a folder you choose
- **Daily notes** — YAML frontmatter, tasks, journal prose, streak check-ins,
  and a user-editable template for new entries
- **Calendar** — browse entries, inspect tasks and word counts, open any day
- **Markdown tasks** — toggle, add, and delete tasks without leaving the file
- **Custom streaks** — define repeatable practices, check in daily, review
  GitHub-style heatmaps
- **Local AI reflection** — a candid coach reviews today’s entry and recent
  history through Ollama on your machine, writes under `## AI Reflection`, asks
  follow-up questions you can answer in a local chat thread, and never calls a
  cloud API
- **Vault explorer** — create, rename, move, and recursively delete Markdown
  files and folders directly from the tree or keyboard
- **Vim editor** — full motions on desktop, a blue block cursor in normal mode,
  and a red block cursor in insert mode
- **Keyboard-first shell** — pane switching, fuzzy finder, command palette,
  calendar navigation, and task controls
- **Responsive** — three panes on desktop, a bottom task panel on tablet, a
  drawer and touch controls on mobile
- **Portable vault** — `daily/`, `projects/`, `archive/`, and small config files
  under `_journal/`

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
    ├── streaks.md
    └── daily-template.md
```

The directory handle is remembered in IndexedDB, but browsers require a fresh
user gesture after a restart. Use **Reconnect folder** when prompted. Permission
is scoped to the selected directory.

## Local AI reflections

The optional AI coach runs entirely through a local
[Ollama](https://ollama.com) server at `http://localhost:11434`. It never calls
OpenAI, Anthropic, or any cloud endpoint, and your notes are not uploaded
anywhere.

1. Install Ollama and start the service:

   ```bash
   ollama serve
   ```

2. Pull a model, or choose any model you already have:

   ```bash
   ollama pull qwen3.5:4b    # lighter fit for 8 GB VRAM
   # or
   ollama pull qwen3.5:9b
   ```

   The settings dialog lists every model from `GET /api/tags`. Suggested picks
   include `qwen3.5:4b`, `llama3.1:8b`, `deepseek-r1:8b`, and the configured
   default `qwen3.5:9b`. If the configured model is not installed, the app
   automatically falls back to an installed model from the same family, then
   another suggested model, then the smallest installed model. Thinking-capable
   models receive `think: false` so they return a final answer instead of
   spending the token budget on hidden reasoning; older Ollama builds that
   reject the field fall back to the same request without it.

3. Allow the journal’s origin to reach Ollama, then restart the service with
   that environment variable. For the Vite dev server:

   ```bash
   OLLAMA_ORIGINS=http://localhost:5173 ollama serve
   ```

   Use the exact origin printed by Vite, including the port. For `npm run
   preview`, the default is `http://localhost:4173`. Browser CORS failures and a
   stopped Ollama service look similar from inside the app; the AI settings
   dialog shows both the connection error and the exact commands to run.

4. Open a daily note and press **AI Reflect**, or run
   **AI: Analyze Today's Entry** from the command palette.

Every `/api/generate` and `/api/chat` request sends `"keep_alive": 0` and
`"think": false`, so the model is released from VRAM as soon as the response
finishes. The toolbar pill polls `GET /api/ps` and shows resident models or
`vram 0`. Run **AI: Unload Model from VRAM** to explicitly send
`{ "model": "<active_model>", "keep_alive": 0 }` and clear any model that is
still resident. Requests use `num_ctx: 12288` and a bounded output budget. On an
8 GB GPU shared with games, a quantized 4B model such as `qwen3.5:4b` is the
safer default; idle VRAM stays free instead of holding the coach in memory.

The reflection includes today’s tasks, journal prose, and streak check-ins, plus
the streak definitions from `_journal/streaks.md`. By default it also reads up
to the 14 most recent existing daily notes before the selected day (configurable
from 1 to 30, or disabled) so the coach can spot repeated avoidance, excuses,
and patterns across days. The history is compacted into a bounded context and
existing AI reflections are stripped from both today and history so the model
never trains on its own old output. Configure history depth and the model from
the status pill or the **AI: Configure Local Model** command.

The saved reflection is appended under `## AI Reflection` (or replaces that
section when regenerated) with four headings: `### Mistakes & Avoidance`,
`### Thinking & Habit Blindspots`, `### Actionable Adjustments`, and
`### Follow-up Questions`. The normal autosave writes it to the `.md` file, and
tasks and prose outside the section are preserved.

After the reflection is written, answer the follow-up questions or ask for a
sharper plan in the dialog’s follow-up thread. Each message goes straight to
local Ollama via `POST /api/chat` with the current note, reflection, and a
compact daily summary, still with `keep_alive: 0`. When the answers change the
picture, press **update saved reflection** to rewrite the saved
`## AI Reflection` section incorporating the conversation.

### Running the app with local AI

Ollama serves plain HTTP on localhost. If the journal itself is served from an
HTTPS deployment, browsers block requests to plain-HTTP localhost as mixed
content or private-network access. The AI settings dialog detects HTTPS and
shows the same warning. For AI reflections and follow-ups, run the app locally
(`npm run dev` or `npm run preview` at `http://localhost`). The rest of the app
still works from a deployed HTTPS build; notes stay local to the directory you
pick.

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
| `R` | Rename the selected file or folder |
| `m` | Move the selected file or folder |
| `d d` | Delete the selected file or folder |
| `r` | Refresh the tree |

The explorer also exposes the same actions from each row’s `…` menu and right
click. Renaming or moving a folder keeps its contents, updates the active note
path if it lived inside, and reports a conflict instead of overwriting an
existing entry. Deleting a folder removes everything inside it permanently from
the vault folder.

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

### Daily note template

New daily notes are rendered from `_journal/daily-template.md`, which is created
automatically for new vaults. Edit it with the template button in the explorer
header or **Edit daily-note template** in the command palette, which includes a
live preview. Existing daily notes are never rewritten when the template
changes; a blank template falls back to the built-in default.

Supported placeholders:

- `{{date}}` — date key such as `2026-12-22`
- `{{date:EEEE d MMMM}}` — any [date-fns](https://date-fns.org) format string
- `{{heading}}` or `{{title}}` — long heading such as `Tuesday, 22 December 2026`
- `{{streaks}}` — unchecked checklist generated from `_journal/streaks.md`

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

## Deploy

### GitHub Pages

This repository includes `.github/workflows/deploy.yml`, which runs the unit
tests, lint, and production build on every push to `master` and deploys `dist/`
to GitHub Pages. The workflow sets `VITE_BASE_PATH=/journal/` because the site
is served from `https://<user>.github.io/journal/`. Enable Pages with GitHub
Actions as the source; the deployed URL is
`https://aadecoder.github.io/journal/`.

Vite’s `base` defaults to `/`; set `VITE_BASE_PATH` when building for a
subpath:

```bash
VITE_BASE_PATH=/journal/ npm run build
```

### Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import it into Vercel.
3. Vercel detects Vite. Use:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Deploy and open the HTTPS URL in a supported Chromium browser.

No app-level environment variables, server functions, or database are needed.
Notes are written only to the directory chosen in your browser. Local AI
reflections and follow-ups still need Ollama on the machine viewing the app; an
HTTPS deployment will usually be blocked from calling plain HTTP localhost, so
use the local dev or preview server for AI.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview the production build |
| `npm test` | Run unit tests for AI requests, history context, templates, and naming |
| `npm run lint` | Run Oxlint |
| `npm run typecheck` | Run the TypeScript build check |

## Project layout

```text
src/
├── components/
│   ├── ai/            reflection dialog, settings, VRAM status pill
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
├── hooks/             keyboard, media-query, and AI reflection hooks
├── lib/
│   ├── ai/            Ollama client, streaming, prompts, unload helpers
│   ├── markdown/      frontmatter, daily notes, tasks, streaks, reflection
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
