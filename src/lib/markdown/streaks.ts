import type {
  DailyMeta,
  StreakColor,
  StreakDefinition,
  StreakStats,
} from '@/types'
import { differenceInCalendarDays } from 'date-fns'
import { dateFromKey } from '@/lib/date'
import { splitFrontmatter, withFrontmatter } from './frontmatter'
import { slugify } from '@/lib/utils'

const HEADING_PATTERN = /^(#{1,6})\s+(.+?)\s*#*\s*$/
const TASK_PATTERN = /^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$/

export const DEFAULT_STREAK_CONFIG = `---
type: streaks
streaks: []
---

# Streak definitions

Custom streaks live in this file. Edit them from the Streaks view or by
changing the YAML above. Each day's completion is stored as a Markdown
checkbox under the "Streaks" heading in that day's note.
`

function normalizeLabel(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
}

export function parseStreakConfig(markdown: string): StreakDefinition[] {
  const { data } = splitFrontmatter(markdown)
  const raw = Array.isArray(data.streaks) ? data.streaks : []
  const seen = new Set<string>()
  const definitions: StreakDefinition[] = []

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const name =
      typeof record.name === 'string' ? record.name.trim() : ''
    if (!name) continue
    const idSource =
      typeof record.id === 'string' && record.id.trim()
        ? record.id.trim()
        : slugify(name)
    const id = slugify(idSource) || slugify(name)
    if (!id || seen.has(id)) continue
    const color: StreakColor = record.color === 'red' ? 'red' : 'blue'
    seen.add(id)
    definitions.push({ id, name, color })
  }

  return definitions
}

export function serializeStreakConfig(
  definitions: StreakDefinition[],
): string {
  return withFrontmatter(
    {
      type: 'streaks',
      streaks: definitions.map(({ id, name, color }) => ({
        id,
        name,
        color,
      })),
    },
    `# Streak definitions

Custom streaks live in this file. Edit them from the Streaks view or by
changing the YAML above. Each day's completion is stored as a Markdown
checkbox under the "Streaks" heading in that day's note.
`,
  )
}

interface Section {
  headingLine: number
  start: number
  end: number
}

function findStreakSection(lines: string[]): Section | null {
  for (let index = 0; index < lines.length; index += 1) {
    const heading = lines[index].match(HEADING_PATTERN)
    if (!heading) continue
    const normalized = heading[2].toLowerCase()
    if (!normalized.includes('streak') && !normalized.includes('habit')) {
      continue
    }
    const level = heading[1].length
    let end = lines.length
    for (let next = index + 1; next < lines.length; next += 1) {
      const nextHeading = lines[next].match(HEADING_PATTERN)
      if (nextHeading && nextHeading[1].length <= level) {
        end = next
        break
      }
    }
    return { headingLine: index, start: index + 1, end }
  }
  return null
}

function streakMatches(value: string, definition: StreakDefinition): boolean {
  const normalized = normalizeLabel(value)
  return (
    normalized === normalizeLabel(definition.name) ||
    normalized === normalizeLabel(definition.id) ||
    normalized === normalizeLabel(definition.id.replace(/-/g, ' '))
  )
}

export function completedStreakIds(
  markdown: string,
  definitions: StreakDefinition[],
): string[] {
  if (definitions.length === 0) return []
  const lines = markdown.split('\n')
  const section = findStreakSection(lines)
  if (!section) return []

  const completed = new Set<string>()
  for (let index = section.start; index < section.end; index += 1) {
    const match = lines[index].match(TASK_PATTERN)
    if (!match || match[2].toLowerCase() !== 'x') continue
    const taskText = match[3].trim()
    const definition = definitions.find((candidate) =>
      streakMatches(taskText, candidate),
    )
    if (definition) completed.add(definition.id)
  }
  return [...completed]
}

export function toggleDailyStreak(
  markdown: string,
  definition: StreakDefinition,
  completed: boolean,
): string {
  const lines = markdown.split('\n')
  const section = findStreakSection(lines)
  const checkbox = completed ? 'x' : ' '

  if (!section) {
    const suffix = markdown.endsWith('\n') ? '' : '\n'
    return `${markdown}${suffix}\n## Streaks\n\n- [${checkbox}] ${definition.name}\n`
  }

  for (let index = section.start; index < section.end; index += 1) {
    const match = lines[index].match(TASK_PATTERN)
    if (!match) continue
    if (!streakMatches(match[3].trim(), definition)) continue
    lines[index] = `${match[1]}- [${checkbox}] ${match[3].trim()}`
    return lines.join('\n')
  }

  let insertAt = section.end
  while (insertAt > section.start && lines[insertAt - 1]?.trim() === '') {
    insertAt -= 1
  }
  const entry = `- [${checkbox}] ${definition.name}`
  if (insertAt === section.start) lines.splice(insertAt, 0, '', entry)
  else lines.splice(insertAt, 0, entry)
  return lines.join('\n')
}

export function ensureStreakSection(
  markdown: string,
  definitions: StreakDefinition[],
): string {
  if (findStreakSection(markdown.split('\n'))) return markdown
  const lines = definitions.map(
    (definition) => `- [ ] ${definition.name}`,
  )
  const suffix = markdown.endsWith('\n') ? '' : '\n'
  return `${markdown}${suffix}\n## Streaks\n\n${lines.join('\n')}\n`
}

export function completedDatesForStreak(
  definition: StreakDefinition,
  dailyIndex: Record<string, DailyMeta>,
): Set<string> {
  const dates = new Set<string>()
  for (const meta of Object.values(dailyIndex)) {
    if (meta.completedStreaks.includes(definition.id)) dates.add(meta.date)
  }
  return dates
}

export function journalCompletionDates(
  dailyIndex: Record<string, DailyMeta>,
): Set<string> {
  return new Set(
    Object.values(dailyIndex)
      .filter((meta) => meta.words > 0)
      .map((meta) => meta.date),
  )
}

export function buildStreakStats(
  completedDates: Set<string>,
  today = new Date(),
): StreakStats {
  if (completedDates.size === 0) {
    return { current: 0, longest: 0, total: 0 }
  }

  const sorted = [...completedDates].sort()
  let longest = 1
  let run = 1

  for (let index = 1; index < sorted.length; index += 1) {
    const gap = differenceInCalendarDays(
      dateFromKey(sorted[index]),
      dateFromKey(sorted[index - 1]),
    )
    if (gap === 1) run += 1
    else run = 1
    longest = Math.max(longest, run)
  }

  const todayKeyValue = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-')

  let cursor = completedDates.has(todayKeyValue)
    ? dateFromKey(todayKeyValue)
    : new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  let current = 0

  while (
    completedDates.has(
      [
        cursor.getFullYear(),
        String(cursor.getMonth() + 1).padStart(2, '0'),
        String(cursor.getDate()).padStart(2, '0'),
      ].join('-'),
    )
  ) {
    current += 1
    cursor = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate() - 1,
    )
  }

  return { current, longest, total: completedDates.size }
}
