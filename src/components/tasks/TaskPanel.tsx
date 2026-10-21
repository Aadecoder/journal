import { Check, Plus, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { Pane, VimMode } from '@/types'
import { parseTasks, taskProgress } from '@/lib/markdown/tasks'
import { cn } from '@/lib/utils'
import { useGlobalKeymap } from '@/hooks/useGlobalKeymap'
import { Keycap } from '@/components/ui/Keycap'

interface TaskPanelProps {
  notePath: string | null
  content: string
  activePane: Pane
  keyboardEnabled: boolean
  vimEnabled: boolean
  mode: VimMode
  className?: string
  onToggle: (line: number, checked: boolean) => void
  onAdd: (text: string) => void
  onDelete: (line: number) => void
  onActivate: () => void
  onModeChange: (mode: VimMode) => void
  onOpenToday: () => void
}

export function TaskPanel({
  notePath,
  content,
  activePane,
  keyboardEnabled,
  vimEnabled,
  mode,
  className,
  onToggle,
  onAdd,
  onDelete,
  onActivate,
  onModeChange,
  onOpenToday,
}: TaskPanelProps) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [addOpen, setAddOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const rowRefs = useRef(new Map<number, HTMLButtonElement>())
  const tasks = useMemo(() => parseTasks(content), [content])
  const progress = taskProgress(tasks)
  const tasksRef = useRef(tasks)
  tasksRef.current = tasks
  const selectedRef = useRef(selectedIndex)
  selectedRef.current = selectedIndex

  useEffect(() => {
    setSelectedIndex((current) =>
      Math.max(0, Math.min(current, tasks.length - 1)),
    )
  }, [tasks.length])

  useEffect(() => {
    rowRefs.current.get(selectedIndex)?.scrollIntoView({
      block: 'nearest',
    })
  }, [selectedIndex])

  useEffect(() => {
    if (addOpen) {
      requestAnimationFrame(() => inputRef.current?.focus())
      onModeChange('insert')
    }
  }, [addOpen, onModeChange])

  const move = (delta: number) => {
    if (tasks.length === 0) return
    setSelectedIndex((current) =>
      Math.min(tasks.length - 1, Math.max(0, current + delta)),
    )
  }

  const toggleSelected = () => {
    const task = tasks[selectedRef.current]
    if (!task) return
    onToggle(task.line, !task.checked)
  }

  const deleteSelected = () => {
    const task = tasks[selectedRef.current]
    if (!task) return
    onDelete(task.line)
    setSelectedIndex((current) =>
      Math.max(0, Math.min(current, tasks.length - 2)),
    )
  }

  const closeAdd = () => {
    setAddOpen(false)
    setDraft('')
    onModeChange('normal')
    rootRef.current?.focus({ preventScroll: true })
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text) {
      closeAdd()
      return
    }
    onAdd(text)
    setDraft('')
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  useGlobalKeymap({
    enabled:
      keyboardEnabled &&
      vimEnabled &&
      activePane === 'tasks' &&
      mode === 'normal' &&
      !addOpen,
    bindings: [
      { keys: ['j'], run: () => move(1) },
      { keys: ['down'], run: () => move(1) },
      { keys: ['k'], run: () => move(-1) },
      { keys: ['up'], run: () => move(-1) },
      { keys: ['enter'], run: toggleSelected },
      { keys: ['x'], run: toggleSelected },
      { keys: ['a'], run: () => setAddOpen(true) },
      { keys: ['d', 'd'], run: deleteSelected },
      {
        keys: ['g', 'g'],
        run: () => setSelectedIndex(0),
      },
      {
        keys: ['G'],
        run: () => setSelectedIndex(Math.max(0, tasks.length - 1)),
      },
    ],
  })

  const activateRoot = () => {
    onActivate()
  }

  return (
    <section
      ref={rootRef}
      data-pane-root="tasks"
      tabIndex={-1}
      onPointerDown={activateRoot}
      className={cn(
        'flex min-h-0 flex-col border-b border-line bg-panel outline-none',
        activePane === 'tasks' && 'ring-1 ring-inset ring-blue/20',
        className,
      )}
      aria-label="Daily tasks"
    >
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-line bg-raised px-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[9px] uppercase tracking-[0.13em] text-muted">
            tasks
          </span>
          <span className="text-[9px] text-dim">
            {String(progress.done).padStart(2, '0')}/
            {String(progress.total).padStart(2, '0')}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {progress.total > 0 && progress.done === progress.total ? (
            <span className="text-[8px] uppercase tracking-[0.08em] text-blue">
              clear
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => {
              activateRoot()
              setAddOpen(true)
            }}
            className="flex h-5 w-5 items-center justify-center text-dim transition-colors hover:text-blue"
            aria-label="Add task"
            title="Add task (a)"
          >
            <Plus size={12} />
          </button>
        </div>
      </div>

      {progress.total > 0 ? (
        <div className="h-px shrink-0 bg-line">
          <div
            className="h-px bg-blue transition-[width] duration-300"
            style={{
              width: `${Math.round((progress.done / progress.total) * 100)}%`,
            }}
          />
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto py-1">
        {!notePath ? (
          <div className="flex h-full flex-col items-center justify-center px-5 py-8 text-center">
            <p className="text-[10px] text-dim">no active note</p>
            <button
              type="button"
              onClick={onOpenToday}
              className="mt-2 text-[10px] text-blue underline underline-offset-2"
            >
              open today
            </button>
          </div>
        ) : tasks.length === 0 && !addOpen ? (
          <div className="flex h-full flex-col items-center justify-center px-5 py-7 text-center">
            <p className="text-[10px] text-dim">nothing to do.</p>
            <button
              type="button"
              onClick={() => {
                activateRoot()
                setAddOpen(true)
              }}
              className="mt-2 text-[10px] text-blue underline underline-offset-2"
            >
              add the first task
            </button>
          </div>
        ) : (
          tasks.map((task, index) => (
            <div
              key={`${task.line}-${task.text}`}
              className={cn(
                'group relative flex items-start gap-2 px-2.5 py-[5px] text-[11px] leading-[1.5] transition-colors',
                index === selectedIndex
                  ? 'bg-blue/10 text-fg'
                  : 'text-muted hover:bg-raised/60',
                task.checked && 'text-dim',
              )}
            >
              {index === selectedIndex ? (
                <span className="absolute inset-y-0 left-0 w-px bg-blue" />
              ) : null}
              <button
                ref={(element) => {
                  if (element) rowRefs.current.set(index, element)
                  else rowRefs.current.delete(index)
                }}
                type="button"
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  activateRoot()
                  rootRef.current?.focus({ preventScroll: true })
                  setSelectedIndex(index)
                  onToggle(task.line, !task.checked)
                }}
                className="flex min-w-0 flex-1 items-start gap-2 text-left"
                aria-label={`${task.checked ? 'Uncheck' : 'Check'} ${task.text}`}
              >
                <span
                  className={cn(
                    'mt-[1px] shrink-0 text-[11px]',
                    task.checked ? 'text-blue' : 'text-dim',
                  )}
                >
                  [{task.checked ? 'x' : ' '}]
                </span>
                <span
                  className={cn(
                    'min-w-0 break-words',
                    task.checked && 'line-through decoration-line-strong',
                  )}
                >
                  {task.text || 'untitled task'}
                </span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => {
                  event.stopPropagation()
                  activateRoot()
                  onDelete(task.line)
                }}
                className="mt-[1px] shrink-0 text-dim opacity-100 transition-opacity hover:text-red lg:opacity-0 lg:group-hover:opacity-100"
                aria-label={`Delete ${task.text}`}
                title="Delete task"
              >
                <X size={11} />
              </button>
            </div>
          ))
        )}
        {addOpen ? (
          <form
            onSubmit={submit}
            className="mx-2.5 mt-1 border border-blue/40 bg-canvas px-2 py-1.5"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                closeAdd()
              }
            }}
          >
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-blue">&gt;</span>
              <input
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onFocus={() => onModeChange('insert')}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    closeAdd()
                  }
                }}
                placeholder="new task…"
                className="terminal-input min-w-0 flex-1 bg-transparent text-[11px] text-fg outline-none placeholder:text-dim"
              />
              <button
                type="submit"
                aria-label="Create task"
                className="text-blue hover:text-blue-bright"
              >
                <Check size={12} />
              </button>
            </div>
          </form>
        ) : null}
      </div>

      <div className="flex h-6 shrink-0 items-center justify-between border-t border-line bg-canvas px-2.5 text-[8px] text-dim">
        {vimEnabled ? (
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1">
              <Keycap>x</Keycap> toggle
            </span>
            <span className="flex items-center gap-1">
              <Keycap>a</Keycap> add
            </span>
          </div>
        ) : (
          <span>{progress.total - progress.done} remaining</span>
        )}
        <span className="flex items-center gap-1">
          {progress.total > 0 ? (
            <span className="text-blue">
              {Math.round((progress.done / progress.total) * 100)}%
            </span>
          ) : null}
        </span>
      </div>
    </section>
  )
}
