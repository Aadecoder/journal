import {
  Archive,
  Code2,
  Columns2,
  Eye,
  FileText,
  Folder,
  LoaderCircle,
  Save,
  Sparkles,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { ActiveNote, PreviewMode, SaveState, VimMode } from '@/types'
import { cn } from '@/lib/utils'
import { pluralize } from '@/lib/utils'
import { IconButton } from '@/components/ui/IconButton'
import {
  AiStatusPill,
  type AiStatusInfo,
} from '@/components/ai/AiStatusPill'
import { MarkdownPreview } from './MarkdownPreview'
import { NoteCodeMirror } from './NoteCodeMirror'

interface NotePaneProps {
  note: ActiveNote | null
  previewMode: PreviewMode
  saveState: SaveState
  vimEnabled: boolean
  focusSignal: number
  words: number
  onPreviewModeChange: (mode: PreviewMode) => void
  onContentChange: (content: string) => void
  onModeChange: (mode: VimMode) => void
  onCursorChange: (line: number, column: number) => void
  onActivate: () => void
  onCyclePane: (direction: 1 | -1) => void
  onSave: () => void
  onOpenToday: () => void
  onArchive: () => void
  canArchive: boolean
  onNewNote: () => void
  ai: AiStatusInfo
  onAiReflect: () => void
  onOpenAiSettings: () => void
}

const modes: Array<{
  id: PreviewMode
  label: string
  icon: typeof Code2
  key: string
}> = [
  { id: 'source', label: 'source', icon: Code2, key: 'src' },
  { id: 'split', label: 'split', icon: Columns2, key: 'split' },
  { id: 'preview', label: 'preview', icon: Eye, key: 'read' },
]

export function NotePane({
  note,
  previewMode,
  saveState,
  vimEnabled,
  focusSignal,
  words,
  onPreviewModeChange,
  onContentChange,
  onModeChange,
  onCursorChange,
  onActivate,
  onCyclePane,
  onSave,
  onOpenToday,
  onArchive,
  canArchive,
  onNewNote,
  ai,
  onAiReflect,
  onOpenAiSettings,
}: NotePaneProps) {
  const previewRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (focusSignal <= 0) return
    if (previewMode === 'preview') {
      previewRef.current?.focus({ preventScroll: true })
    }
  }, [focusSignal, previewMode])

  if (!note) {
    return (
      <section className="flex h-full min-h-0 flex-col bg-canvas">
        <div className="flex h-9 shrink-0 items-center border-b border-line bg-panel px-3">
          <span className="text-[10px] uppercase tracking-[0.12em] text-dim">
            buffer
          </span>
        </div>
        <div className="flex flex-1 items-center justify-center p-8">
          <div className="max-w-sm text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center border border-line bg-panel text-dim">
              <FileText size={20} />
            </div>
            <p className="text-[12px] text-muted">No note is open.</p>
            <p className="mt-1 text-[10px] leading-5 text-dim">
              Open a file from the explorer, jump to today&apos;s daily entry, or
              create something new.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={onOpenToday}
                className="h-8 border border-blue bg-blue px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-canvas hover:bg-blue-bright"
              >
                open today
              </button>
              <button
                type="button"
                onClick={onNewNote}
                className="h-8 border border-line px-3 text-[10px] uppercase tracking-[0.08em] text-muted hover:border-line-strong hover:text-fg"
              >
                new note
              </button>
            </div>
          </div>
        </div>
      </section>
    )
  }

  const pathParts = note.path.split('/')
  const folderParts = pathParts.slice(0, -1)
  const filename = pathParts[pathParts.length - 1]

  return (
    <section
      data-pane-root="editor"
      tabIndex={-1}
      className="flex h-full min-h-0 flex-col bg-canvas outline-none"
      onPointerDown={onActivate}
      aria-label="Note editor"
    >
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-line bg-panel px-2 sm:px-3">
        <div className="flex min-w-0 items-center gap-1.5 text-[10px]">
          <Folder size={11} className="shrink-0 text-dim" />
          {folderParts.length > 0 ? (
            <span className="hidden truncate text-dim sm:inline">
              {folderParts.join('/')} /
            </span>
          ) : null}
          <FileText size={10} className="shrink-0 text-blue" />
          <span className="marquee-label text-muted">{filename}</span>
          {saveState === 'dirty' ? (
            <span className="ml-1 h-1.5 w-1.5 shrink-0 bg-red" title="Unsaved changes" />
          ) : null}
          {saveState === 'saving' ? (
            <span className="ml-1 h-1.5 w-1.5 shrink-0 animate-pulse bg-blue" title="Saving" />
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <AiStatusPill {...ai} onOpenSettings={onOpenAiSettings} />
          <button
            type="button"
            onClick={onAiReflect}
            disabled={!note.date || ai.reflecting}
            aria-label="AI Reflect"
            title={
              !note.date
                ? 'AI reflection is available in daily notes.'
                : ai.reflecting
                  ? 'A local reflection is already running.'
                  : 'Analyze this entry with the local Ollama model.'
            }
            className="flex h-6 shrink-0 items-center gap-1 border border-blue/40 bg-blue/5 px-1.5 text-[8px] uppercase tracking-[0.06em] text-blue transition-colors hover:border-blue hover:bg-blue/10 disabled:border-line disabled:bg-transparent disabled:text-dim disabled:opacity-100"
          >
            {ai.reflecting ? (
              <LoaderCircle size={10} className="animate-spin" />
            ) : (
              <Sparkles size={10} />
            )}
            <span className="hidden sm:inline">
              {ai.reflecting ? 'reflecting' : 'ai reflect'}
            </span>
          </button>
          <span className="mr-1 hidden text-[9px] text-dim lg:inline">
            {pluralize(words, 'word')}
          </span>
          <div className="flex items-center border border-line bg-canvas p-0.5">
            {modes.map((mode) => {
              const Icon = mode.icon
              const active = previewMode === mode.id
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onPreviewModeChange(mode.id)}
                  aria-pressed={active}
                  title={`${mode.label} view`}
                  className={cn(
                    'flex h-5 items-center gap-1 px-1.5 text-[9px] uppercase tracking-[0.07em] transition-colors',
                    active
                      ? 'bg-line text-blue'
                      : 'text-dim hover:bg-raised hover:text-fg',
                  )}
                >
                  <Icon size={10} />
                  <span className="hidden xl:inline">{mode.key}</span>
                </button>
              )
            })}
          </div>
          <IconButton
            label="Save note"
            onClick={onSave}
            className="h-6 w-6"
          >
            <Save size={12} />
          </IconButton>
          {canArchive ? (
            <IconButton
              label="Archive note"
              onClick={onArchive}
              className="hidden h-6 w-6 sm:inline-flex"
            >
              <Archive size={12} />
            </IconButton>
          ) : null}
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {previewMode === 'preview' ? (
          <div
            ref={previewRef}
            tabIndex={-1}
            className="h-full overflow-y-auto outline-none"
          >
            <MarkdownPreview markdown={note.content} />
          </div>
        ) : (
          <div
            className={cn(
              'grid h-full min-h-0 grid-cols-1',
              previewMode === 'split' && 'lg:grid-cols-2',
            )}
          >
            <div
              className={cn(
                'min-h-0 overflow-hidden',
                previewMode === 'split' && 'hidden lg:block',
              )}
            >
              <NoteCodeMirror
                key={note.path}
                path={note.path}
                content={note.content}
                vimEnabled={vimEnabled}
                focusSignal={focusSignal}
                onContentChange={onContentChange}
                onModeChange={onModeChange}
                onCursorChange={onCursorChange}
                onActivate={onActivate}
                onCyclePane={onCyclePane}
                onSave={onSave}
              />
            </div>
            {previewMode === 'split' ? (
              <div className="hidden min-h-0 overflow-y-auto border-l border-line lg:block">
                <MarkdownPreview markdown={note.content} />
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  )
}
