import { LoaderCircle, RotateCcw, Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_DAILY_TEMPLATE, renderDailyTemplate } from '@/lib/markdown/daily'
import { todayKey } from '@/lib/date'
import { useVault } from '@/context/VaultContext'
import { Modal } from '@/components/ui/Modal'
import { MarkdownPreview } from '@/components/editor/MarkdownPreview'

interface DailyTemplateDialogProps {
  open: boolean
  onClose: () => void
}

const PLACEHOLDERS = [
  { token: '{{date}}', hint: 'date key, e.g. 2026-12-22' },
  { token: '{{date:EEEE}}', hint: 'date-fns format' },
  { token: '{{heading}}', hint: 'e.g. Tuesday, 22 December 2026' },
  { token: '{{streaks}}', hint: 'checklist from streak definitions' },
]

export function DailyTemplateDialog({
  open,
  onClose,
}: DailyTemplateDialogProps) {
  const { dailyTemplate, streaks, saveDailyTemplate } = useVault()
  const [draft, setDraft] = useState(dailyTemplate)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setDraft(dailyTemplate)
    setError(null)
    setSaving(false)
  }, [dailyTemplate, open])

  const preview = useMemo(
    () => renderDailyTemplate(draft, todayKey(), streaks),
    [draft, streaks],
  )

  const save = async () => {
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const saved = await saveDailyTemplate(draft)
      if (saved) onClose()
      else {
        setError(
          'The template could not be written to _journal/daily-template.md. Check folder permissions and try again.',
        )
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saving) onClose()
      }}
      title="Daily note template"
      eyebrow="new entries only"
      widthClass="max-w-4xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[8px] leading-4 text-dim">
            Saved to <span className="text-muted">_journal/daily-template.md</span>.
            Existing daily notes are never rewritten.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDraft(DEFAULT_DAILY_TEMPLATE)}
              disabled={saving}
              className="flex h-7 items-center gap-1.5 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted hover:border-line-strong hover:text-fg disabled:opacity-40"
            >
              <RotateCcw size={10} />
              reset to default
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="h-7 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted hover:border-line-strong hover:text-fg disabled:opacity-40"
            >
              cancel
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="flex h-7 items-center gap-1.5 border border-blue bg-blue px-3 text-[9px] font-semibold uppercase tracking-[0.07em] text-canvas hover:bg-blue-bright disabled:opacity-40"
            >
              {saving ? (
                <LoaderCircle size={10} className="animate-spin" />
              ) : (
                <Save size={10} />
              )}
              {saving ? 'saving…' : 'save template'}
            </button>
          </div>
        </div>
      }
    >
      <div className="grid min-h-[52vh] gap-px bg-line lg:grid-cols-2">
        <section className="flex min-h-0 flex-col bg-panel p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor="daily-template-editor"
              className="text-[9px] uppercase tracking-[0.1em] text-muted"
            >
              template markdown
            </label>
            <span className="text-[8px] text-dim">
              {draft.length} chars
            </span>
          </div>
          <textarea
            id="daily-template-editor"
            aria-label="Daily note template"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            spellCheck={false}
            className="terminal-input min-h-[32vh] flex-1 resize-none border border-line bg-canvas p-3 font-mono text-[11px] leading-[1.75] text-fg outline-none focus:border-blue"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PLACEHOLDERS.map((item) => (
              <button
                key={item.token}
                type="button"
                title={item.hint}
                onClick={() =>
                  setDraft((current) =>
                    current.endsWith('\n') || current.length === 0
                      ? `${current}${item.token}`
                      : `${current}\n${item.token}`,
                  )
                }
                className="border border-line bg-canvas px-1.5 py-0.5 text-[8px] text-muted hover:border-blue/50 hover:text-blue"
              >
                {item.token}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[8px] leading-4 text-dim">
            Placeholders: <span className="text-muted">{'{{date}}'}</span>,{' '}
            <span className="text-muted">{'{{date:EEEE d MMMM}}'}</span>,{' '}
            <span className="text-muted">{'{{heading}}'}</span> /{' '}
            <span className="text-muted">{'{{title}}'}</span>, and{' '}
            <span className="text-muted">{'{{streaks}}'}</span>. An empty
            template falls back to the default.
          </p>
          {error ? (
            <p className="mt-2 border border-red/40 bg-red/5 px-2 py-1.5 text-[9px] leading-4 text-red">
              {error}
            </p>
          ) : null}
        </section>

        <section className="min-h-0 overflow-y-auto bg-canvas">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-panel px-3 py-2">
            <span className="text-[9px] uppercase tracking-[0.1em] text-muted">
              preview · {todayKey()}
            </span>
            <span className="text-[8px] text-dim">live render</span>
          </div>
          <MarkdownPreview
            markdown={preview}
            compact
            className="max-w-none p-3"
          />
        </section>
      </div>
    </Modal>
  )
}
