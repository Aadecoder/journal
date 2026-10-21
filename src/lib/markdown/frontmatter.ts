import { parse, stringify } from 'yaml'

export interface FrontmatterSplit {
  data: Record<string, unknown>
  body: string
  hasFrontmatter: boolean
}

export function splitFrontmatter(markdown: string): FrontmatterSplit {
  const normalized = markdown.replace(/\r\n/g, '\n')
  if (!normalized.startsWith('---\n')) {
    return { data: {}, body: markdown, hasFrontmatter: false }
  }

  const end = normalized.indexOf('\n---', 4)
  if (end === -1) {
    return { data: {}, body: markdown, hasFrontmatter: false }
  }

  const raw = normalized.slice(4, end)
  const afterMarker = normalized.indexOf('\n', end + 4)
  const body = afterMarker === -1 ? '' : normalized.slice(afterMarker + 1)

  try {
    const parsed = parse(raw)
    return {
      data:
        parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : {},
      body,
      hasFrontmatter: true,
    }
  } catch {
    return { data: {}, body: markdown, hasFrontmatter: false }
  }
}

export function withFrontmatter(
  data: Record<string, unknown>,
  body: string,
): string {
  const yaml = stringify(data).trimEnd()
  return `---\n${yaml}\n---\n\n${body.replace(/^\n+/, '')}`
}
