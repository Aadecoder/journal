import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parse,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns'

export const DATE_KEY_FORMAT = 'yyyy-MM-dd'
export const WEEK_STARTS_ON = 1 as const

export function dateKey(date: Date): string {
  return format(date, DATE_KEY_FORMAT)
}

export function dateFromKey(key: string): Date {
  return parse(key, DATE_KEY_FORMAT, new Date())
}

export function todayKey(): string {
  return dateKey(new Date())
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false
  const parsed = dateFromKey(key)
  return !Number.isNaN(parsed.getTime()) && dateKey(parsed) === key
}

export function formatDailyHeading(date: Date): string {
  return format(date, 'EEEE, d MMMM yyyy')
}

export function formatLongDate(key: string): string {
  return format(dateFromKey(key), 'EEEE, d MMMM yyyy')
}

export function formatShortDate(key: string): string {
  return format(dateFromKey(key), 'd MMM yyyy')
}

export function formatMonth(date: Date): string {
  return format(date, 'MMMM yyyy')
}

export function calendarGrid(month: Date): Date[] {
  const start = startOfWeek(startOfMonth(month), {
    weekStartsOn: WEEK_STARTS_ON,
  })
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

export function monthRange(month: Date): { start: Date; end: Date } {
  return { start: startOfMonth(month), end: endOfMonth(month) }
}

export function heatmapGrid(
  end = new Date(),
  weeks = 53,
): { start: Date; days: Date[] } {
  const alignedEnd = endOfWeek(end, { weekStartsOn: WEEK_STARTS_ON })
  const start = startOfWeek(subDays(alignedEnd, weeks * 7 - 1), {
    weekStartsOn: WEEK_STARTS_ON,
  })
  const totalDays = differenceInCalendarDays(alignedEnd, start) + 1
  return {
    start,
    days: Array.from({ length: totalDays }, (_, index) =>
      addDays(start, index),
    ),
  }
}

export function currentYearRange(): { start: Date; end: Date } {
  const now = new Date()
  return {
    start: new Date(now.getFullYear(), 0, 1),
    end: new Date(now.getFullYear(), 11, 31),
  }
}

export function monthLabelDays(month: Date): boolean {
  return isSameMonth(month, new Date())
}

export function sameDay(a: Date, b: Date): boolean {
  return isSameDay(a, b)
}

export function shiftMonth(month: Date, amount: number): Date {
  return addMonths(month, amount)
}

export function eachDay(start: Date, end: Date): Date[] {
  const days: Date[] = []
  let cursor = start
  while (differenceInCalendarDays(end, cursor) >= 0) {
    days.push(cursor)
    cursor = addDays(cursor, 1)
  }
  return days
}

export function journalActivityLevel(words: number): number {
  if (words <= 0) return 0
  if (words < 100) return 1
  if (words < 300) return 2
  if (words < 700) return 3
  return 4
}
