import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'
import { IconButton } from './IconButton'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  eyebrow?: string
  children: ReactNode
  footer?: ReactNode
  className?: string
  widthClass?: string
}

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  className,
  widthClass = 'max-w-lg',
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    const panel = panelRef.current
    panel?.focus()

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
      }
      if (event.key !== 'Tab' || !panel) return
      const focusable = panel.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      previouslyFocused?.focus?.()
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-4 py-[8vh] backdrop-blur-[2px] sm:items-center sm:py-10"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          'animate-slide-in w-full border border-line-strong bg-panel shadow-[0_24px_90px_rgba(0,0,0,0.55)] outline-none',
          widthClass,
          className,
        )}
      >
        <div className="flex h-9 items-center justify-between border-b border-line bg-raised px-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-blue">◆</span>
            {eyebrow ? (
              <span className="text-[10px] uppercase tracking-[0.12em] text-dim">
                {eyebrow}
              </span>
            ) : null}
            <span className="marquee-label text-[11px] font-medium uppercase tracking-[0.09em] text-fg">
              {title}
            </span>
          </div>
          <IconButton label="Close dialog" onClick={onClose}>
            <X size={14} />
          </IconButton>
        </div>
        <div>{children}</div>
        {footer ? (
          <div className="border-t border-line bg-panel px-3 py-2.5">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}
