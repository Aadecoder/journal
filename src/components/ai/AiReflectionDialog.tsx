import {
  Check,
  CircleAlert,
  FileText,
  LoaderCircle,
  MessageSquare,
  Send,
  Sparkles,
  WandSparkles,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { AiReflectionSession } from '@/types'
import { cn } from '@/lib/utils'
import { Modal } from '@/components/ui/Modal'
import { MarkdownPreview } from '@/components/editor/MarkdownPreview'

interface AiReflectionDialogProps {
  session: AiReflectionSession | null
  onClose: () => void
  onRetry: () => void
  onAskFollowUp: (message: string) => Promise<void>
  onRevise: () => Promise<void>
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
  onAskFollowUp,
  onRevise,
}: AiReflectionDialogProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState('')
  const phaseRunning =
    session !== null &&
    session.phase !== 'done' &&
    session.phase !== 'error'
  const chatStreaming = session?.chatStreaming ?? false
  const revising = session?.revising ?? false
  const running = phaseRunning || chatStreaming || revising
  const text = session?.text ?? ''
  const messages = session?.messages ?? []
  const hasUserMessage = messages.some((message) => message.role === 'user')
  const canChat =
    session !== null && session.phase === 'done' && !revising

  useEffect(() => {
    if (!session) setDraft('')
  }, [session])

  useEffect(() => {
    if (!running && messages.length === 0) return
    const target = scrollRef.current
    if (!target) return
    target.scrollTop = target.scrollHeight
  }, [messages, revising, running, text])

  const submitFollowUp = (event?: FormEvent) => {
    event?.preventDefault()
    const clean = draft.trim()
    if (!clean || !canChat || chatStreaming || phaseRunning) return
    setDraft('')
    void onAskFollowUp(clean)
  }

  const phaseLabel = revising
    ? 'updating saved reflection'
    : chatStreaming
      ? 'answering follow-up'
      : session
        ? phaseLabels[session.phase]
        : ''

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
                  session.phase === 'error' || session.chatError
                    ? 'bg-red'
                    : session.phase === 'done' && !running
                      ? 'bg-blue'
                      : 'animate-pulse bg-blue',
                )}
              />
              <span
                className={cn(
                  session.phase === 'error' ? 'text-red' : 'text-muted',
                )}
              >
                {phaseLabel}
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
            ) : !text && session.phase !== 'done' ? (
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
                    history. The model loads on demand with think=false and
                    unloads immediately after it answers.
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
                {phaseRunning ? (
                  <div className="px-5 pb-5">
                    <span className="inline-block h-3.5 w-2 animate-pulse bg-red align-middle" />
                  </div>
                ) : null}
              </>
            )}

            {session.phase === 'done' && session.written ? (
              <div className="flex items-start gap-2 border-t border-blue/25 bg-blue/5 px-3 py-2.5">
                <Check size={13} className="mt-0.5 shrink-0 text-blue" />
                <p className="text-[9px] leading-5 text-muted">
                  Reflection written under{' '}
                  <span className="text-fg">## AI Reflection</span> in{' '}
                  <span className="text-fg">{session.notePath}</span>, including{' '}
                  <span className="text-fg">### Follow-up Questions</span>.
                  Tasks, prose and streaks were left intact. The file is saved
                  on disk.
                </p>
              </div>
            ) : null}

            {canChat ? (
              <section
                className="border-t border-line bg-panel/40 p-3"
                aria-label="Follow-up conversation"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.1em] text-muted">
                    <MessageSquare size={11} className="text-blue" />
                    follow-up with the coach
                  </h3>
                  <span className="text-[8px] text-dim">
                    answer its questions to sharpen the reflection
                  </span>
                </div>

                {messages.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={cn(
                          'border px-2.5 py-2',
                          message.role === 'user'
                            ? 'ml-8 border-blue/30 bg-blue/5'
                            : 'mr-4 border-line bg-canvas',
                        )}
                        data-role={message.role}
                      >
                        <p
                          className={cn(
                            'mb-1 text-[8px] uppercase tracking-[0.08em]',
                            message.role === 'user'
                              ? 'text-blue'
                              : 'text-dim',
                          )}
                        >
                          {message.role === 'user' ? 'you' : 'coach'}
                        </p>
                        {message.role === 'user' ? (
                          <p className="whitespace-pre-wrap break-words text-[10px] leading-5 text-fg">
                            {message.content}
                          </p>
                        ) : message.content ? (
                          <MarkdownPreview
                            markdown={message.content}
                            compact
                            className="max-w-none text-[10px]"
                          />
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[9px] text-dim">
                            <LoaderCircle
                              size={10}
                              className="animate-spin"
                            />
                            coach is thinking locally…
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-[9px] leading-5 text-dim">
                    The reflection asked clarifying questions under{' '}
                    <span className="text-muted">### Follow-up Questions</span>.
                    Answer them or ask for a sharper plan; each reply goes
                    straight to local Ollama with keep_alive=0.
                  </p>
                )}

                {session.chatError ? (
                  <div className="mt-2 flex items-start gap-1.5 border border-red/40 bg-red/5 px-2 py-1.5 text-[9px] leading-4 text-red">
                    <CircleAlert size={11} className="mt-0.5 shrink-0" />
                    <span className="whitespace-pre-wrap break-words">
                      {session.chatError}
                    </span>
                  </div>
                ) : null}

                <form onSubmit={submitFollowUp} className="mt-3">
                  <label
                    htmlFor="ai-followup-input"
                    className="mb-1 block text-[8px] uppercase tracking-[0.08em] text-dim"
                  >
                    follow-up message
                  </label>
                  <div className="flex items-stretch gap-1.5">
                    <textarea
                      id="ai-followup-input"
                      aria-label="Follow-up message"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault()
                          submitFollowUp()
                        }
                      }}
                      rows={2}
                      disabled={chatStreaming || phaseRunning}
                      placeholder="Answer a follow-up question or ask for a more specific adjustment… (Enter to send)"
                      className="terminal-input min-h-[42px] min-w-0 flex-1 resize-none border border-line bg-canvas px-2 py-1.5 text-[10px] leading-5 text-fg outline-none placeholder:text-dim focus:border-blue disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={
                        !draft.trim() ||
                        chatStreaming ||
                        phaseRunning ||
                        revising
                      }
                      aria-label="Send follow-up"
                      className="flex w-10 shrink-0 items-center justify-center border border-blue/50 bg-blue/10 text-blue hover:border-blue hover:bg-blue/20 disabled:border-line disabled:bg-transparent disabled:text-dim"
                    >
                      {chatStreaming ? (
                        <LoaderCircle
                          size={12}
                          className="animate-spin"
                        />
                      ) : (
                        <Send size={12} />
                      )}
                    </button>
                  </div>
                </form>

                {hasUserMessage ? (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[8px] leading-4 text-dim">
                      When the answers change the picture, rewrite the saved{' '}
                      <span className="text-muted">## AI Reflection</span>{' '}
                      using this conversation.
                    </p>
                    <button
                      type="button"
                      onClick={() => void onRevise()}
                      disabled={chatStreaming || phaseRunning || revising}
                      className="flex h-7 shrink-0 items-center gap-1.5 border border-blue/40 bg-blue/5 px-2.5 text-[8px] uppercase tracking-[0.06em] text-blue hover:border-blue hover:bg-blue/10 disabled:border-line disabled:bg-transparent disabled:text-dim"
                    >
                      {revising ? (
                        <LoaderCircle
                          size={10}
                          className="animate-spin"
                        />
                      ) : (
                        <WandSparkles size={10} />
                      )}
                      {revising
                        ? 'updating reflection…'
                        : 'update saved reflection'}
                    </button>
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>
        </div>
      ) : null}
    </Modal>
  )
}
