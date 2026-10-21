import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react'
import {
  addDays,
  addMonths,
  format,
  getISOWeek,
  isSameMonth,
  startOfMonth,
} from 'date-fns'
import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  DailyMeta,
  Pane,
  StreakDefinition,
  VimMode,
} from '@/types'
import {
  calendarGrid,
  dateFromKey,
  dateKey,
  formatLongDate,
  formatMonth,
  journalActivityLevel,
  todayKey,
} from '@/lib/date'
import { parseTasks, taskProgress } from '@/lib/markdown/tasks'
import { splitFrontmatter } from '@/lib/markdown/frontmatter'
import { stripMarkdown } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { useGlobalKeymap } from '@/hooks/useGlobalKeymap'
import { Keycap } from '@/components/ui/Keycap'
import { IconButton } from '@/components/ui/IconButton'
import { Heatmap } from '@/components/heatmap/Heatmap'

interface CalendarViewProps {
  selectedDate: string
  dailyIndex: Record<string, DailyMeta>
  streaks: StreakDefinition[]
  activePane: Pane
  keyboardEnabled: boolean
  vimEnabled: boolean
  mode: VimMode
  readNoteContent: (path: string) => Promise<string>
  onSelectDate: (date: string) => void
  onOpenDate: (date: string) => void
  onActivate: () => void
}

const weekdayNames = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

