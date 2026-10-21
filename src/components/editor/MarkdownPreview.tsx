import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { splitFrontmatter } from '@/lib/markdown/frontmatter'
import { cn } from '@/lib/utils'

interface MarkdownPreviewProps {
  markdown: string
  className?: string
  compact?: boolean
}

export function MarkdownPreview({
  markdown,
  className,
  compact = false,
}: MarkdownPreviewProps) {
  const { body } = splitFrontmatter(markdown)
  const content = body.trim()

  if (!content) {
    return (
      <div
        className={cn(
          'flex h-full min-h-48 items-center justify-center p-8',
          className,
        )}
      >
        <div className="text-center">
          <p className="text-[11px] text-dim">nothing to render yet</p>
          <p className="mt-1 text-[10px] text-dim/70">
            start typing in source mode
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'markdown-body px-5 py-6 sm:px-8 sm:py-8',
        compact && 'px-4 py-4 text-[11px] sm:px-4 sm:py-4',
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ children, ...props }) => (
            <a {...props} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
          table: ({ children, ...props }) => (
            <div className="overflow-x-auto">
              <table {...props}>{children}</table>
            </div>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
