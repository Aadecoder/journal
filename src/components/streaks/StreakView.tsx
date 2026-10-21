import {
  ArrowRight,
  Check,
  Flame,
  Plus,
  Trash2,
} from 'lucide-react'
import { format } from 'date-fns'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import type {
  ActiveNote,
  DailyMeta,
  Pane,
  StreakColor,
  StreakDefinition,
  VimMode,
} from '@/types'
import {
  buildStreakStats,
  completedDatesForStreak,
  journalCompletionDates,
} from '@/lib/markdown/streaks'
import { journalActivityLevel, todayKey } from '@/lib/date'
import { cn } from '@/lib/utils'
import { useGlobalKeymap } from '@/hooks/useGlobalKeymap'
import { Heatmap } from '@/components/heatmap/Heatmap'
import { Modal } from '@/components/ui/Modal'
import { Keycap } from '@/components/ui/Keycap'
import { IconButton } from '@/components/ui/IconButton'

interface StreakViewProps {
  dailyIndex: Record<string, DailyMeta>
  streaks: StreakDefinition[]
  activeNote: ActiveNote | null
  activePane: Pane
  keyboardEnabled: boolean
  vimEnabled: boolean
  mode: VimMode
  onActivate: () => void
  onOpenToday: () => void
  onToggleStreak: (definition: StreakDefinition, completed: boolean) => void
  onAddStreak: (name: string, color: StreakColor) => Promise<void>
  onDeleteStreak: (id: string) => Promise<void>
  onStreakColor: (id: string, color: StreakColor) => Promise<void>
}

