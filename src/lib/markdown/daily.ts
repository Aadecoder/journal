import type { DailyMeta, StreakDefinition } from '@/types'
import { dateFromKey, formatDailyHeading, isValidDateKey } from '@/lib/date'
import { wordCount } from '@/lib/utils'
import { completedStreakIds } from './streaks'
import { parseTasks, taskProgress } from './tasks'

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

export function createDailyNote(
  key: string,
  definitions: StreakDefinition[],
): string {
  const date = dateFromKey(key)
  const streakList =
    definitions.length > 0
      ? definitions.map((streak) => `- [ ] ${streak.name}`).join('\n')
      : '- [ ] '
  return `---
date: ${key}
type: daily
---

# ${formatDailyHeading(date)}

## Tasks

- [ ] 

## Journal



## Streaks

${streakList}
`
}
