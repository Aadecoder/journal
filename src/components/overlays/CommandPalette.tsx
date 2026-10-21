import Fuse from 'fuse.js'
import {
  ArrowDown,
  ArrowUp,
  CornerDownLeft,
  FileText,
  Search,
  Terminal,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { VaultTreeNode } from '@/types'
import { cn } from '@/lib/utils'
import { dailyDateFromPath } from '@/lib/markdown/daily'
import { formatShortDate } from '@/lib/date'
import { IconButton } from '@/components/ui/IconButton'
import { Keycap } from '@/components/ui/Keycap'
import { MarkdownPreview } from '@/components/editor/MarkdownPreview'

export interface AppCommand {
  id: string
  label: string
  description?: string
  keys?: string[]
  section?: string
  run: () => void
}

interface CommandPaletteProps {
  mode: 'find' | 'command'
  notes: VaultTreeNode[]
  commands: AppCommand[]
  onModeChange: (mode: 'find' | 'command') => void
  onClose: () => void
  onOpenNote: (path: string) => void
  readNoteContent: (path: string) => Promise<string>
}

export function CommandPalette({
  mode,
  notes,
  commands,
  onModeChange,
  onClose,
  onOpenNote,
  readNoteContent,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [previewContent, setPreviewContent] = useState('')
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef(new Map<number, HTMLButtonElement>())
  const restoreFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    return () => {
      restoreFocusRef.current?.focus({ preventScroll: true })
    }
  }, [])

  const noteFuse = useMemo(
    () =>
      new Fuse(notes, {
        keys: ['name', 'path'],
        threshold: 0.42,
        ignoreLocation: true,
        includeScore: true,
      }),
    [notes],
  )

  const commandFuse = useMemo(
    () =>
      new Fuse(commands, {
        keys: ['label', 'description', 'section'],
        threshold: 0.42,
        ignoreLocation: true,
      }),
    [commands],
  )

  const noteResults = useMemo(() => {
    if (!query.trim()) return notes.slice(0, 60)
    return noteFuse
      .search(query.trim())
      .slice(0, 60)
      .map((result) => result.item)
  }, [noteFuse, notes, query])

  const commandResults = useMemo(() => {
    if (!query.trim()) return commands
    return commandFuse.search(query.trim()).map((result) => result.item)
  }, [commandFuse, commands, query])

  const results = mode === 'find' ? noteResults : commandResults
  const selected =
    mode === 'find'
      ? (noteResults[selectedIndex] as VaultTreeNode | undefined)
      : (commandResults[selectedIndex] as AppCommand | undefined)

  useEffect(() => {
    setQuery('')
    setSelectedIndex(0)
    setPreviewContent('')
    setPreviewError(null)
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => window.clearTimeout(timer)
  }, [mode])

  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  useEffect(() => {
    setSelectedIndex((current) =>
      Math.max(0, Math.min(current, results.length - 1)),
    )
  }, [results.length])

  useEffect(() => {
    itemRefs.current.get(selectedIndex)?.scrollIntoView({
      block: 'nearest',
    })
  }, [selectedIndex])

  useEffect(() => {
    if (mode !== 'find' || !selected) {
      setPreviewContent('')
      setPreviewError(null)
      return
    }
    const path = (selected as VaultTreeNode).path
    let cancelled = false
    setPreviewLoading(true)
    setPreviewError(null)
    const timer = window.setTimeout(() => {
      readNoteContent(path)
        .then((content) => {
          if (!cancelled) setPreviewContent(content)
        })
        .catch((error) => {
          if (!cancelled) {
            setPreviewError(
              error instanceof Error ? error.message : 'Unable to read note.',
            )
          }
        })
        .finally(() => {
          if (!cancelled) setPreviewLoading(false)
        })
    }, 120)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [mode, readNoteContent, selected])

  const runSelected = () => {
    if (!selected) return
    if (mode === 'find') {
      onOpenNote((selected as VaultTreeNode).path)
      onClose()
    } else {
      const command = selected as AppCommand
      onClose()
      window.setTimeout(() => command.run(), 0)
    }
  }

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (event.key === 'ArrowDown' || (event.ctrlKey && event.key === 'n')) {
      event.preventDefault()
      setSelectedIndex((current) =>
        Math.min(results.length - 1, current + 1),
      )
      return
    }
    if (event.key === 'ArrowUp' || (event.ctrlKey && event.key === 'p')) {
      event.preventDefault()
      setSelectedIndex((current) => Math.max(0, current - 1))
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      runSelected()
    }
  }

  const selectedNote =
    mode === 'find' ? (selected as VaultTreeNode | undefined) : undefined
  const lineCount = previewContent
    ? previewContent.split('\n').length
    : 0

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/72 px-2 pt-[6vh] backdrop-blur-[2px] sm:px-4 sm:pt-[9vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'find' ? 'Find note' : 'Command palette'}
        className="animate-slide-in flex max-h-[82vh] w-full max-w-4xl flex-col border border-line-strong bg-panel shadow-[0_30px_100px_rgba(0,0,0,0.6)]"
      >
        <div className="flex h-8 shrink-0 items-center justify-between border-b border-line bg-raised px-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 border border-red bg-red/15" />
            <span className="h-2 w-2 border border-line-strong" />
            <span className="h-2 w-2 border border-blue bg-blue/15" />
            <span className="ml-1 text-[9px] uppercase tracking-[0.12em] text-muted">
              telescope
            </span>
            <span className="text-[9px] text-dim">::</span>
            <span className="text-[9px] uppercase tracking-[0.09em] text-dim">
              {mode === 'find' ? 'vault notes' : 'commands'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onModeChange('find')}
              className={cn(
                'h-5 px-1.5 text-[8px] uppercase tracking-[0.08em]',
                mode === 'find'
                  ? 'bg-blue/15 text-blue'
                  : 'text-dim hover:text-muted',
              )}
            >
              find
            </button>
            <button
              type="button"
              onClick={() => onModeChange('command')}
              className={cn(
                'h-5 px-1.5 text-[8px] uppercase tracking-[0.08em]',
                mode === 'command'
                  ? 'bg-blue/15 text-blue'
                  : 'text-dim hover:text-muted',
              )}
            >
              commands
            </button>
            <IconButton label="Close palette" onClick={onClose} className="ml-1 h-6 w-6">
              <X size={13} />
            </IconButton>
          </div>
        </div>

        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line bg-canvas px-3">
          {mode === 'find' ? (
            <Search size={14} className="shrink-0 text-blue" />
          ) : (
            <Terminal size={14} className="shrink-0 text-blue" />
          )}
          <span className="text-[13px] font-semibold text-blue">
            {mode === 'find' ? '?' : ':'}
          </span>
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={
              mode === 'find'
                ? 'fuzzy find a note by name or path…'
                : 'type a command…'
            }
            className="terminal-input h-full min-w-0 flex-1 bg-transparent text-[12px] text-fg outline-none placeholder:text-dim"
            aria-label={mode === 'find' ? 'Search notes' : 'Search commands'}
            spellCheck={false}
          />
          <span className="hidden text-[8px] text-dim sm:inline">
            {results.length} {mode === 'find' ? 'notes' : 'commands'}
          </span>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div
            ref={listRef}
            className="max-h-[54vh] min-h-[260px] overflow-y-auto md:border-r md:border-line"
          >
            {results.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-[10px] text-dim">no matches.</p>
                <p className="mt-1 text-[9px] text-dim/70">
                  {mode === 'find'
                    ? 'Try a filename, folder, or fewer characters.'
                    : 'Try another command.'}
                </p>
              </div>
            ) : mode === 'find' ? (
              noteResults.map((note, index) => {
                const date = dailyDateFromPath(note.path)
                const folder = note.path.split('/').slice(0, -1).join('/')
                return (
                  <button
                    key={note.path}
                    ref={(element) => {
                      if (element) itemRefs.current.set(index, element)
                      else itemRefs.current.delete(index)
                    }}
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setSelectedIndex(index)
                      onOpenNote(note.path)
                      onClose()
                    }}
                    className={cn(
                      'flex w-full items-start gap-2 border-b border-line/60 px-3 py-2 text-left transition-colors',
                      index === selectedIndex
                        ? 'bg-blue/10'
                        : 'hover:bg-raised/50',
                    )}
                  >
                    <FileText
                      size={12}
                      className={cn(
                        'mt-0.5 shrink-0',
                        index === selectedIndex ? 'text-blue' : 'text-dim',
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="marquee-label text-[10px] text-fg">
                          {note.name}
                        </span>
                        {date ? (
                          <span className="shrink-0 text-[8px] text-blue">
                            daily
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-[8px] text-dim">
                        <span className="truncate">{folder || 'vault root'}</span>
                        {date ? (
                          <span className="ml-auto shrink-0 text-dim/70">
                            {formatShortDate(date)}
                          </span>
                        ) : null}
                      </span>
                    </span>
                    {index === selectedIndex ? (
                      <CornerDownLeft size={12} className="mt-1 shrink-0 text-blue" />
                    ) : null}
                  </button>
                )
              })
            ) : (
              commandResults.map((command, index) => (
                <button
                  key={command.id}
                  ref={(element) => {
                    if (element) itemRefs.current.set(index, element)
                    else itemRefs.current.delete(index)
                  }}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setSelectedIndex(index)
                    onClose()
                    window.setTimeout(() => command.run(), 0)
                  }}
                  className={cn(
                    'flex w-full items-start gap-2 border-b border-line/60 px-3 py-2 text-left transition-colors',
                    index === selectedIndex
                      ? 'bg-blue/10'
                      : 'hover:bg-raised/50',
                  )}
                >
                  <span
                    className={cn(
                      'mt-[2px] text-[10px]',
                      index === selectedIndex ? 'text-blue' : 'text-dim',
                    )}
                  >
                    &gt;
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-[10px] text-fg">{command.label}</span>
                      {command.section ? (
                        <span className="text-[8px] uppercase tracking-[0.05em] text-dim">
                          {command.section}
                        </span>
                      ) : null}
                    </span>
                    {command.description ? (
                      <span className="mt-0.5 block text-[8px] leading-4 text-dim">
                        {command.description}
                      </span>
                    ) : null}
                  </span>
                  {command.keys ? (
                    <span className="mt-0.5 flex shrink-0 gap-0.5">
                      {command.keys.map((key) => (
                        <Keycap key={key}>{key}</Keycap>
                      ))}
                    </span>
                  ) : null}
                </button>
              ))
            )}
          </div>

          <aside className="hidden min-h-0 overflow-y-auto md:block">
            {mode === 'find' ? (
              selectedNote ? (
                <>
                  <div className="flex items-center justify-between border-b border-line bg-canvas px-3 py-2">
                    <div className="min-w-0">
                      <p className="marquee-label text-[9px] text-muted">
                        {selectedNote.path}
                      </p>
                      <p className="mt-0.5 text-[8px] text-dim">
                        {previewLoading
                          ? 'reading…'
                          : `${lineCount} lines · markdown`}
                      </p>
                    </div>
                    <FileText size={13} className="text-blue" />
                  </div>
                  <div className="max-h-[48vh] overflow-y-auto">
                    {previewError ? (
                      <p className="p-4 text-[9px] text-red">{previewError}</p>
                    ) : (
                      <MarkdownPreview
                        markdown={previewContent}
                        compact
                        className="text-[11px]"
                      />
                    )}
                  </div>
                </>
              ) : (
                <div className="flex h-full items-center justify-center p-6 text-center">
                  <p className="text-[9px] text-dim">
                    select a note to preview it.
                  </p>
                </div>
              )
            ) : selected ? (
              <div className="p-4">
                <p className="text-[8px] uppercase tracking-[0.12em] text-dim">
                  command
                </p>
                <h3 className="mt-1 text-[13px] text-fg">
                  {(selected as AppCommand).label}
                </h3>
                <p className="mt-2 text-[9px] leading-5 text-muted">
                  {(selected as AppCommand).description ??
                    'Execute this command in the current workspace.'}
                </p>
                {(selected as AppCommand).keys ? (
                  <div className="mt-4 flex items-center gap-1.5">
                    <span className="mr-1 text-[8px] uppercase text-dim">
                      shortcut
                    </span>
                    {(selected as AppCommand).keys?.map((key) => (
                      <Keycap key={key}>{key}</Keycap>
                    ))}
                  </div>
                ) : null}
                <div className="mt-5 border-t border-line pt-3 text-[8px] leading-5 text-dim">
                  Commands act on the current vault and daily entry. The palette
                  is also reachable with Ctrl+Shift+P.
                </div>
              </div>
            ) : null}
          </aside>
        </div>

        <div className="flex h-7 shrink-0 items-center justify-between border-t border-line bg-canvas px-3 text-[8px] text-dim">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <ArrowUp size={9} />
              <ArrowDown size={9} /> move
            </span>
            <span className="flex items-center gap-1">
              <CornerDownLeft size={9} /> open
            </span>
            <span className="hidden items-center gap-1 sm:flex">
              <Keycap>esc</Keycap> close
            </span>
          </div>
          <span className="hidden sm:inline">
            {mode === 'find'
              ? `${notes.length} files indexed`
              : 'type to filter'}
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}