export function CalendarView({
  selectedDate,
  dailyIndex,
  streaks,
  activePane,
  keyboardEnabled,
  vimEnabled,
  mode,
  readNoteContent,
  onSelectDate,
  onOpenDate,
  onActivate,
}: CalendarViewProps) {
  const [month, setMonth] = useState(() =>
    startOfMonth(dateFromKey(selectedDate)),
  )
  const [previewContent, setPreviewContent] = useState('')
  const [previewLoading, setPreviewLoading] = useState(false)
  const rootRef = useRef<HTMLElement>(null)
  const selectedRef = useRef(selectedDate)
  selectedRef.current = selectedDate
  const days = useMemo(() => calendarGrid(month), [month])
  const selectedMeta = dailyIndex[selectedDate]
  const selectedPath = selectedMeta?.path ?? null
  const selectedTasks = useMemo(
    () => parseTasks(previewContent),
    [previewContent],
  )
  const selectedProgress = taskProgress(selectedTasks)
  const selectedStreaks = selectedMeta
    ? streaks.filter((streak) =>
        selectedMeta.completedStreaks.includes(streak.id),
      )
    : []

  useEffect(() => {
    const selected = startOfMonth(dateFromKey(selectedDate))
    setMonth((current) => (isSameMonth(selected, current) ? current : selected))
  }, [selectedDate])

  useEffect(() => {
    let cancelled = false
    if (!selectedPath) {
      setPreviewContent('')
      setPreviewLoading(false)
      return
    }
    setPreviewLoading(true)
    readNoteContent(selectedPath)
      .then((content) => {
        if (!cancelled) setPreviewContent(content)
      })
      .catch(() => {
        if (!cancelled) setPreviewContent('')
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [readNoteContent, selectedPath])

  const moveSelection = (daysToMove: number) => {
    const next = dateKey(addDays(dateFromKey(selectedRef.current), daysToMove))
    onSelectDate(next)
    if (daysToMove % 7 !== 0) {
      const nextMonth = startOfMonth(dateFromKey(next))
      setMonth(nextMonth)
    }
  }

  const changeMonth = (delta: number) => {
    const next = addMonths(month, delta)
    setMonth(next)
    onSelectDate(dateKey(next))
  }

  useGlobalKeymap({
    enabled:
      keyboardEnabled && vimEnabled && activePane === 'calendar' && mode === 'normal',
    bindings: [
      { keys: ['h'], run: () => moveSelection(-1) },
      { keys: ['left'], run: () => moveSelection(-1) },
      { keys: ['l'], run: () => moveSelection(1) },
      { keys: ['right'], run: () => moveSelection(1) },
      { keys: ['k'], run: () => moveSelection(-7) },
      { keys: ['up'], run: () => moveSelection(-7) },
      { keys: ['j'], run: () => moveSelection(7) },
      { keys: ['down'], run: () => moveSelection(7) },
      {
        keys: ['enter'],
        run: () => onOpenDate(selectedRef.current),
      },
      {
        keys: ['t'],
        run: () => {
          const key = todayKey()
          onSelectDate(key)
          setMonth(startOfMonth(new Date()))
        },
      },
      { keys: ['['], run: () => changeMonth(-1) },
      { keys: [']'], run: () => changeMonth(1) },
    ],
  })

  const activate = () => {
    onActivate()
    rootRef.current?.focus({ preventScroll: true })
  }

  const previewExcerpt = useMemo(() => {
    if (!previewContent) return ''
    const { body } = splitFrontmatter(previewContent)
    const journal = body.match(
      /^##[ \t]+journal[ \t]*\n([\s\S]*?)(?=^##[ \t]|(?![\s\S]))/im,
    )?.[1]
    return stripMarkdown(journal ?? body).slice(0, 190)
  }, [previewContent])

  const heatmapValues = useMemo(() => {
    const values: Record<string, number> = {}
    for (const meta of Object.values(dailyIndex)) {
      values[meta.date] = journalActivityLevel(meta.words)
    }
    return values
  }, [dailyIndex])

  return (
    <section
      ref={rootRef}
      data-pane-root="calendar"
      tabIndex={-1}
      onPointerDown={onActivate}
      className={cn(
        'h-full min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden bg-canvas outline-none',
        activePane === 'calendar' && 'ring-1 ring-inset ring-blue/10',
      )}
      aria-label="Journal calendar"
    >
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-line bg-panel px-3 py-1.5">
        <div className="flex items-center gap-2">
          <CalendarDays size={13} className="text-blue" />
          <h1 className="text-[10px] uppercase tracking-[0.14em] text-fg">
            calendar
          </h1>
          <span className="hidden text-[9px] text-dim sm:inline">
            :: {Object.keys(dailyIndex).length} entries
          </span>
        </div>
        <div className="flex items-center gap-1">
          <IconButton
            label="Previous month"
            onClick={() => changeMonth(-1)}
            className="h-6 w-6"
          >
            <ChevronLeft size={13} />
          </IconButton>
          <span className="min-w-[100px] text-center text-[10px] uppercase tracking-[0.06em] text-muted">
            {formatMonth(month)}
          </span>
          <IconButton
            label="Next month"
            onClick={() => changeMonth(1)}
            className="h-6 w-6"
          >
            <ChevronRight size={13} />
          </IconButton>
          <button
            type="button"
            onClick={() => {
              const key = todayKey()
              onSelectDate(key)
              setMonth(startOfMonth(new Date()))
            }}
            className="ml-1 h-6 border border-line px-2 text-[9px] uppercase tracking-[0.06em] text-muted transition-colors hover:border-line-strong hover:text-fg"
          >
            today
          </button>
        </div>
      </div>

      <div className="grid gap-4 p-3 xl:grid-cols-[minmax(0,1fr)_316px] xl:p-4">
        <div className="min-w-0">
          <div className="grid grid-cols-7 border-l border-t border-line bg-panel">
            {weekdayNames.map((day) => (
              <div
                key={day}
                className="border-b border-r border-line px-1.5 py-1.5 text-[8px] uppercase tracking-[0.12em] text-dim"
              >
                {day}
              </div>
            ))}
            {days.map((day) => {
              const key = dateKey(day)
              const outside = !isSameMonth(day, month)
              const selected = key === selectedDate
              const isToday = key === todayKey()
              const meta = dailyIndex[key]
              const level = meta ? journalActivityLevel(meta.words) : 0
              const completedForDay = meta
                ? streaks.filter((streak) =>
                    meta.completedStreaks.includes(streak.id),
                  )
                : []
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    if (outside) setMonth(startOfMonth(day))
                    activate()
                    onSelectDate(key)
                  }}
                  onDoubleClick={() => onOpenDate(key)}
                  className={cn(
                    'group relative min-h-[78px] border-b border-r border-line p-1.5 text-left transition-colors sm:min-h-[94px]',
                    outside
                      ? 'bg-canvas/50 text-dim/50'
                      : 'text-muted hover:bg-raised/55',
                    selected && 'bg-blue/10 text-fg',
                    selected && 'ring-1 ring-inset ring-blue',
                  )}
                  aria-label={`${format(day, 'EEEE d MMMM yyyy')}${
                    meta ? `, ${meta.words} words` : ', no entry'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <span
                      className={cn(
                        'inline-flex h-5 min-w-5 items-center justify-center text-[11px]',
                        selected && 'bg-blue font-semibold text-canvas',
                        isToday && !selected && 'font-semibold text-blue',
                        isToday && !selected && 'border border-blue/40',
                      )}
                    >
                      {format(day, 'd')}
                    </span>
                    {isToday ? (
                      <span className="mt-1 hidden text-[7px] uppercase tracking-[0.1em] text-blue sm:block">
                        today
                      </span>
                    ) : meta ? (
                      <span
                        className={cn(
                          'mt-1 h-1.5 w-1.5',
                          level >= 3 ? 'bg-blue' : 'bg-blue/45',
                        )}
                        title="daily entry"
                      />
                    ) : null}
                  </div>
                  {meta ? (
                    <div className="mt-1.5 space-y-1">
                      <div className="flex items-center gap-2 text-[8px] text-dim">
                        <span>{meta.words}w</span>
                        {meta.tasksTotal > 0 ? (
                          <span
                            className={cn(
                              meta.tasksDone === meta.tasksTotal && 'text-blue',
                            )}
                          >
                            {meta.tasksDone}/{meta.tasksTotal} t
                          </span>
                        ) : null}
                      </div>
                      <div className="hidden flex-wrap gap-0.5 sm:flex">
                        {completedForDay.slice(0, 4).map((streak) => (
                          <span
                            key={streak.id}
                            className={cn(
                              'h-1 w-2.5',
                              streak.color === 'red' ? 'bg-red' : 'bg-blue',
                            )}
                            title={streak.name}
                          />
                        ))}
                        {completedForDay.length > 4 ? (
                          <span className="text-[7px] text-dim">
                            +{completedForDay.length - 4}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 hidden items-center gap-1 text-[8px] text-dim/45 sm:flex">
                      <span className="h-px w-4 bg-line" />
                      <span>empty</span>
                    </div>
                  )}
                  <div
                    className="absolute inset-y-0 left-0 w-px bg-blue/0 transition-colors group-hover:bg-blue/30"
                    aria-hidden="true"
                  />
                </button>
              )
            })}
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[8px] text-dim">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 bg-blue" /> daily entry
              </span>
              <span className="flex items-center gap-1">
                <span className="h-1 w-2.5 bg-red" /> streak
              </span>
              <span className="hidden sm:inline">
                week {getISOWeek(dateFromKey(selectedDate))}
              </span>
            </div>
            {vimEnabled ? (
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1">
                  <Keycap>h</Keycap>
                  <Keycap>j</Keycap>
                  <Keycap>k</Keycap>
                  <Keycap>l</Keycap> move
                </span>
                <span className="flex items-center gap-1">
                  <Keycap>enter</Keycap> open
                </span>
              </div>
            ) : null}
          </div>
        </div>

        <aside className="min-w-0 border border-line bg-panel">
          <div className="flex h-8 items-center justify-between border-b border-line bg-raised px-2.5">
            <span className="text-[9px] uppercase tracking-[0.13em] text-muted">
              day overview
            </span>
            {selectedMeta ? (
              <span className="flex items-center gap-1 text-[8px] uppercase tracking-[0.06em] text-blue">
                <span className="h-1 w-1 bg-blue" /> entry
              </span>
            ) : (
              <span className="text-[8px] uppercase tracking-[0.06em] text-dim">
                empty
              </span>
            )}
          </div>
          <div className="p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[8px] uppercase tracking-[0.12em] text-dim">
                  {format(dateFromKey(selectedDate), 'yyyy')}
                </p>
                <h2 className="mt-0.5 text-[13px] font-semibold leading-5 text-fg">
                  {formatLongDate(selectedDate)}
                </h2>
              </div>
              <span className="border border-line px-1.5 py-0.5 text-[8px] uppercase text-dim">
                {format(dateFromKey(selectedDate), 'EEE')}
              </span>
            </div>

            {selectedMeta ? (
              <>
                <div className="mt-3 grid grid-cols-3 gap-px border border-line bg-line">
                  <div className="bg-canvas px-2 py-1.5">
                    <p className="text-[8px] uppercase text-dim">words</p>
                    <p className="mt-0.5 text-[12px] text-fg">
                      {selectedMeta.words}
                    </p>
                  </div>
                  <div className="bg-canvas px-2 py-1.5">
                    <p className="text-[8px] uppercase text-dim">tasks</p>
                    <p className="mt-0.5 text-[12px] text-blue">
                      {selectedMeta.tasksDone}/{selectedMeta.tasksTotal}
                    </p>
                  </div>
                  <div className="bg-canvas px-2 py-1.5">
                    <p className="text-[8px] uppercase text-dim">streaks</p>
                    <p className="mt-0.5 text-[12px] text-red">
                      {selectedMeta.completedStreaks.length}
                    </p>
                  </div>
                </div>

                {selectedStreaks.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {selectedStreaks.map((streak) => (
                      <span
                        key={streak.id}
                        className={cn(
                          'border px-1.5 py-0.5 text-[8px] uppercase tracking-[0.04em]',
                          streak.color === 'red'
                            ? 'border-red/30 bg-red/5 text-red'
                            : 'border-blue/30 bg-blue/5 text-blue',
                        )}
                      >
                        {streak.name}
                      </span>
                    ))}
                  </div>
                ) : null}

                {previewExcerpt ? (
                  <p className="mt-3 line-clamp-4 border-l border-line pl-2 text-[10px] leading-5 text-muted">
                    {previewExcerpt}
                  </p>
                ) : null}

                {selectedProgress.total > 0 ? (
                  <div className="mt-3 border-t border-line pt-2">
                    <div className="mb-1.5 flex items-center justify-between text-[8px] uppercase text-dim">
                      <span>tasks</span>
                      <span>
                        {selectedProgress.done}/{selectedProgress.total}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {selectedTasks.slice(0, 5).map((task) => (
                        <div
                          key={task.line}
                          className={cn(
                            'flex items-start gap-1.5 text-[9px] leading-4',
                            task.checked ? 'text-dim' : 'text-muted',
                          )}
                        >
                          <span
                            className={cn(
                              'shrink-0',
                              task.checked ? 'text-blue' : 'text-dim',
                            )}
                          >
                            [{task.checked ? 'x' : ' '}]
                          </span>
                          <span
                            className={cn(
                              'break-words',
                              task.checked && 'line-through',
                            )}
                          >
                            {task.text}
                          </span>
                        </div>
                      ))}
                      {selectedTasks.length > 5 ? (
                        <p className="pl-5 text-[8px] text-dim">
                          +{selectedTasks.length - 5} more
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}
                {previewLoading ? (
                  <p className="mt-2 animate-pulse text-[8px] text-dim">
                    reading entry…
                  </p>
                ) : null}
              </>
            ) : (
              <div className="mt-4 border border-dashed border-line px-3 py-6 text-center">
                <p className="text-[10px] text-dim">no entry for this day</p>
                <button
                  type="button"
                  onClick={() => onOpenDate(selectedDate)}
                  className="mt-3 inline-flex h-7 items-center gap-1.5 border border-blue/50 bg-blue/10 px-2.5 text-[9px] uppercase tracking-[0.06em] text-blue transition-colors hover:bg-blue/15"
                >
                  <Plus size={11} /> create daily note
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenDate(selectedDate)}
              className="mt-4 flex h-8 w-full items-center justify-between border border-line bg-canvas px-2.5 text-[9px] uppercase tracking-[0.07em] text-muted transition-colors hover:border-line-strong hover:text-fg"
            >
              <span>{selectedMeta ? 'open daily note' : 'create daily note'}</span>
              <ArrowRight size={12} className="text-blue" />
            </button>

            {selectedMeta ? (
              <div className="mt-2 flex items-center gap-1.5 text-[8px] text-dim">
                <Check size={10} className="text-blue" />
                Markdown · {selectedMeta.path}
              </div>
            ) : null}
          </div>

          <div className="border-t border-line p-3">
            <div className="mb-2 flex items-center justify-between text-[8px] uppercase tracking-[0.1em] text-dim">
              <span>journal activity</span>
              <span>26 weeks</span>
            </div>
            <Heatmap
              values={heatmapValues}
              weeks={26}
              selectedDate={selectedDate}
              onSelectDate={onSelectDate}
              compact
              valueText={(key) => `${dailyIndex[key]?.words ?? 0} words`}
            />
          </div>
        </aside>
      </div>
    </section>
  )
}
