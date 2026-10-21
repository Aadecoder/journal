import { useEffect, useRef, useState } from 'react'

export interface KeyBinding {
  keys: string[]
  run: () => void
  description?: string
}

interface UseGlobalKeymapOptions {
  enabled: boolean
  bindings: KeyBinding[]
  timeoutMs?: number
}

function normalizeKey(event: KeyboardEvent): string | null {
  if (event.key === ' ' || event.code === 'Space') return 'space'
  if (event.key === 'Escape') return 'escape'
  if (event.key === 'Enter') return 'enter'
  if (event.key === 'Tab') return event.shiftKey ? 'shift+tab' : 'tab'
  if (event.key === 'ArrowUp') return 'up'
  if (event.key === 'ArrowDown') return 'down'
  if (event.key === 'ArrowLeft') return 'left'
  if (event.key === 'ArrowRight') return 'right'
  if (event.key === 'Backspace') return 'backspace'
  if (event.key === 'Delete') return 'delete'
  if (event.key.length === 1) {
    if (/[a-z]/i.test(event.key)) {
      return event.shiftKey || /[A-Z]/.test(event.key)
        ? event.key.toUpperCase()
        : event.key.toLowerCase()
    }
    return event.shiftKey ? event.key : event.key.toLowerCase()
  }
  return null
}

function isBlockedTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.closest('[role="dialog"][aria-modal="true"]')) return true
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable="true"], .cm-editor',
    ),
  )
}

function sequencesEqual(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((part, index) => part === b[index])
}

export function useGlobalKeymap({
  enabled,
  bindings,
  timeoutMs = 900,
}: UseGlobalKeymapOptions) {
  const [pendingKeys, setPendingKeys] = useState<string[]>([])
  const bindingsRef = useRef(bindings)
  const pendingRef = useRef<string[]>([])
  const timerRef = useRef<number | null>(null)
  const enabledRef = useRef(enabled)

  useEffect(() => {
    bindingsRef.current = bindings
  }, [bindings])

  useEffect(() => {
    enabledRef.current = enabled
    if (!enabled) {
      pendingRef.current = []
      setPendingKeys([])
    }
  }, [enabled])

  useEffect(() => {
    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }

    const clearPending = () => {
      clearTimer()
      pendingRef.current = []
      setPendingKeys([])
    }

    const restartTimer = () => {
      clearTimer()
      timerRef.current = window.setTimeout(clearPending, timeoutMs)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (!enabledRef.current) return
      if (event.isComposing || event.defaultPrevented) return
      if (event.altKey || event.metaKey || event.ctrlKey) return
      if (isBlockedTarget(event.target)) return

      const key = normalizeKey(event)
      if (!key) return

      if (key === 'escape' && pendingRef.current.length === 0) return

      const candidate = [...pendingRef.current, key]
      const activeBindings = bindingsRef.current

      const exact = activeBindings.find(
        (binding) =>
          binding.keys.length === candidate.length &&
          sequencesEqual(binding.keys, candidate),
      )

      if (exact) {
        event.preventDefault()
        clearPending()
        exact.run()
        return
      }

      const hasPrefix = activeBindings.some(
        (binding) =>
          binding.keys.length > candidate.length &&
          sequencesEqual(binding.keys.slice(0, candidate.length), candidate),
      )

      if (hasPrefix) {
        event.preventDefault()
        pendingRef.current = candidate
        setPendingKeys(candidate)
        restartTimer()
        return
      }

      if (pendingRef.current.length > 0) {
        clearPending()
        const single = activeBindings.find(
          (binding) =>
            binding.keys.length === 1 && binding.keys[0] === key,
        )
        if (single) {
          event.preventDefault()
          single.run()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      clearTimer()
    }
  }, [timeoutMs])

  return { pendingKeys }
}
