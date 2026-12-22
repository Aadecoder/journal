import { Folder, FolderInput, LoaderCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { VaultTreeNode } from '@/types'
import { cn } from '@/lib/utils'
import { parentPath } from '@/lib/vault/filesystem'
import { Modal } from '@/components/ui/Modal'

interface FolderChoice {
  path: string
  label: string
  depth: number
}

function collectFolders(
  nodes: VaultTreeNode[],
  depth = 0,
  out: FolderChoice[] = [],
): FolderChoice[] {
  for (const node of nodes) {
    if (node.kind !== 'folder') continue
    out.push({ path: node.path, label: node.name, depth })
    if (node.children) collectFolders(node.children, depth + 1, out)
  }
  return out
}

interface MoveDialogProps {
  open: boolean
  path: string
  kind: 'file' | 'folder'
  tree: VaultTreeNode[]
  error?: string | null
  onClose: () => void
  onConfirm: (targetFolder: string) => Promise<boolean>
}

export function MoveDialog({
  open,
  path,
  kind,
  tree,
  error,
  onClose,
  onConfirm,
}: MoveDialogProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const currentParent = useMemo(() => parentPath(path), [path])

  const folders = useMemo(() => collectFolders(tree), [tree])
  const choices = useMemo<FolderChoice[]>(() => {
    const root: FolderChoice = { path: '', label: '/', depth: 0 }
    const all: FolderChoice[] = [
      root,
      ...folders.map((folder) => ({
        ...folder,
        depth: folder.depth + 1,
      })),
    ]
    return all.filter((folder) => {
      if (folder.path === currentParent) return false
      if (
        kind === 'folder' &&
        (folder.path === path || folder.path.startsWith(`${path}/`))
      ) {
        return false
      }
      return true
    })
  }, [currentParent, folders, kind, path])

  useEffect(() => {
    if (!open) return
    setSelected(null)
    setBusy(false)
    setLocalError(null)
  }, [open, path])

  const submit = async () => {
    if (selected === null || busy) return
    setBusy(true)
    setLocalError(null)
    try {
      const moved = await onConfirm(selected)
      if (moved) onClose()
    } finally {
      setBusy(false)
    }
  }

  const message = localError ?? error ?? null
  const entryName = path.split('/').pop() ?? path

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose()
      }}
      title={`Move ${kind}`}
      eyebrow="vault move"
      widthClass="max-w-md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-7 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted hover:border-line-strong hover:text-fg disabled:opacity-40"
          >
            cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={selected === null || busy}
            className="flex h-7 items-center gap-1.5 border border-blue bg-blue px-3 text-[9px] font-semibold uppercase tracking-[0.07em] text-canvas hover:bg-blue-bright disabled:opacity-40"
          >
            {busy ? (
              <LoaderCircle size={10} className="animate-spin" />
            ) : (
              <FolderInput size={10} />
            )}
            {busy ? 'moving…' : 'move here'}
          </button>
        </div>
      }
    >
      <div className="p-4">
        <p className="text-[10px] leading-5 text-muted">
          Move <span className="text-fg">{entryName}</span> from{' '}
          <span className="text-dim">{currentParent || '/'}</span> into:
        </p>
        <div
          className="mt-3 max-h-64 overflow-y-auto border border-line bg-canvas"
          role="radiogroup"
          aria-label="Destination folder"
        >
          {choices.map((choice) => {
            const active = selected === choice.path
            return (
              <button
                key={choice.path || '__root__'}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setSelected(choice.path)
                  setLocalError(null)
                }}
                className={cn(
                  'flex h-8 w-full items-center gap-2 border-b border-line/60 pr-2 text-left text-[10px] last:border-b-0',
                  active
                    ? 'bg-blue/10 text-fg'
                    : 'text-muted hover:bg-raised/70 hover:text-fg',
                )}
                style={{ paddingLeft: 10 + choice.depth * 14 }}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 shrink-0 border',
                    active
                      ? 'border-blue bg-blue'
                      : 'border-line-strong bg-transparent',
                  )}
                />
                <Folder
                  size={11}
                  className={active ? 'shrink-0 text-blue' : 'shrink-0 text-dim'}
                />
                <span className="marquee-label flex-1">
                  {choice.path ? choice.label : '/ (vault root)'}
                </span>
                {choice.path ? (
                  <span className="marquee-label max-w-[45%] text-[8px] text-dim">
                    {choice.path}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-[8px] leading-4 text-dim">
          Moving a folder keeps all Markdown files and other files inside it.
          Moving into a folder that already has the same name reports a conflict
          instead of overwriting it.
        </p>
        {message ? (
          <p className="mt-2 border border-red/40 bg-red/5 px-2 py-1.5 text-[9px] leading-4 text-red">
            {message}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
