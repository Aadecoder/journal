import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Modal } from '@/components/ui/Modal'

interface PromptDialogProps {
  open: boolean
  title: string
  eyebrow?: string
  label: string
  description?: string
  placeholder?: string
  initialValue?: string
  error?: string | null
  confirmLabel?: string
  busyLabel?: string
  onClose: () => void
  onConfirm: (value: string) => Promise<boolean> | boolean
}

export function PromptDialog({
  open,
  title,
  eyebrow,
  label,
  description,
  placeholder,
  initialValue = '',
  error,
  confirmLabel = 'create',
  busyLabel = 'working…',
  onClose,
  onConfirm,
}: PromptDialogProps) {
  const [value, setValue] = useState(initialValue)
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setValue(initialValue)
    setBusy(false)
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }, 40)
    return () => window.clearTimeout(timer)
  }, [initialValue, open])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!value.trim() || busy) return
    setBusy(true)
    try {
      const shouldClose = await onConfirm(value.trim())
      if (shouldClose) onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose()
      }}
      title={title}
      eyebrow={eyebrow}
      widthClass="max-w-md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-7 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted transition-colors hover:border-line-strong hover:text-fg"
          >
            cancel
          </button>
          <button
            type="submit"
            form="prompt-dialog-form"
            disabled={!value.trim() || busy}
            className="h-7 border border-blue bg-blue px-3 text-[9px] font-semibold uppercase tracking-[0.07em] text-canvas transition-colors hover:bg-blue-bright disabled:opacity-40"
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      }
    >
      <form id="prompt-dialog-form" onSubmit={submit} className="p-4">
        <label
          htmlFor="prompt-dialog-input"
          className="mb-1.5 block text-[9px] uppercase tracking-[0.1em] text-muted"
        >
          {label}
        </label>
        <div className="flex items-center gap-2 border border-line bg-canvas px-2.5">
          <span className="text-[12px] text-blue">&gt;</span>
          <input
            ref={inputRef}
            id="prompt-dialog-input"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={placeholder}
            maxLength={100}
            className="terminal-input h-9 min-w-0 flex-1 bg-transparent text-[12px] text-fg outline-none placeholder:text-dim"
          />
        </div>
        {description ? (
          <p className="mt-2 text-[9px] leading-4 text-dim">{description}</p>
        ) : null}
        {error ? (
          <p className="mt-2 border border-red/40 bg-red/5 px-2 py-1.5 text-[9px] leading-4 text-red">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  )
}
