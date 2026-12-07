import {
  Check,
  CircleAlert,
  FileText,
  LoaderCircle,
  Sparkles,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { AiReflectionSession } from '@/types'
import { cn } from '@/lib/utils'
import { Modal } from '@/components/ui/Modal'
import { MarkdownPreview } from '@/components/editor/MarkdownPreview'

interface AiReflectionDialogProps {
  session: AiReflectionSession | null
  onClose: () => void
  onRetry: () => void
}

const phaseLabels: Record<AiReflectionSession['phase'], string> = {
  loading: 'gathering local context',
  streaming: 'streaming reflection',
  saving: 'writing to daily note',
  done: 'written locally',
  error: 'request failed',
}

export function AiReflectionDialog({
  session,
  onClose,
  onRetry,
}: AiReflectionDialogProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const running =
    session !== null &&
    session.phase !== 'done' &&
    session.phase !== 'error'
  const text = session?.text ?? ''

  useEffect(() => {
    if (!running || !text) return
    const target = scrollRef.current
    if (!target) return
    target.scrollTop = target.scrollHeight
  }, [running, text])

  return (
    <Modal
      open={session !== null}
      onClose={onClose}
      title="AI reflection"
      eyebrow="local ollama"
      widthClass="max-w-3xl"
      footer={
        session ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[8px] uppercase tracking-[0.06em]">
              <span
                className={cn(
                  'h-1.5 w-1.5 shrink-0',
                  session.phase === 'error'
                    ? 'bg-red'
                    : session.phase === 'done'
                      ? 'bg-blue'
                      : 'animate-pulse bg-blue',
                )}
              />
              <span
                className={cn(
                  session.phase === 'error' ? 'text-red' : 'text-muted',
                )}
              >
                {phaseLabels[session.phase]}
              </span>
              <span className="hidden text-dim sm:inline">
                · keep_alive=0 · no cloud
              </span>
            </div>
            <div className="flex items-center gap-2">
              {session.phase === 'error' ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="h-7 border border-red bg-red px-3 text-[9px] font-semibold uppercase tracking-[0.07em] text-canvas hover:bg-red-dim"
                >
                  retry
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className="h-7 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted hover:border-line-strong hover:text-fg"
              >
                {running ? 'cancel' : 'close'}
              </button>
            </div>
          </div>
        ) : null
      }
    >
      {session ? (
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-canvas px-3 py-2">
            <span className="flex min-w-0 items-center gap-1.5 text-[9px] text-muted">
              <FileText size={10} className="shrink-0 text-blue" />
              <span className="marquee-label">{session.notePath}</span>
            </span>
            <span className="ml-auto flex items-center gap-1.5 text-[8px] uppercase tracking-[0.05em] text-dim">
              <Sparkles size={9} className="text-blue" />
              {session.model}
            </span>
          </div>

          <div
            ref={scrollRef}
            className="max-h-[62vh] min-h-[260px] overflow-y-auto bg-canvas"
            aria-live="polite"
          >
            {session.phase === 'error' ? (
              <div className="p-4">
                <div className="flex items-start gap-2 border border-red/40 bg-red/5 p-3">
                  <CircleAlert size={14} className="mt-0.5 shrink-0 text-red" />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-[0.08em] text-red">
                      local AI request failed
                    </p>
                    <p className="mt-2 whitespace-pre-wrap break-words text-[9px] leading-5 text-muted">
                      {session.error}
                    </p>
                  </div>
                </div>
                {session.text ? (
                  <div className="mt-4 border border-line">
                    <p className="border-b border-line bg-panel px-3 py-1.5 text-[8px] uppercase tracking-[0.08em] text-dim">
                      partial stream · not written
                    </p>
                    <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap p-3 text-[9px] leading-5 text-muted">
                      {session.text}
                    </pre>
                  </div>
                ) : null}
              </div>
            ) : !text ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 p-8 text-center">
                <div className="flex h-9 w-9 items-center justify-center border border-blue/30 bg-blue/5 text-blue">
                  <LoaderCircle size={16} className="animate-spin" />
                </div>
                <div>
                  <p className="text-[11px] text-fg">
                    loading {session.model}
                  </p>
                  <p className="mt-1 text-[9px] leading-5 text-dim">
                    Reading today&apos;s tasks, journal, streaks and recent
                    context. The model loads on demand.
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <span className="h-1 w-1 animate-pulse bg-blue" />
                  <span className="h-1 w-1 animate-pulse bg-blue [animation-delay:120ms]" />
                  <span className="h-1 w-1 animate-pulse bg-blue [animation-delay:240ms]" />
                </div>
              </div>
            ) : (
              <>
                <MarkdownPreview
                  markdown={text}
                  compact
                  className="max-w-none pb-2"
                />
                {running ? (
                  <div className="px-5 pb-5">
                    <span className="inline-block h-3.5 w-2 animate-pulse bg-red align-middle" />
                  </div>
                ) : null}
              </>
            )}
          </div>

          {session.phase === 'done' && session.written ? (
            <div className="flex items-start gap-2 border-t border-blue/25 bg-blue/5 px-3 py-2.5">
              <Check size={13} className="mt-0.5 shrink-0 text-blue" />
              <p className="text-[9px] leading-5 text-muted">
                Reflection written under{' '}
                <span className="text-fg">## AI Reflection</span> in{' '}
                <span className="text-fg">{session.notePath}</span>. Tasks,
                prose and streaks were left intact. The file is saved on disk.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  )
}
