import { CalendarDays, Flame, NotebookPen } from 'lucide-react'
import type { View } from '@/types'
import { cn } from '@/lib/utils'
import { Keycap } from '@/components/ui/Keycap'

interface WorkspaceTabsProps {
  view: View
  onChange: (view: View) => void
}

const tabs: Array<{
  id: View
  label: string
  key: string
  icon: typeof NotebookPen
}> = [
  { id: 'journal', label: 'journal', key: '1', icon: NotebookPen },
  { id: 'calendar', label: 'calendar', key: '2', icon: CalendarDays },
  { id: 'streaks', label: 'streaks', key: '3', icon: Flame },
]

export function WorkspaceTabs({ view, onChange }: WorkspaceTabsProps) {
  return (
    <nav
      className="flex h-9 shrink-0 select-none items-stretch border-b border-line bg-panel"
      aria-label="Workspace"
    >
      <div className="flex min-w-0 flex-1 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const active = tab.id === view
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'group relative flex shrink-0 items-center gap-2 border-r border-line px-3 text-[10px] uppercase tracking-[0.11em] transition-colors sm:px-4',
                active
                  ? 'bg-raised text-fg'
                  : 'text-muted hover:bg-raised/60 hover:text-fg',
              )}
            >
              {active ? (
                <span className="absolute inset-x-0 top-0 h-px bg-blue" />
              ) : null}
              <Icon
                size={12}
                className={active ? 'text-blue' : 'text-dim group-hover:text-muted'}
              />
              <span>{tab.label}</span>
              <span
                className={cn(
                  'hidden text-[9px] sm:inline',
                  active ? 'text-blue' : 'text-dim',
                )}
              >
                [{tab.key}]
              </span>
            </button>
          )
        })}
      </div>

      <div className="hidden shrink-0 items-center gap-3 border-l border-line px-3 text-[9px] text-dim md:flex">
        <span className="flex items-center gap-1">
          <Keycap>?</Keycap> help
        </span>
        <span className="flex items-center gap-1">
          <Keycap>Ctrl</Keycap>
          <Keycap>P</Keycap> find
        </span>
      </div>
    </nav>
  )
}