export function StreakView({
  dailyIndex,
  streaks,
  activeNote,
  activePane,
  keyboardEnabled,
  vimEnabled,
  mode,
  onActivate,
  onOpenToday,
  onToggleStreak,
  onAddStreak,
  onDeleteStreak,
  onStreakColor,
}: StreakViewProps) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [draftColor, setDraftColor] = useState<StreakColor>('blue')
  const [submitting, setSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] =
    useState<StreakDefinition | null>(null)
  const [deleting, setDeleting] = useState(false)
  const rootRef = useRef<HTMLElement>(null)
  const cardRefs = useRef(new Map<number, HTMLElement>())
  const inputRef = useRef<HTMLInputElement>(null)
  const today = todayKey()
  const journalDates = useMemo(
    () => journalCompletionDates(dailyIndex),
    [dailyIndex],
  )
  const journalStats = useMemo(
    () => buildStreakStats(journalDates),
    [journalDates],
  )
  const todayMeta = dailyIndex[today]
  const canCheckToday = activeNote?.date === today
  const streakCards = useMemo(
    () => [null, ...streaks] as Array<StreakDefinition | null>,
    [streaks],
  )

  const journalValues = useMemo(() => {
    const values: Record<string, number> = {}
    for (const meta of Object.values(dailyIndex)) {
      values[meta.date] = journalActivityLevel(meta.words)
    }
    return values
  }, [dailyIndex])

  useEffect(() => {
    setSelectedIndex((current) =>
      Math.max(0, Math.min(current, streakCards.length - 1)),
    )
  }, [streakCards.length])

  useEffect(() => {
    cardRefs.current.get(selectedIndex)?.scrollIntoView({
      block: 'nearest',
    })
  }, [selectedIndex])

  useEffect(() => {
    if (!createOpen) return
    setDraftName('')
    setDraftColor('blue')
    setSubmitting(false)
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40)
    return () => window.clearTimeout(timer)
  }, [createOpen])

  const selectNext = (delta: number) => {
    setSelectedIndex((current) =>
      Math.min(
        streakCards.length - 1,
        Math.max(0, current + delta),
      ),
    )
  }

  const selectedDefinition =
    selectedIndex > 0 ? streaks[selectedIndex - 1] ?? null : null

  useGlobalKeymap({
    enabled:
      keyboardEnabled &&
      vimEnabled &&
      activePane === 'streaks' &&
      mode === 'normal' &&
      !createOpen &&
      !deleteTarget,
    bindings: [
      { keys: ['j'], run: () => selectNext(1) },
      { keys: ['down'], run: () => selectNext(1) },
      { keys: ['k'], run: () => selectNext(-1) },
      { keys: ['up'], run: () => selectNext(-1) },
      { keys: ['n'], run: () => setCreateOpen(true) },
      { keys: ['enter'], run: onOpenToday },
      { keys: ['t'], run: onOpenToday },
      {
        keys: ['g', 'g'],
        run: () => setSelectedIndex(0),
      },
      {
        keys: ['G'],
        run: () => setSelectedIndex(streakCards.length - 1),
      },
      {
        keys: ['d', 'd'],
        run: () => {
          if (selectedDefinition) setDeleteTarget(selectedDefinition)
        },
      },
    ],
  })

  const submitStreak = async (event: FormEvent) => {
    event.preventDefault()
    const name = draftName.trim()
    if (!name || submitting) return
    setSubmitting(true)
    try {
      await onAddStreak(name, draftColor)
      setCreateOpen(false)
    } finally {
      setSubmitting(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      await onDeleteStreak(deleteTarget.id)
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section
      ref={rootRef}
      data-pane-root="streaks"
      tabIndex={-1}
      onPointerDown={onActivate}
      className={cn(
        'h-full min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden bg-canvas outline-none',
        activePane === 'streaks' && 'ring-1 ring-inset ring-blue/10',
      )}
      aria-label="Streaks"
    >
      <div className="border-b border-line bg-panel px-3 py-3 sm:px-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 items-center justify-center border border-red/30 bg-red/5 text-red">
              <Flame size={18} />
            </div>
            <div>
              <h1 className="text-[11px] uppercase tracking-[0.14em] text-fg">
                streaks
              </h1>
              <p className="mt-1 text-[10px] leading-4 text-muted">
                quiet momentum, one markdown checkbox at a time.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[9px] text-dim">
              {Object.keys(dailyIndex).length} daily entries
            </span>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-7 items-center gap-1.5 border border-blue/60 bg-blue/10 px-2.5 text-[9px] uppercase tracking-[0.07em] text-blue transition-colors hover:bg-blue/20"
            >
              <Plus size={11} /> new streak
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line/70 pt-2.5">
          <span className="text-[8px] uppercase tracking-[0.1em] text-dim">
            today :: {format(new Date(), 'EEE d MMM')}
          </span>
          {streaks.length === 0 ? (
            <span className="text-[9px] text-dim">
              define a custom streak to start tracking.
            </span>
          ) : (
            streaks.map((streak) => {
              const checked = todayMeta?.completedStreaks.includes(streak.id)
              return (
                <button
                  key={streak.id}
                  type="button"
                  onClick={() => {
                    if (canCheckToday) onToggleStreak(streak, !checked)
                    else onOpenToday()
                  }}
                  className={cn(
                    'inline-flex h-5 items-center gap-1.5 border px-1.5 text-[8px] uppercase tracking-[0.04em] transition-colors',
                    checked
                      ? streak.color === 'red'
                        ? 'border-red/50 bg-red/10 text-red'
                        : 'border-blue/50 bg-blue/10 text-blue'
                      : 'border-line text-dim hover:border-line-strong hover:text-muted',
                  )}
                  title={
                    canCheckToday
                      ? `${checked ? 'Uncheck' : 'Check'} ${streak.name}`
                      : "Open today's note to check in"
                  }
                >
                  {checked ? (
                    <Check size={9} strokeWidth={3} />
                  ) : (
                    <span
                      className={cn(
                        'h-1 w-1',
                        streak.color === 'red' ? 'bg-red/60' : 'bg-blue/60',
                      )}
                    />
                  )}
                  {streak.name}
                </button>
              )
            })
          )}
          {!canCheckToday ? (
            <button
              type="button"
              onClick={onOpenToday}
              className="ml-auto text-[8px] uppercase tracking-[0.08em] text-blue hover:text-blue-bright"
            >
              open today →
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3 p-3 sm:p-4 xl:grid-cols-2">
        <article
          ref={(element) => {
            if (element) cardRefs.current.set(0, element)
            else cardRefs.current.delete(0)
          }}
          onPointerDown={() => setSelectedIndex(0)}
          className={cn(
            'min-w-0 border border-line bg-panel xl:col-span-2',
            selectedIndex === 0 && activePane === 'streaks' && 'border-blue/50',
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-raised px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 bg-blue" />
              <h2 className="text-[10px] uppercase tracking-[0.09em] text-fg">
                journal
              </h2>
              <span className="border border-blue/30 bg-blue/10 px-1 text-[8px] uppercase tracking-[0.06em] text-blue">
                auto
              </span>
              <span className="hidden text-[8px] text-dim sm:inline">
                any entry with words
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenToday}
              className="flex items-center gap-1.5 text-[8px] uppercase tracking-[0.07em] text-muted transition-colors hover:text-blue"
            >
              open today <ArrowRight size={10} />
            </button>
          </div>
          <div className="p-3">
            <div className="mb-3 grid grid-cols-3 gap-px border border-line bg-line">
              <StatBox label="current" value={journalStats.current} accent="blue" suffix="days" />
              <StatBox label="longest" value={journalStats.longest} suffix="days" />
              <StatBox label="total" value={journalStats.total} suffix="entries" />
            </div>
            <Heatmap
              values={journalValues}
              weeks={53}
              selectedDate={today}
              color="blue"
              valueText={(key) => `${dailyIndex[key]?.words ?? 0} words`}
            />
            <p className="mt-2 text-[8px] text-dim">
              derived from the word count of each daily `YYYY-MM-DD.md` note.
            </p>
          </div>
        </article>

        {streaks.map((streak, index) => {
          const dates = completedDatesForStreak(streak, dailyIndex)
          const stats = buildStreakStats(dates)
          const values: Record<string, number> = {}
          for (const date of dates) values[date] = 4
          const checkedToday = todayMeta?.completedStreaks.includes(streak.id)
          return (
            <article
              key={streak.id}
              ref={(element) => {
                if (element) cardRefs.current.set(index + 1, element)
                else cardRefs.current.delete(index + 1)
              }}
              onPointerDown={() => setSelectedIndex(index + 1)}
              className={cn(
                'min-w-0 border border-line bg-panel',
                selectedIndex === index + 1 &&
                  activePane === 'streaks' &&
                  'border-blue/50',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-raised px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={cn(
                      'h-2 w-2',
                      streak.color === 'red' ? 'bg-red' : 'bg-blue',
                    )}
                  />
                  <h2 className="marquee-label text-[10px] uppercase tracking-[0.09em] text-fg">
                    {streak.name}
                  </h2>
                  <span className="border border-line px-1 text-[8px] uppercase tracking-[0.05em] text-dim">
                    custom
                  </span>
                  {checkedToday ? (
                    <span className="flex items-center gap-1 text-[8px] uppercase text-blue">
                      <Check size={9} /> done
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-1">
                  {(['blue', 'red'] as const).map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => void onStreakColor(streak.id, color)}
                      className={cn(
                        'h-3 w-3 border transition-transform hover:scale-110',
                        color === 'red' ? 'bg-red' : 'bg-blue',
                        streak.color === color
                          ? 'border-fg'
                          : 'border-transparent opacity-45',
                      )}
                      aria-label={`Set ${streak.name} to ${color}`}
                      title={`${color} accent`}
                    />
                  ))}
                  <IconButton
                    label={`Delete ${streak.name}`}
                    onClick={() => setDeleteTarget(streak)}
                    className="ml-1 h-5 w-5 text-dim hover:text-red"
                  >
                    <Trash2 size={11} />
                  </IconButton>
                </div>
              </div>
              <div className="p-3">
                <div className="mb-3 grid grid-cols-3 gap-px border border-line bg-line">
                  <StatBox label="current" value={stats.current} accent={streak.color} suffix="days" />
                  <StatBox label="longest" value={stats.longest} suffix="days" />
                  <StatBox label="total" value={stats.total} suffix="days" />
                </div>
                <Heatmap
                  values={values}
                  weeks={53}
                  selectedDate={today}
                  color={streak.color}
                  valueText={(key) =>
                    dates.has(key) ? 'completed' : 'not completed'
                  }
                />
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[8px] text-dim">
                    {checkedToday
                      ? 'checked in today'
                      : canCheckToday
                        ? 'not checked in today'
                        : "open today's note to check in"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (canCheckToday) {
                        onToggleStreak(streak, !checkedToday)
                      } else {
                        onOpenToday()
                      }
                    }}
                    className={cn(
                      'text-[8px] uppercase tracking-[0.07em]',
                      checkedToday ? 'text-blue' : 'text-muted hover:text-fg',
                    )}
                  >
                    {checkedToday ? 'uncheck today' : 'check today'} →
                  </button>
                </div>
              </div>
            </article>
          )
        })}

        {streaks.length === 0 ? (
          <div className="flex min-h-[130px] flex-col items-center justify-center border border-dashed border-line bg-panel/40 p-8 text-center xl:col-span-2">
            <Flame size={18} className="text-dim" />
            <p className="mt-3 text-[10px] text-muted">no custom streaks yet.</p>
            <p className="mt-1 max-w-sm text-[9px] leading-5 text-dim">
              Add a repeatable practice. It becomes a checkbox in every daily
              note and a binary heatmap here.
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-4 inline-flex h-7 items-center gap-1.5 border border-line px-2.5 text-[9px] uppercase tracking-[0.07em] text-muted hover:border-line-strong hover:text-fg"
            >
              <Plus size={11} /> create streak
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between border-t border-line bg-panel px-3 py-2 text-[8px] text-dim sm:px-4">
        <span>definitions live in _journal/streaks.md</span>
        {vimEnabled ? (
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1">
              <Keycap>j</Keycap>
              <Keycap>k</Keycap> select
            </span>
            <span className="flex items-center gap-1">
              <Keycap>n</Keycap> new
            </span>
            <span className="flex items-center gap-1">
              <Keycap>t</Keycap> today
            </span>
          </div>
        ) : null}
      </div>

      <Modal
        open={createOpen}
        onClose={() => {
          if (!submitting) setCreateOpen(false)
        }}
        title="New streak"
        eyebrow="streak definition"
        footer={
          <div className="flex items-center justify-between gap-3">
            <p className="hidden text-[8px] text-dim sm:block">
              saved to _journal/streaks.md
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                disabled={submitting}
                className="h-7 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted transition-colors hover:border-line-strong hover:text-fg"
              >
                cancel
              </button>
              <button
                type="submit"
                form="create-streak-form"
                disabled={!draftName.trim() || submitting}
                className="h-7 border border-blue bg-blue px-3 text-[9px] font-semibold uppercase tracking-[0.07em] text-canvas transition-colors hover:bg-blue-bright disabled:opacity-40"
              >
                {submitting ? 'creating…' : 'create streak'}
              </button>
            </div>
          </div>
        }
      >
        <form
          id="create-streak-form"
          onSubmit={submitStreak}
          className="space-y-4 p-4"
        >
          <div>
            <label
              htmlFor="streak-name"
              className="mb-1.5 block text-[9px] uppercase tracking-[0.1em] text-muted"
            >
              name
            </label>
            <div className="flex items-center gap-2 border border-line bg-canvas px-2.5">
              <span className="text-[12px] text-blue">&gt;</span>
              <input
                ref={inputRef}
                id="streak-name"
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                maxLength={60}
                placeholder="morning walk"
                className="terminal-input h-9 min-w-0 flex-1 bg-transparent text-[12px] text-fg outline-none placeholder:text-dim"
              />
            </div>
            <p className="mt-1.5 text-[8px] leading-4 text-dim">
              A checkbox labelled with this name appears under the Streaks
              heading in daily notes.
            </p>
          </div>
          <div>
            <span className="mb-1.5 block text-[9px] uppercase tracking-[0.1em] text-muted">
              accent
            </span>
            <div className="flex gap-2">
              {(['blue', 'red'] as const).map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setDraftColor(color)}
                  className={cn(
                    'flex h-8 flex-1 items-center gap-2 border px-2.5 text-[9px] uppercase tracking-[0.08em] transition-colors',
                    draftColor === color
                      ? color === 'red'
                        ? 'border-red/60 bg-red/10 text-red'
                        : 'border-blue/60 bg-blue/10 text-blue'
                      : 'border-line text-muted hover:border-line-strong',
                  )}
                >
                  <span
                    className={cn(
                      'h-2 w-2',
                      color === 'red' ? 'bg-red' : 'bg-blue',
                    )}
                  />
                  {color}
                  {draftColor === color ? (
                    <Check size={11} className="ml-auto" />
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null)
        }}
        title="Delete streak"
        eyebrow="irreversible"
        widthClass="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
              className="h-7 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted hover:text-fg"
            >
              cancel
            </button>
            <button
              type="button"
              onClick={() => void confirmDelete()}
              disabled={deleting}
              className="h-7 border border-red bg-red px-3 text-[9px] font-semibold uppercase tracking-[0.07em] text-canvas hover:bg-red-dim disabled:opacity-40"
            >
              {deleting ? 'deleting…' : 'delete'}
            </button>
          </div>
        }
      >
        <div className="p-4">
          <p className="text-[11px] leading-5 text-muted">
            Remove{' '}
            <span className="text-fg">{deleteTarget?.name}</span> from the
            streak definitions? Existing checkboxes in daily notes will remain,
            but they will no longer be tracked here.
          </p>
          <pre className="mt-3 border border-line bg-canvas p-2 text-[9px] text-dim">
            {format(new Date(), 'yyyy-MM-dd')}  ::  _journal/streaks.md
          </pre>
        </div>
      </Modal>
    </section>
  )
}

function StatBox({
  label,
  value,
  suffix,
  accent,
}: {
  label: string
  value: number
  suffix: string
  accent?: StreakColor
}) {
  return (
    <div className="bg-canvas px-3 py-2">
      <p className="text-[8px] uppercase tracking-[0.08em] text-dim">{label}</p>
      <p
        className={cn(
          'mt-0.5 text-[16px] font-medium leading-none',
          accent === 'red' ? 'text-red' : accent === 'blue' ? 'text-blue' : 'text-fg',
        )}
      >
        {value}
        <span className="ml-1 text-[8px] font-normal text-dim">{suffix}</span>
      </p>
    </div>
  )
}
