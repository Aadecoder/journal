import type { DailyTask } from '@/types'

const TASK_PATTERN = /^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$/
const HEADING_PATTERN = /^(#{1,6})\s+(.+?)\s*#*\s*$/

interface Section {
  headingLine: number
  start: number
  end: number
  level: number
}

function findTasksSection(lines: string[]): Section | null {
  let fence: string | null = null

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const fenceMatch = line.match(/^\s*(```|~~~)/)
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1]
      else if (fence === fenceMatch[1]) fence = null
      continue
    }
    if (fence) continue

    const heading = line.match(HEADING_PATTERN)
    if (!heading) continue
    if (!heading[2].toLowerCase().includes('task')) continue

    const level = heading[1].length
    let end = lines.length
    let nestedFence: string | null = null

    for (let next = index + 1; next < lines.length; next += 1) {
      const candidate = lines[next]
      const nestedFenceMatch = candidate.match(/^\s*(```|~~~)/)
      if (nestedFenceMatch) {
        if (!nestedFence) nestedFence = nestedFenceMatch[1]
        else if (nestedFence === nestedFenceMatch[1]) nestedFence = null
        continue
      }
      if (nestedFence) continue
      const nextHeading = candidate.match(HEADING_PATTERN)
      if (nextHeading && nextHeading[1].length <= level) {
        end = next
        break
      }
    }

    return { headingLine: index, start: index + 1, end, level }
  }

  return null
}

export function parseTasks(markdown: string): DailyTask[] {
  const lines = markdown.split('\n')
  const section = findTasksSection(lines)
  const taskLines: Array<{ index: number; line: string }> = []
  let fence: string | null = null

  for (let index = 0; index < lines.length; index += 1) {
    if (section && (index <= section.headingLine || index >= section.end)) {
      continue
    }

    const line = lines[index]
    const fenceMatch = line.match(/^\s*(```|~~~)/)
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1]
      else if (fence === fenceMatch[1]) fence = null
      continue
    }
    if (fence) continue
    if (TASK_PATTERN.test(line)) taskLines.push({ index, line })
  }

  return taskLines.map(({ index, line }) => {
    const match = line.match(TASK_PATTERN)!
    return {
      line: index,
      checked: match[2].toLowerCase() === 'x',
      text: match[3].trim(),
    }
  })
}

export function toggleTask(
  markdown: string,
  lineNumber: number,
  checked: boolean,
): string {
  const lines = markdown.split('\n')
  const line = lines[lineNumber]
  if (!line) return markdown
  const match = line.match(TASK_PATTERN)
  if (!match) return markdown
  lines[lineNumber] = line.replace(
    TASK_PATTERN,
    `${match[1]}- [${checked ? 'x' : ' '}] ${match[3]}`,
  )
  return lines.join('\n')
}

export function addTask(markdown: string, text: string): string {
  const cleanText = text.replace(/\s+/g, ' ').trim()
  if (!cleanText) return markdown

  const lines = markdown.split('\n')
  const section = findTasksSection(lines)
  const taskLine = `- [ ] ${cleanText}`

  if (!section) {
    const suffix = markdown.endsWith('\n') ? '' : '\n'
    return `${markdown}${suffix}\n## Tasks\n\n${taskLine}\n`
  }

  let insertAt = section.end
  while (insertAt > section.start && lines[insertAt - 1]?.trim() === '') {
    insertAt -= 1
  }

  const needsLeadingBlank =
    insertAt > section.start && lines[insertAt - 1]?.trim() !== ''
  const inserted = needsLeadingBlank ? ['', taskLine] : [taskLine]

  if (insertAt === section.start) inserted.unshift('')
  lines.splice(insertAt, 0, ...inserted)
  return lines.join('\n')
}

export function deleteTask(markdown: string, lineNumber: number): string {
  const lines = markdown.split('\n')
  if (!TASK_PATTERN.test(lines[lineNumber] ?? '')) return markdown
  lines.splice(lineNumber, 1)
  return lines.join('\n')
}

export function taskProgress(tasks: DailyTask[]): {
  done: number
  total: number
} {
  return {
    done: tasks.filter((task) => task.checked).length,
    total: tasks.length,
  }
}
