import { CircleHelp, FolderOpen, Menu, Search } from 'lucide-react'
import { format } from 'date-fns'
import { IconButton } from '@/components/ui/IconButton'
import type { View } from '@/types'

interface TitleBarProps {
  vaultName: string
  view: View
  onOpenSidebar: () => void
  onOpenFinder: () => void
  onOpenHelp: () => void
  onOpenVault: () => void
}

const viewLabel: Record<View, string> = {
  journal: 'daily log',
  calendar: 'calendar',
  streaks: 'streaks',
}

export function TitleBar({
  vaultName,
  view,
  onOpenSidebar,
  onOpenFinder,
  onOpenHelp,
  onOpenVault,
}: TitleBarProps) {
  return (
    <header className="flex h-8 shrink-0 select-none items-center justify-between border-b border-line bg-canvas px-2 sm:px-3">
      <div className="flex min-w-0 items-center gap-2">
        <IconButton
          label="Open vault sidebar"
          onClick={onOpenSidebar}
          className="lg:hidden"
        >
          <Menu size={14} />
        </IconButton>
        <div className="hidden items-center gap-1.5 pr-2 sm:flex">
          <span className="h-2.5 w-2.5 border border-red/70 bg-red/20" />
          <span className="h-2.5 w-2.5 border border-line-strong bg-raised" />
          <span className="h-2.5 w-2.5 border border-blue/70 bg-blue/20" />
        </div>
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="text-[11px] font-semibold tracking-[0.04em] text-blue">
            term:journal
          </span>
          <span className="hidden text-[10px] text-dim sm:inline">/</span>
          <button
            type="button"
            onClick={onOpenVault}
            className="marquee-label hidden max-w-[22ch] text-[10px] text-muted transition-colors hover:text-fg sm:inline"
            title="Vault information"
          >
            {vaultName}
          </button>
          <span className="hidden text-[10px] text-dim md:inline">::</span>
          <span className="hidden text-[9px] uppercase tracking-[0.12em] text-dim md:inline">
            {viewLabel[view]}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1">
        <span className="mr-2 hidden text-[10px] text-dim md:inline">
          {format(new Date(), 'EEE dd MMM yyyy')}
        </span>
        <IconButton
          label="Search notes"
          onClick={onOpenFinder}
          className="lg:hidden"
        >
          <Search size={14} />
        </IconButton>
        <IconButton label="Keyboard help" onClick={onOpenHelp}>
          <CircleHelp size={14} />
        </IconButton>
        <IconButton label="Vault information" onClick={onOpenVault}>
          <FolderOpen size={14} />
        </IconButton>
      </div>
    </header>
  )
}
