import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  ActiveNote,
  AiReflectionSession,
  AiSettings,
} from '@/types'
import { useVault } from '@/context/VaultContext'
import {
  DEFAULT_OLLAMA_MODEL,
  getOllamaRuntime,
  isOllamaAbort,
  listOllamaModels,
  ollamaErrorMessage,
  streamOllamaReflection,
  unloadAllOllamaModels,
  type OllamaModel,
  type OllamaRuntime,
} from '@/lib/ai/ollama'
import {
  REFLECTION_SYSTEM_PROMPT,
  buildReflectionPrompt,
} from '@/lib/ai/prompt'
import { formatLongDate } from '@/lib/date'
import {
  buildReflectionContext,
  upsertAiReflection,
  type ReflectionNoteSource,
} from '@/lib/markdown/reflection'

const SETTINGS_KEY = 'term-journal:ai-settings:v1'
const DEFAULT_SETTINGS: AiSettings = {
  model: DEFAULT_OLLAMA_MODEL,
  includePreviousDays: true,
}

export interface AiRuntimeState extends OllamaRuntime {
  reachable: boolean
  loading: boolean
  error: string | null
  checkedAt: number | null
}

export interface AiUnloadResult {
  ok: boolean
  message: string
}

export interface AiController {
  settings: AiSettings
  updateSettings: (patch: Partial<AiSettings>) => void
  models: OllamaModel[]
  modelsLoading: boolean
  modelsError: string | null
  refreshModels: () => Promise<void>
  runtime: AiRuntimeState
  refreshRuntime: (silent?: boolean) => Promise<OllamaRuntime | null>
  unloading: boolean
  unloadModels: () => Promise<AiUnloadResult>
  session: AiReflectionSession | null
  reflecting: boolean
  reflect: (note: ActiveNote) => Promise<void>
  retryReflection: () => void
  closeReflection: () => void
}

