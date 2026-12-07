import type { StreakDefinition } from '@/types'
import { formatLongDate } from '@/lib/date'
import { wordCount } from '@/lib/utils'
import { splitFrontmatter } from './frontmatter'
import { completedStreakIds } from './streaks'
import { parseTasks } from './tasks'

const AI_REFLECTION_TITLE = 'ai reflection'
const HEADING_PATTERN = /^(#{1,6})\s+(.+?)\s*#*\s*$/
const FENCE_PATTERN = /^\s*(```|~~~)/
const TODAY_CHAR_LIMIT = 12000
const PREVIOUS_CHAR_LIMIT = 5000

export interface ReflectionNoteSource {
  date: string
  path: string
  content: string
}

export interface ReflectionContextInput {
  today: ReflectionNoteSource
  previous: ReflectionNoteSource[]
  streaks: StreakDefinition[]
}

interface Heading {
  index: number
  level: number
  text: string
}

interface AiSection {
  headingLine: number
  start: number
  end: number
}

function markdownHeadings(lines: string[]): Heading[] {
  const headings: Heading[] = []
  let fence: string | null = null

  for (let index = 0; index < lines.length; index += 1) {
    const fenceMatch = lines[index].match(FENCE_PATTERN)
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1]
      else if (fence === fenceMatch[1]) fence = null
      continue
    }
    if (fence) continue

    const match = lines[index].match(HEADING_PATTERN)
    if (!match) continue
    headings.push({ index, level: match[1].length, text: match[2].trim() })
  }

  return headings
}

function findAiReflectionSection(markdown: string): AiSection | null {
  const lines = markdown.split('\n')
  const headings = markdownHeadings(lines)
  const heading = headings.find(
    (candidate) =>
      candidate.level === 2 &&
      candidate.text.toLowerCase() === AI_REFLECTION_TITLE,
  )
  if (!heading) return null

  const next = headings.find(
    (candidate) =>
      candidate.index > heading.index && candidate.level <= heading.level,
  )
  return {
    headingLine: heading.index,
    start: heading.index,
    end: next?.index ?? lines.length,
  }
}

export function stripAiReflection(markdown: string): string {
  const section = findAiReflectionSection(markdown)
  if (!section) return markdown
  const lines = markdown.split('\n')
  lines.splice(
    section.headingLine,
    section.end - section.headingLine,
  )
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()
}

function clipContent(content: string, limit: number): string {
  const trimmed = content.trim()
  if (trimmed.length <= limit) return trimmed
  const headLength = Math.floor(limit * 0.65)
  const tailLength = limit - headLength - 48
  return `${trimmed.slice(0, headLength)}\n\n[…content truncated…]\n\n${trimmed.slice(-tailLength)}`
}

function noteBody(content: string): string {
  const { body } = splitFrontmatter(content)
  return stripAiReflection(body).trim()
}

function streakSummary(
  content: string,
  definitions: StreakDefinition[],
): string {
  if (definitions.length === 0) return 'No custom streaks defined.'
  const completed = new Set(completedStreakIds(content, definitions))
  return definitions
    .map(
      (definition) =>
        `${definition.name}: ${completed.has(definition.id) ? 'complete' : 'missed'}`,
    )
    .join('; ')
}

function taskSummary(content: string): {
  summary: string
  unfinished: string[]
} {
  const tasks = parseTasks(content)
  const done = tasks.filter((task) => task.checked).length
  const unfinished = tasks
    .filter((task) => !task.checked)
    .map((task) => task.text.trim())
    .filter(Boolean)
  return {
    summary:
      tasks.length > 0
        ? `${done}/${tasks.length} complete`
        : 'No tasks recorded under a Tasks heading.',
    unfinished,
  }
}

function renderNote(
  source: ReflectionNoteSource,
  limit: number,
  streakDefinitions: StreakDefinition[],
): string {
  const body = noteBody(source.content)
  const tasks = taskSummary(source.content)
  const lines = [
    `### ${source.date} · ${formatLongDate(source.date)}`,
    `- Path: \`${source.path}\``,
    `- Words: ${wordCount(body)}`,
    `- Tasks: ${tasks.summary}`,
    `- Streaks: ${streakSummary(source.content, streakDefinitions)}`,
  ]
  if (tasks.unfinished.length > 0) {
    lines.push(
      `- Unfinished tasks: ${tasks.unfinished.map((task) => `"${task}"`).join(', ')}`,
    )
  }
  lines.push('', clipContent(body, limit))
  return lines.join('\n')
}

/**
 * Builds the local, token-bounded evidence package sent to Ollama. Existing AI
 * reflections are excluded so regenerating does not train the model on its own
 * prior output.
 */
export function buildReflectionContext({
  today,
  previous,
  streaks,
}: ReflectionContextInput): string {
  const orderedPrevious = [...previous].sort((a, b) =>
    a.date.localeCompare(b.date),
  )
  const lines = [
    '# Local journal context',
    '',
    '## Streak definitions',
    streaks.length > 0
      ? streaks
          .map(
            (streak) => `- ${streak.name} (id: ${streak.id})`,
          )
          .join('\n')
      : 'No custom streaks defined.',
    '',
    '## Today',
    renderNote(today, TODAY_CHAR_LIMIT, streaks),
  ]

  if (orderedPrevious.length > 0) {
    lines.push('', '## Previous days', '')
    for (const source of orderedPrevious) {
      lines.push(
        renderNote(source, PREVIOUS_CHAR_LIMIT, streaks),
        '',
      )
    }
  }

  return lines.join('\n').trim()
}

function normalizeHeadings(text: string): string {
  let fence: string | null = null
  return text
    .split('\n')
    .map((line) => {
      const fenceMatch = line.match(FENCE_PATTERN)
      if (fenceMatch) {
        if (!fence) fence = fenceMatch[1]
        else if (fence === fenceMatch[1]) fence = null
        return line
      }
      if (fence) return line
      return line.replace(/^(#{1,2})\s+/, '### ')
    })
    .join('\n')
}

export function normalizeAiReflection(raw: string): string {
  let text = raw.replace(/\r\n/g, '\n').trim()
  const fenced = text.match(
    /^```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/i,
  )
  if (fenced) text = fenced[1].trim()

  text = text
    .replace(/^#{1,6}\s+ai reflection\s*#*\s*\n+/i, '')
    .replace(/^#{1,6}\s+ai reflection\s*#*\s*$/i, '')
    .trim()

  return normalizeHeadings(text).trim()
}

/**
 * Adds or replaces the `## AI Reflection` section while preserving every other
 * part of the daily entry exactly where it was.
 */
export function upsertAiReflection(
  markdown: string,
  reflection: string,
): string {
  const clean = normalizeAiReflection(reflection)
  if (!clean) return markdown

  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const section = findAiReflectionSection(markdown)
  const block = [
    '## AI Reflection',
    '',
    ...clean.split('\n'),
  ]

  if (!section) {
    const base = markdown
      .replace(/\r\n/g, '\n')
      .trimEnd()
    if (!base) return `${block.join('\n')}\n`
    return `${base}\n\n${block.join('\n')}\n`
  }

  const before = lines.slice(0, section.headingLine)
  const after = lines.slice(section.end)
  const next = [...before, ...block]

  if (after.length > 0) {
    while (next.length > 0 && next[next.length - 1] === '') next.pop()
    next.push('', ...after)
  } else {
    next.push('')
  }

  return next.join('\n')
}
