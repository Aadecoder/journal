import { Modal } from '@/components/ui/Modal'
import { Keycap } from '@/components/ui/Keycap'

interface Shortcut {
  keys: string[]
  label: string
}

const groups: Array<{ title: string; note?: string; shortcuts: Shortcut[] }> = [
  {
    title: 'global',
    note: 'available outside the editor',
    shortcuts: [
      { keys: ['Ctrl', 'P'], label: 'find note in vault' },
      { keys: ['Ctrl', 'Shift', 'P'], label: 'command palette' },
      { keys: ['/'], label: 'find note in vault' },
      { keys: [':'], label: 'command palette' },
      { keys: ['Tab'], label: 'focus next pane' },
      { keys: ['Shift', 'Tab'], label: 'focus previous pane' },
      { keys: ['?'], label: 'keyboard reference' },
      { keys: ['1'], label: 'journal view' },
      { keys: ['2'], label: 'calendar view' },
      { keys: ['3'], label: 'streaks view' },
      { keys: ['g', 'd'], label: 'go to journal' },
      { keys: ['g', 'c'], label: 'go to calendar' },
      { keys: ['g', 's'], label: 'go to streaks' },
      { keys: ['Space', 'n'], label: 'new note' },
      { keys: ['Space', 'N'], label: 'new folder' },
      { keys: ['Space', 'e'], label: 'focus explorer' },
      { keys: ['Space', 'd'], label: 'open today' },
      { keys: ['Space', 'w'], label: 'save note' },
      { keys: ['Space', 'r'], label: 'rescan vault' },
      { keys: ['Space', 'p'], label: 'cycle preview mode' },
      { keys: ['Space', 'f'], label: 'find note in vault' },
      { keys: ['Space', 'c'], label: 'calendar view' },
      { keys: ['Space', 's'], label: 'streaks view' },
    ],
  },
  {
    title: 'explorer',
    shortcuts: [
      { keys: ['j'], label: 'next file' },
      { keys: ['k'], label: 'previous file' },
      { keys: ['h'], label: 'collapse folder / go to parent' },
      { keys: ['l'], label: 'expand folder / open file' },
      { keys: ['Enter'], label: 'open or toggle' },
      { keys: ['g', 'g'], label: 'first item' },
      { keys: ['G'], label: 'last item' },
      { keys: ['n'], label: 'new note' },
      { keys: ['N'], label: 'new folder' },
      { keys: ['R'], label: 'rename file or folder' },
      { keys: ['m'], label: 'move file or folder' },
      { keys: ['d', 'd'], label: 'delete file or folder' },
      { keys: ['r'], label: 'refresh tree' },
    ],
  },
  {
    title: 'editor',
    note: 'full Vim motions · desktop only',
    shortcuts: [
      { keys: ['i', 'a', 'o'], label: 'enter insert mode' },
      { keys: ['Esc'], label: 'return to normal mode' },
      { keys: ['h', 'j', 'k', 'l'], label: 'move cursor' },
      { keys: ['w', 'b', 'e'], label: 'move by word' },
      { keys: ['d', 'w'], label: 'delete word' },
      { keys: ['u'], label: 'undo' },
      { keys: ['Ctrl', 'r'], label: 'redo' },
      { keys: ['/'], label: 'search in buffer' },
      { keys: [':w'], label: 'write note to disk' },
      { keys: [':wq'], label: 'write note to disk' },
      { keys: ['Tab'], label: 'next pane' },
      { keys: ['Shift', 'Tab'], label: 'previous pane' },
      { keys: ['Ctrl', 'S'], label: 'write note to disk' },
    ],
  },
  {
    title: 'tasks',
    shortcuts: [
      { keys: ['j'], label: 'next task' },
      { keys: ['k'], label: 'previous task' },
      { keys: ['x'], label: 'toggle task' },
      { keys: ['Enter'], label: 'toggle task' },
      { keys: ['a'], label: 'add task' },
      { keys: ['d', 'd'], label: 'delete task' },
      { keys: ['g', 'g'], label: 'first task' },
      { keys: ['G'], label: 'last task' },
    ],
  },
  {
    title: 'calendar',
    shortcuts: [
      { keys: ['h', 'l'], label: 'previous / next day' },
      { keys: ['j', 'k'], label: 'next / previous week' },
      { keys: ['Enter'], label: 'open daily note' },
      { keys: ['t'], label: 'jump to today' },
      { keys: ['['], label: 'previous month' },
      { keys: [']'], label: 'next month' },
    ],
  },
  {
    title: 'local ai',
    note: 'command palette',
    shortcuts: [
      {
        keys: ['Ctrl', 'Shift', 'P'],
        label: "AI: Analyze Today's Entry",
      },
      {
        keys: ['Ctrl', 'Shift', 'P'],
        label: 'AI: Unload Model from VRAM',
      },
      {
        keys: ['Ctrl', 'Shift', 'P'],
        label: 'AI: Configure Local Model',
      },
      {
        keys: ['Ctrl', 'Shift', 'P'],
        label: 'Edit daily-note template',
      },
      {
        keys: ['Enter'],
        label: 'send follow-up in AI dialog',
      },
    ],
  },
  {
    title: 'streaks',
    shortcuts: [
      { keys: ['j'], label: 'next streak' },
      { keys: ['k'], label: 'previous streak' },
      { keys: ['n'], label: 'new streak' },
      { keys: ['t'], label: 'open today' },
      { keys: ['d', 'd'], label: 'delete selected streak' },
      { keys: ['g', 'g'], label: 'first streak' },
      { keys: ['G'], label: 'last streak' },
    ],
  },
]

export function HelpOverlay({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard reference"
      eyebrow="normal mode"
      widthClass="max-w-4xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[8px] leading-4 text-dim">
            Ctrl = Cmd on macOS. Vim is disabled below 1024px and on coarse
            pointers; touch devices use direct controls.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="h-7 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted hover:border-line-strong hover:text-fg"
          >
            close
          </button>
        </div>
      }
    >
      <div className="max-h-[68vh] overflow-y-auto p-4">
        <div className="mb-4 flex items-center gap-2 border border-line bg-canvas px-3 py-2">
          <span className="text-[12px] text-blue">&gt;</span>
          <p className="text-[10px] text-muted">
            A quiet shell. Move with Vim, write in Markdown, save straight to
            disk.
          </p>
          <span className="ml-auto hidden text-[8px] uppercase tracking-[0.08em] text-dim sm:inline">
            local-first
          </span>
        </div>
        <div className="grid gap-px border border-line bg-line md:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <section key={group.title} className="bg-panel p-3">
              <div className="mb-2 flex items-baseline justify-between gap-2 border-b border-line pb-1.5">
                <h3 className="text-[9px] uppercase tracking-[0.12em] text-blue">
                  {group.title}
                </h3>
                {group.note ? (
                  <span className="text-[7px] uppercase tracking-[0.03em] text-dim">
                    {group.note}
                  </span>
                ) : null}
              </div>
              <div className="space-y-1.5">
                {group.shortcuts.map((shortcut) => (
                  <div
                    key={`${group.title}-${shortcut.keys.join('-')}-${shortcut.label}`}
                    className="flex items-start justify-between gap-2 text-[9px]"
                  >
                    <span className="leading-4 text-muted">{shortcut.label}</span>
                    <span className="flex shrink-0 flex-wrap justify-end gap-0.5">
                      {shortcut.keys.map((key, index) => (
                        <Keycap key={`${key}-${index}`}>{key}</Keycap>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </Modal>
  )
}
