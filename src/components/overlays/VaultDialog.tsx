import {
  Database,
  FolderOpen,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useVault } from '@/context/VaultContext'
import { pluralize } from '@/lib/utils'
import { Modal } from '@/components/ui/Modal'

interface VaultDialogProps {
  open: boolean
  onClose: () => void
}

export function VaultDialog({ open, onClose }: VaultDialogProps) {
  const {
    vaultName,
    notes,
    dailyIndex,
    streaks,
    selectVault,
    refreshVault,
    saveState,
  } = useVault()
  const [refreshing, setRefreshing] = useState(false)

  const refresh = async () => {
    setRefreshing(true)
    try {
      await refreshVault()
    } finally {
      setRefreshing(false)
    }
  }

  const switchVault = () => {
    onClose()
    void selectVault()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Vault information"
      eyebrow="local filesystem"
      widthClass="max-w-xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[8px] text-dim">
            file access is scoped to this browser and folder
          </span>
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
      <div className="p-4">
        <div className="flex items-start gap-3 border border-line bg-canvas p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-blue/30 bg-blue/5 text-blue">
            <HardDrive size={17} />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] uppercase tracking-[0.12em] text-dim">
              mounted directory
            </p>
            <p className="mt-0.5 truncate text-[13px] text-fg">{vaultName}</p>
            <p className="mt-1 text-[9px] text-dim">
              {pluralize(notes.length, 'Markdown file')} ·{' '}
              {Object.keys(dailyIndex).length} daily entries
            </p>
          </div>
          <span className="ml-auto hidden items-center gap-1 text-[8px] uppercase tracking-[0.06em] text-blue sm:flex">
            <ShieldCheck size={11} /> granted
          </span>
        </div>

        <div className="mt-4 grid gap-px border border-line bg-line sm:grid-cols-2">
          <InfoRow
            icon={<FolderOpen size={12} />}
            label="layout"
            value="daily / projects / archive / _journal"
          />
          <InfoRow
            icon={<Database size={12} />}
            label="storage"
            value="plain Markdown on disk"
          />
          <InfoRow
            icon={<RefreshCw size={12} />}
            label="last write"
            value={saveState === 'error' ? 'failed' : 'autosaved'}
          />
          <InfoRow
            icon={<ShieldCheck size={12} />}
            label="streak config"
            value={`${streaks.length} custom definitions`}
          />
        </div>

        <p className="mt-4 border-l-2 border-blue/50 bg-blue/5 px-3 py-2 text-[9px] leading-5 text-muted">
          The browser does not expose the absolute filesystem path. Files remain
          in the folder you selected and can be committed with Git like any other
          Markdown project.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing}
            className="inline-flex h-7 items-center gap-1.5 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted transition-colors hover:border-line-strong hover:text-fg disabled:opacity-50"
          >
            <RefreshCw
              size={11}
              className={refreshing ? 'animate-spin' : undefined}
            />
            {refreshing ? 'refreshing…' : 'rescan vault'}
          </button>
          <button
            type="button"
            onClick={switchVault}
            className="inline-flex h-7 items-center gap-1.5 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted transition-colors hover:border-line-strong hover:text-fg"
          >
            <FolderOpen size={11} />
            switch folder
          </button>
          <span className="ml-auto flex items-center gap-1 self-center text-[8px] text-dim">
            <X size={9} /> no cloud sync
          </span>
        </div>

        <div className="mt-4">
          <p className="mb-2 text-[8px] uppercase tracking-[0.1em] text-dim">
            vault contract
          </p>
          <pre className="overflow-x-auto border border-line bg-canvas p-3 text-[9px] leading-5 text-muted">
{`daily/YYYY-MM-DD.md           daily entry + tasks + streaks
projects/                     free-form notes
archive/                      retired notes
_journal/streaks.md           custom streak definitions
_journal/daily-template.md    editable template for new daily notes`}
          </pre>
        </div>
      </div>
    </Modal>
  )
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-2 bg-canvas px-3 py-2">
      <span className="mt-0.5 text-dim">{icon}</span>
      <div className="min-w-0">
        <p className="text-[8px] uppercase tracking-[0.08em] text-dim">
          {label}
        </p>
        <p className="mt-0.5 break-words text-[9px] leading-4 text-muted">
          {value}
        </p>
      </div>
    </div>
  )
}
