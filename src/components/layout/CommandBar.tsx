import { Search, Terminal } from 'lucide-react'
import { Keycap } from '@/components/ui/Keycap'

interface CommandBarProps {
  onOpenFinder: () => void
  onOpenCommands: () => void
}

export function CommandBar({
  onOpenFinder,
  onOpenCommands,
}: CommandBarProps) {
  return (
    <div className="hidden h-9 shrink-0 items-center gap-2 border-b border-line bg-canvas px-3 lg:flex">
      <button
        type="button"
        onClick={onOpenFinder}
        className="group flex h-7 min-w-0 flex-1 items-center gap-2 border border-line bg-panel px-2.5 text-left transition-colors hover:border-line-strong hover:bg-raised"
        aria-label="Search notes or open command palette"
      >
        <span className="text-[12px] font-semibold text-blue">&gt;</span>
        <span className="flex-1 truncate text-[10px] text-dim group-hover:text-muted">
          search notes, or type a command…
        </span>
        <Search size={11} className="text-dim group-hover:text-muted" />
        <span className="ml-1 hidden items-center gap-1 sm:flex">
          <Keycap>Ctrl</Keycap>
          <Keycap>P</Keycap>
        </span>
      </button>
      <button
        type="button"
        onClick={onOpenCommands}
        className="flex h-7 shrink-0 items-center gap-1.5 border border-line bg-panel px-2.5 text-[10px] text-muted transition-colors hover:border-line-strong hover:text-fg"
        title="Open command palette"
      >
        <Terminal size={11} className="text-blue" />
        <span>commands</span>
        <Keycap className="ml-1">:</Keycap>
      </button>
    </div>
  )
}
