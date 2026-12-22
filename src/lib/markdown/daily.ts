import { format } from 'date-fns'
import type { DailyMeta, StreakDefinition } from '@/types'
import { dateFromKey, formatDailyHeading, isValidDateKey } from '@/lib/date'
import { wordCount } from '@/lib/utils'
import { completedStreakIds } from './streaks'
import { parseTasks, taskProgress } from './tasks'

export const DAILY_TEMPLATE_PATH = '_journal/daily-template.md'

export const DEFAULT_DAILY_TEMPLATE = `---
date: {{date}}
type: daily
---

# {{heading}}

## Tasks

- [ ]

## Journal


## Streaks

{{streaks}}
`

export function dailyDateFromPath(path: string): string | null {
  const filename = path.split('/').pop() ?? ''
  const match = filename.match(/^(\d{4}-\d{2}-\d{2})\.md$/i)
  if (!match || !isValidDateKey(match[1])) return null
  return match[1]
}

export function buildDailyMeta(
  path: string,
  markdown: string,
  definitions: StreakDefinition[],
): DailyMeta | null {
  const date = dailyDateFromPath(path)
  if (!date) return null
  const tasks = parseTasks(markdown)
  const progress = taskProgress(tasks)
  return {
    date,
    path,
    words: wordCount(markdown),
    tasksDone: progress.done,
    tasksTotal: progress.total,
    completedStreaks: completedStreakIds(markdown, definitions),
  }
}

function renderStreaks(definitions: StreakDefinition[]): string {
  if (definitions.length === 0) return '- [ ]'
  return definitions.map((streak) => `- [ ] ${streak.name}`).join('\n')
}

export function renderDailyTemplate(
  template: string,
  key: string,
  definitions: StreakDefinition[],
): string {
  const date = dateFromKey(key)
  const heading = formatDailyHeading(date)
  const source = template.trim() ? template : DEFAULT_DAILY_TEMPLATE
  const rendered = source
    .replace(/\r\n/g, '\n')
    .replace(/\{\{\s*date\s*:\s*([^}]+?)\s*\}\}/gi, (_match, pattern) => {
      try {
        return format(date, String(pattern).trim())
      } catch {
        return key
      }
    })
    .replace(/\{\{\s*date\s*\}\}/gi, key)
    .replace(/\{\{\s*(?:heading|title)\s*\}\}/gi, heading)
    .replace(/\{\{\s*streaks\s*\}\}/gi, renderStreaks(definitions))

  return rendered.endsWith('\n') ? rendered : `${rendered}\n`
}

export function createDailyNote(
  key: string,
  definitions: StreakDefinition[],
  template: string = DEFAULT_DAILY_TEMPLATE,
): string {
  return renderDailyTemplate(template, key, definitions)
}
