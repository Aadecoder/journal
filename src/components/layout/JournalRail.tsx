import { useMemo } from 'react'
import type {
  ActiveNote,
  DailyMeta,
  Pane,
  StreakDefinition,
  VimMode,
} from '@/types'
import { completedStreakIds } from '@/lib/markdown/streaks'
import { journalActivityLevel, todayKey } from '@/lib/date'
import { MiniCalendar } from '@/components/calendar/MiniCalendar'
import { TaskPanel } from '@/components/tasks/TaskPanel'
import { StreakChecklist } from '@/components/streaks/StreakChecklist'
import { Heatmap } from '@/components/heatmap/Heatmap'

interface JournalRailProps {
  activeNote: ActiveNote | null
  dailyIndex: Record<string, DailyMeta>
  streaks: StreakDefinition[]
  selectedDate: string
  activePane: Pane
  keyboardEnabled: boolean
  vimEnabled: boolean
  mode: VimMode
  onSelectDate: (date: string) => void
  onOpenDate: (date: string) => void
  onOpenToday: () => void
  onActivateTasks: () => void
  onModeChange: (mode: VimMode) => void
  onToggleTask: (line: number, checked: boolean) => void
  onAddTask: (text: string) => void
  onDeleteTask: (line: number) => void
  onToggleStreak: (definition: StreakDefinition, completed: boolean) => void
}

export function JournalRail({
  activeNote,
  dailyIndex,
  streaks,
  selectedDate,
  activePane,
  keyboardEnabled,
  vimEnabled,
  mode,
  onSelectDate,
  onOpenDate,
  onOpenToday,
  onActivateTasks,
  onModeChange,
  onToggleTask,
  onAddTask,
  onDeleteTask,
  onToggleStreak,
}: JournalRailProps) {
  const completedIds = useMemo(
    () =>
      activeNote ? completedStreakIds(activeNote.content, streaks) : [],
    [activeNote, streaks],
  )
  const canCheck = Boolean(activeNote?.date)
  const heatmapValues = useMemo(() => {
    const values: Record<string, number> = {}
    for (const meta of Object.values(dailyIndex)) {
      values[meta.date] = journalActivityLevel(meta.words)
    }
    return values
  }, [dailyIndex])

  return (
    <aside className="hidden w-[332px] shrink-0 flex-col overflow-y-auto border-l border-line bg-panel xl:flex">
      <MiniCalendar
        selectedDate={selectedDate}
        dailyIndex={dailyIndex}
        onSelectDate={onSelectDate}
        onOpenDate={onOpenDate}
      />
      <TaskPanel
        notePath={activeNote?.path ?? null}
        content={activeNote?.content ?? ''}
        activePane={activePane}
        keyboardEnabled={keyboardEnabled}
        vimEnabled={vimEnabled}
        mode={mode}
        className="max-h-[360px] flex-none"
        onToggle={onToggleTask}
        onAdd={onAddTask}
        onDelete={onDeleteTask}
        onActivate={onActivateTasks}
        onModeChange={onModeChange}
        onOpenToday={onOpenToday}
      />
      <StreakChecklist
        className="border-b border-line"
        streaks={streaks}
        completedIds={completedIds}
        disabled={!canCheck}
        onToggle={onToggleStreak}
        onOpenToday={onOpenToday}
      />
      <section className="border-b border-line bg-panel p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[9px] uppercase tracking-[0.13em] text-muted">
            journal activity
          </span>
          <span className="text-[8px] text-dim">26 weeks</span>
        </div>
        <Heatmap
          values={heatmapValues}
          weeks={26}
          compact
          selectedDate={activeNote?.date ?? selectedDate}
          onSelectDate={onOpenDate}
          valueText={(key) => `${dailyIndex[key]?.words ?? 0} words`}
        />
        <button
          type="button"
          onClick={() => onOpenDate(todayKey())}
          className="mt-2 w-full border border-line px-2 py-1.5 text-[8px] uppercase tracking-[0.08em] text-dim transition-colors hover:border-line-strong hover:text-muted"
        >
          open today&apos;s entry
        </button>
      </section>
      <div className="mt-auto flex items-center justify-between px-3 py-2 text-[8px] text-dim">
        <span>local markdown</span>
        <span className="flex items-center gap-1">
          <span className="h-1 w-1 animate-pulse bg-blue" /> autosave
        </span>
      </div>
    </aside>
  )
}