function loadSettings(): AiSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS
  try {
    const stored = window.localStorage.getItem(SETTINGS_KEY)
    if (!stored) return DEFAULT_SETTINGS
    const parsed = JSON.parse(stored) as Partial<AiSettings>
    return {
      model:
        typeof parsed.model === 'string' && parsed.model.trim()
          ? parsed.model.trim()
          : DEFAULT_SETTINGS.model,
      includePreviousDays:
        typeof parsed.includePreviousDays === 'boolean'
          ? parsed.includePreviousDays
          : DEFAULT_SETTINGS.includePreviousDays,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

const initialRuntime: AiRuntimeState = {
  reachable: false,
  loading: true,
  models: [],
  totalVramBytes: 0,
  error: null,
  checkedAt: null,
}

export function useAiReflection(): AiController {
  const {
    activeNote,
    dailyIndex,
    streaks,
    readNoteContent,
    updateActiveContent,
    saveNow,
  } = useVault()
  const [settings, setSettings] = useState<AiSettings>(loadSettings)
  const [models, setModels] = useState<OllamaModel[]>([])
  const [modelsLoading, setModelsLoading] = useState(false)
  const [modelsError, setModelsError] = useState<string | null>(null)
  const [runtime, setRuntime] = useState<AiRuntimeState>(initialRuntime)
  const [unloading, setUnloading] = useState(false)
  const [session, setSession] = useState<AiReflectionSession | null>(null)

  const activeNoteRef = useRef<ActiveNote | null>(activeNote)
  activeNoteRef.current = activeNote
  const mountedRef = useRef(true)
  const runRef = useRef<AbortController | null>(null)
  const lastNoteRef = useRef<ActiveNote | null>(null)
  const pendingTextRef = useRef('')
  const flushTimerRef = useRef<number | null>(null)

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch {
      // Settings persistence is optional; the current session still works.
    }
  }, [settings])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      runRef.current?.abort()
      pendingTextRef.current = ''
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current)
        flushTimerRef.current = null
      }
    }
  }, [])

  const flushPendingText = useCallback(() => {
    flushTimerRef.current = null
    const pending = pendingTextRef.current
    if (!pending) return
    pendingTextRef.current = ''
    setSession((current) =>
      current && current.phase === 'streaming'
        ? { ...current, text: current.text + pending }
        : current,
    )
  }, [])

  const queueToken = useCallback(
    (token: string) => {
      pendingTextRef.current += token
      if (flushTimerRef.current !== null) return
      // Batch stream updates so a long reflection does not re-render the whole
      // workspace once per token.
      flushTimerRef.current = window.setTimeout(flushPendingText, 50)
    },
    [flushPendingText],
  )

  const refreshRuntime = useCallback(
    async (silent = false): Promise<OllamaRuntime | null> => {
      if (!silent) {
        setRuntime((current) => ({ ...current, loading: true }))
      }
      try {
        const next = await getOllamaRuntime()
        if (!mountedRef.current) return next
        setRuntime({
          ...next,
          reachable: true,
          loading: false,
          error: null,
          checkedAt: Date.now(),
        })
        return next
      } catch (cause) {
        if (!mountedRef.current) return null
        setRuntime({
          reachable: false,
          loading: false,
          models: [],
          totalVramBytes: 0,
          error: ollamaErrorMessage(cause),
          checkedAt: Date.now(),
        })
        return null
      }
    },
    [],
  )

  useEffect(() => {
    void refreshRuntime(true)
    const poll = () => {
      if (document.visibilityState === 'visible') {
        void refreshRuntime(true)
      }
    }
    const interval = window.setInterval(poll, 30000)
    document.addEventListener('visibilitychange', poll)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [refreshRuntime])

  const refreshModels = useCallback(async () => {
    setModelsLoading(true)
    setModelsError(null)
    try {
      const next = await listOllamaModels()
      if (!mountedRef.current) return
      setModels(next)
    } catch (cause) {
      if (!mountedRef.current) return
      setModelsError(ollamaErrorMessage(cause))
    } finally {
      if (mountedRef.current) setModelsLoading(false)
    }
  }, [])

  const updateSettings = useCallback((patch: Partial<AiSettings>) => {
    setSettings((current) => ({ ...current, ...patch }))
  }, [])

  const closeReflection = useCallback(() => {
    runRef.current?.abort()
    runRef.current = null
    lastNoteRef.current = null
    pendingTextRef.current = ''
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current)
      flushTimerRef.current = null
    }
    setSession(null)
  }, [])

  const reflect = useCallback(
    async (note: ActiveNote) => {
      if (runRef.current) return
      if (!note.date) {
        setSession({
          phase: 'error',
          text: '',
          error: 'AI reflection is only available for daily notes.',
          model: settings.model,
          notePath: note.path,
          noteDate: null,
          written: false,
        })
        return
      }

      const controller = new AbortController()
      runRef.current = controller
      lastNoteRef.current = note
      const model = settings.model.trim() || DEFAULT_OLLAMA_MODEL

      setSession({
        phase: 'loading',
        text: '',
        error: null,
        model,
        notePath: note.path,
        noteDate: note.date,
        written: false,
      })

      try {
        const previous: ReflectionNoteSource[] = []
        if (settings.includePreviousDays) {
          // The three most recent existing entries before this date, not
          // necessarily the three preceding calendar days.
          const previousKeys = Object.keys(dailyIndex)
            .filter((key) => key < note.date!)
            .sort()
            .slice(-3)
          for (const key of previousKeys) {
            const meta = dailyIndex[key]
            if (!meta) continue
            try {
              const content = await readNoteContent(meta.path)
              previous.push({ date: key, path: meta.path, content })
            } catch {
              // A missing or unreadable historical note is not fatal.
            }
          }
        }

        const context = buildReflectionContext({
          today: {
            date: note.date,
            path: note.path,
            content: note.content,
          },
          previous,
          streaks,
        })
        const prompt = buildReflectionPrompt(
          context,
          formatLongDate(note.date),
          previous.length > 0,
        )

        setSession((current) =>
          current
            ? {
                ...current,
                phase: 'streaming',
              }
            : current,
        )

        let received = false
        const reflection = await streamOllamaReflection({
          model,
          system: REFLECTION_SYSTEM_PROMPT,
          prompt,
          signal: controller.signal,
          onToken: (token) => {
            if (!received) {
              received = true
              void refreshRuntime(true)
            }
            queueToken(token)
          },
        })

        if (controller.signal.aborted) return

        pendingTextRef.current = ''
        if (flushTimerRef.current !== null) {
          window.clearTimeout(flushTimerRef.current)
          flushTimerRef.current = null
        }
        setSession((current) =>
          current
            ? { ...current, phase: 'saving', text: reflection, error: null }
            : current,
        )

        const current = activeNoteRef.current
        if (!current || current.path !== note.path) {
          throw new Error(
            'The active note changed while the reflection was generating. This result was not written.',
          )
        }

        const nextContent = upsertAiReflection(current.content, reflection)
        updateActiveContent(nextContent)
        const saved = await saveNow()
        if (!saved) {
          throw new Error(
            'The reflection was added to the editor, but the Markdown file could not be written. Check the vault error and press Ctrl+S to retry.',
          )
        }

        if (!mountedRef.current) return
        setSession((currentSession) =>
          currentSession
            ? {
                ...currentSession,
                phase: 'done',
                text: reflection,
                error: null,
                written: true,
              }
            : currentSession,
        )
        lastNoteRef.current = null
      } catch (cause) {
        if (controller.signal.aborted || isOllamaAbort(cause)) return
        if (!mountedRef.current) return
        const pending = pendingTextRef.current
        pendingTextRef.current = ''
        if (flushTimerRef.current !== null) {
          window.clearTimeout(flushTimerRef.current)
          flushTimerRef.current = null
        }
        setSession((current) =>
          current
            ? {
                ...current,
                phase: 'error',
                text: current.text + pending,
                error: ollamaErrorMessage(cause),
              }
            : current,
        )
      } finally {
        if (runRef.current === controller) runRef.current = null
        window.setTimeout(() => {
          void refreshRuntime(true)
        }, 300)
      }
    },
    [
      dailyIndex,
      queueToken,
      readNoteContent,
      refreshRuntime,
      saveNow,
      settings.includePreviousDays,
      settings.model,
      streaks,
      updateActiveContent,
    ],
  )

  const retryReflection = useCallback(() => {
    const target = lastNoteRef.current
    if (!target) return
    const current = activeNoteRef.current
    if (!current || current.path !== target.path) {
      // Retrying against a different active note would generate a reflection
      // for the wrong entry and then fail the path check after streaming.
      setSession((active) =>
        active
          ? {
              ...active,
              phase: 'error',
              error:
                'The note that started this reflection is no longer active. Close this dialog, open that daily note, and run AI Reflect again.',
            }
          : active,
      )
      return
    }
    // Use the current editor content so edits made before retrying are kept.
    void reflect(current)
  }, [reflect])

  const unloadModels = useCallback(async (): Promise<AiUnloadResult> => {
    if (unloading) {
      return { ok: false, message: 'An unload request is already running.' }
    }
    setUnloading(true)
    try {
      const activeModel = settings.model.trim() || DEFAULT_OLLAMA_MODEL
      const unloaded = await unloadAllOllamaModels(activeModel)
      await new Promise((resolve) => window.setTimeout(resolve, 250))
      const after = await refreshRuntime(true)
      if (!after) {
        return {
          ok: false,
          message:
            'The unload request was sent, but Ollama status could not be verified.',
        }
      }
      if (after.models.length > 0) {
        return {
          ok: false,
          message: `Ollama still reports ${after.models.map((model) => model.name).join(', ')} resident. Try the unload command again.`,
        }
      }
      return {
        ok: true,
        message:
          unloaded.length > 0
            ? `Unloaded ${unloaded.join(', ')}. GPU VRAM is clear.`
            : 'No model was loaded. GPU VRAM is already clear.',
      }
    } catch (cause) {
      return { ok: false, message: ollamaErrorMessage(cause) }
    } finally {
      if (mountedRef.current) setUnloading(false)
    }
  }, [refreshRuntime, settings.model, unloading])

  const reflecting =
    session !== null &&
    session.phase !== 'done' &&
    session.phase !== 'error'

  return {
    settings,
    updateSettings,
    models,
    modelsLoading,
    modelsError,
    refreshModels,
    runtime,
    refreshRuntime,
    unloading,
    unloadModels,
    session,
    reflecting,
    reflect,
    retryReflection,
    closeReflection,
  }
}
