import { format } from 'date-fns'
import type { Pane, SaveState, VimMode } from '@/types'
import { cn } from '@/lib/utils'
import { Keycap } from '@/components/ui/Keycap'

interface StatusLineProps {
  mode: VimMode
  vimEnabled: boolean
  path: string | null
  pane: Pane
  saveState: SaveState
  lastSavedAt: Date | null
  line: number
  column: number
  words: number
  pendingKeys: string[]
}

const modeLabels: Record<VimMode, string> = {
  normal: 'normal',
  insert: 'insert',
  visual: 'visual',
  command: 'command',
  search: 'search',
}

const saveLabels: Record<SaveState, string> = {
  saved: 'synced',
  dirty: 'modified',
  saving: 'writing',
  error: 'write failed',
}

const paneLabels: Record<Pane, string> = {
  sidebar: 'explorer',
  editor: 'buffer',
  tasks: 'tasks',
  calendar: 'calendar',
  streaks: 'streaks',
}

function prettyKey(key: string) {
  if (key === 'space') return 'SPC'
  if (key === 'shift+tab') return 'S-TAB'
  if (key === 'tab') return 'TAB'
  return key.toUpperCase()
}

export function StatusLine({
  mode,
  vimEnabled,
  path,
  pane,
  saveState,
  lastSavedAt,
  line,
  column,
  words,
  pendingKeys,
}: StatusLineProps) {
  return (
    <footer className="flex h-7 shrink-0 select-none items-center justify-between border-t border-line bg-canvas px-2 text-[10px] sm:px-3">
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <span
          className={cn(
            'inline-flex h-[18px] min-w-[46px] items-center justify-center px-1.5 text-[9px] font-semibold uppercase tracking-[0.08em]',
            !vimEnabled && 'border border-line-strong text-muted',
            vimEnabled &&
              mode === 'normal' &&
              'bg-blue text-canvas',
            vimEnabled &&
              mode === 'insert' &&
              'bg-red text-canvas',
            vimEnabled &&
              (mode === 'visual' || mode === 'command'
                ? 'border border-red/70 bg-red/10 text-red'
                : false),
            vimEnabled &&
              mode === 'search' &&
              'border border-blue/70 bg-blue/10 text-blue',
          )}
        >
          {vimEnabled ? modeLabels[mode] : 'touch'}
        </span>
        <span className="hidden text-dim sm:inline">::</span>
        <span className="hidden uppercase tracking-[0.08em] text-dim sm:inline">
          {paneLabels[pane]}
        </span>
        <span className="hidden text-dim sm:inline">::</span>
        <span className="marquee-label max-w-[24ch] text-muted sm:max-w-[46ch]">
          {path ? `~/${path}` : 'no buffer'}
        </span>
        {pendingKeys.length > 0 ? (
          <span className="hidden items-center gap-1 border border-blue/30 bg-blue/5 px-1.5 py-0.5 text-blue sm:flex">
            <span className="text-dim">pending</span>
            {pendingKeys.map((key) => (
              <span key={key}>{prettyKey(key)}</span>
            ))}
          </span>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <span className="flex items-center gap-1.5 text-dim">
          <span
            className={cn(
              'h-1.5 w-1.5',
              saveState === 'saved' && 'bg-blue',
              saveState === 'dirty' && 'bg-red animate-soft-pulse',
              saveState === 'saving' && 'bg-blue animate-pulse',
              saveState === 'error' && 'bg-red',
            )}
          />
          <span
            className={cn(
              saveState === 'saved' && 'text-muted',
              saveState === 'dirty' && 'text-red',
              saveState === 'saving' && 'text-blue',
              saveState === 'error' && 'text-red',
            )}
          >
            {saveLabels[saveState]}
          </span>
        </span>
        <span className="hidden text-dim lg:inline">
          {lastSavedAt ? format(lastSavedAt, 'HH:mm:ss') : 'on disk'}
        </span>
        <span className="hidden h-3 w-px bg-line sm:block" />
        <span className="hidden text-muted sm:inline">
          ln {line}, col {column}
        </span>
        <span className="text-muted">{words}w</span>
        {vimEnabled ? (
          <span className="hidden items-center gap-1 text-dim xl:flex">
            <Keycap>tab</Keycap> pane
            <Keycap>?</Keycap> help
          </span>
        ) : null}
      </div>
    </footer>
  )
}
