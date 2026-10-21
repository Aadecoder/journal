import { useEffect, useMemo, useRef } from 'react'
import { format } from 'date-fns'
import type { StreakColor } from '@/types'
import { cn } from '@/lib/utils'
import { dateKey, heatmapGrid, todayKey } from '@/lib/date'

interface HeatmapProps {
  values: Record<string, number>
  weeks?: number
  endDate?: Date
  color?: StreakColor
  onSelectDate?: (date: string) => void
  selectedDate?: string | null
  compact?: boolean
  valueText?: (date: string) => string
  className?: string
}

const scales: Record<StreakColor, string[]> = {
  blue: [
    '#141a22',
    'rgba(88, 166, 255, 0.22)',
    'rgba(88, 166, 255, 0.42)',
    'rgba(88, 166, 255, 0.68)',
    '#58a6ff',
  ],
  red: [
    '#1c1719',
    'rgba(248, 81, 73, 0.21)',
    'rgba(248, 81, 73, 0.42)',
    'rgba(248, 81, 73, 0.68)',
    '#f85149',
  ],
}

function monthLabels(weeks: Date[][]): Array<string | null> {
  let lastMonth = -1
  return weeks.map((week) => {
    const sample = week[3] ?? week[0]
    const month = sample.getMonth()
    if (month === lastMonth) return null
    lastMonth = month
    return format(sample, 'MMM')
  })
}

export function Heatmap({
  values,
  weeks = 53,
  endDate = new Date(),
  color = 'blue',
  onSelectDate,
  selectedDate,
  compact = false,
  valueText,
  className,
}: HeatmapProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const cellSize = compact ? 9 : 11
  const gap = compact ? 2 : 3
  const { days } = useMemo(
    () => heatmapGrid(endDate, weeks),
    [endDate, weeks],
  )
  const weekChunks = useMemo(() => {
    const chunks: Date[][] = []
    for (let index = 0; index < days.length; index += 7) {
      chunks.push(days.slice(index, index + 7))
    }
    return chunks
  }, [days])
  const labels = useMemo(() => monthLabels(weekChunks), [weekChunks])
  const today = todayKey()
  const scale = scales[color]

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    scroller.scrollLeft = scroller.scrollWidth
  }, [weeks])

  return (
    <div className={cn('w-full', className)}>
      <div className="flex gap-2">
        <div
          className="grid shrink-0 grid-rows-7 pb-1 text-[8px] text-dim"
          style={{
            gap,
            paddingTop: compact ? 15 : 17,
            width: compact ? 17 : 19,
          }}
          aria-hidden="true"
        >
          <span />
          <span className="leading-none">Mon</span>
          <span />
          <span className="leading-none">Wed</span>
          <span />
          <span className="leading-none">Fri</span>
          <span />
        </div>
        <div
          ref={scrollerRef}
          className="min-w-0 flex-1 overflow-x-auto pb-1"
        >
          <div className="w-max">
            <div
              className="flex"
              style={{ gap, height: compact ? 13 : 15 }}
              aria-hidden="true"
            >
              {weekChunks.map((week, index) => (
                <div
                  key={dateKey(week[0])}
                  className="relative shrink-0"
                  style={{ width: cellSize }}
                >
                  {labels[index] ? (
                    <span className="absolute left-0 top-0 text-[8px] uppercase tracking-[0.04em] text-dim">
                      {labels[index]}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
            <div
              className="grid grid-flow-col grid-rows-7"
              style={{ gap }}
            >
              {days.map((day) => {
                const key = dateKey(day)
                const value = values[key] ?? 0
                const level = Math.max(0, Math.min(4, value))
                const future = key > today
                const selected = selectedDate === key
                const isToday = key === today
                const background = future ? 'transparent' : scale[level]
                const title = future
                  ? 'future'
                  : valueText
                    ? `${format(day, 'EEE d MMM yyyy')} · ${valueText(key)}`
                    : `${format(day, 'EEE d MMM yyyy')} · ${level > 0 ? 'active' : 'empty'}`
                return (
                  <button
                    key={key}
                    type="button"
                    tabIndex={-1}
                    title={title}
                    aria-label={title}
                    disabled={future}
                    onClick={
                      onSelectDate && !future
                        ? () => onSelectDate(key)
                        : undefined
                    }
                    className={cn(
                      'block border border-transparent transition-[outline,filter]',
                      !future &&
                        'hover:brightness-125 focus-visible:outline focus-visible:outline-1 focus-visible:outline-blue',
                      future && 'cursor-default opacity-20',
                      selected && 'outline outline-1 outline-offset-1 outline-blue',
                      isToday && !selected && 'border-line-strong',
                      onSelectDate && !future && 'cursor-pointer',
                    )}
                    style={{
                      width: cellSize,
                      height: cellSize,
                      backgroundColor: background,
                    }}
                  />
                )
              })}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[8px] text-dim">
        <span>less</span>
        {scale.map((background, index) => (
          <span
            key={background}
            className="block h-2 w-2"
            style={{ backgroundColor: background }}
            title={index === 0 ? 'none' : `${index}/4`}
          />
        ))}
        <span>more</span>
      </div>
    </div>
  )
}
