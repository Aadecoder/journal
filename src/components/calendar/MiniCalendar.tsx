import { useEffect, useMemo, useState } from 'react'
import {
  addMonths,
  format,
  isSameMonth,
  startOfMonth,
} from 'date-fns'
import { ChevronLeft, ChevronRight, Dot } from 'lucide-react'
import type { DailyMeta } from '@/types'
import { calendarGrid, dateFromKey, dateKey, todayKey } from '@/lib/date'
import { cn } from '@/lib/utils'
import { IconButton } from '@/components/ui/IconButton'

interface MiniCalendarProps {
  selectedDate: string
  dailyIndex: Record<string, DailyMeta>
  onSelectDate: (date: string) => void
  onOpenDate: (date: string) => void
}

const weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export function MiniCalendar({
  selectedDate,
  dailyIndex,
  onSelectDate,
  onOpenDate,
}: MiniCalendarProps) {
  const [month, setMonth] = useState(() =>
    startOfMonth(dateFromKey(selectedDate)),
  )
  useEffect(() => {
    const selectedMonth = startOfMonth(dateFromKey(selectedDate))
    setMonth((current) =>
      isSameMonth(selectedMonth, current) ? current : selectedMonth,
    )
  }, [selectedDate])

  const days = useMemo(() => calendarGrid(month), [month])
  const today = todayKey()

  const changeMonth = (delta: number) => {
    setMonth((current) => addMonths(current, delta))
  }

  return (
    <section className="border-b border-line bg-panel">
      <div className="flex h-8 items-center justify-between border-b border-line bg-raised px-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] uppercase tracking-[0.13em] text-muted">
            calendar
          </span>
          <button
            type="button"
            onClick={() => {
              setMonth(startOfMonth(new Date()))
              onSelectDate(today)
            }}
            className="text-[8px] text-dim transition-colors hover:text-blue"
            title="Jump to today"
          >
            [today]
          </button>
        </div>
        <div className="flex items-center">
          <IconButton
            label="Previous month"
            onClick={() => changeMonth(-1)}
            className="h-5 w-5"
          >
            <ChevronLeft size={12} />
          </IconButton>
          <span className="w-[88px] text-center text-[9px] uppercase tracking-[0.06em] text-fg">
            {format(month, 'MMM yyyy')}
          </span>
          <IconButton
            label="Next month"
            onClick={() => changeMonth(1)}
            className="h-5 w-5"
          >
            <ChevronRight size={12} />
          </IconButton>
        </div>
      </div>

      <div className="px-2.5 pb-2.5 pt-2">
        <div className="mb-1 grid grid-cols-7 text-center text-[8px] uppercase tracking-[0.08em] text-dim">
          {weekdays.map((day, index) => (
            <span key={`${day}-${index}`}>{day}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-0.5">
          {days.map((day) => {
            const key = dateKey(day)
            const outside = !isSameMonth(day, month)
            const selected = key === selectedDate
            const isToday = key === today
            const meta = dailyIndex[key]
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (!isSameMonth(day, month)) setMonth(startOfMonth(day))
                  onSelectDate(key)
                  onOpenDate(key)
                }}
                aria-label={`${format(day, 'EEEE d MMMM yyyy')}${
                  meta ? ', daily note exists' : ''
                }`}
                className={cn(
                  'relative flex h-[23px] items-center justify-center text-[9px] transition-colors',
                  outside ? 'text-dim/40 hover:text-muted' : 'text-muted',
                  !selected && 'hover:bg-raised hover:text-fg',
                  selected && 'bg-blue font-semibold text-canvas',
                  isToday && !selected && 'font-semibold text-blue',
                  isToday && !selected && 'border border-blue/35',
                )}
              >
                {format(day, 'd')}
                {meta ? (
                  <span
                    className={cn(
                      'absolute bottom-[2px] left-1/2 h-[2px] w-[2px] -translate-x-1/2',
                      selected ? 'bg-canvas' : 'bg-blue',
                      meta.tasksTotal > 0 &&
                        meta.tasksDone === meta.tasksTotal &&
                        !selected &&
                        'bg-red',
                    )}
                  />
                ) : null}
              </button>
            )
          })}
        </div>
        <div className="mt-2 flex items-center justify-between text-[8px] text-dim">
          <span className="flex items-center gap-0.5">
            <Dot size={10} className="text-blue" /> note exists
          </span>
          <span>{Object.keys(dailyIndex).length} entries</span>
        </div>
      </div>
    </section>
  )
}
