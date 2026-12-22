import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  ActiveNote,
  AiChatMessage,
  AiReflectionSession,
  AiSettings,
} from '@/types'
import { useVault } from '@/context/VaultContext'
import {
  DEFAULT_OLLAMA_MODEL,
  getOllamaRuntime,
  isOllamaAbort,
  listOllamaModels,
  OllamaError,
  ollamaErrorMessage,
  resolveInstalledModel,
  streamOllamaChat,
  streamOllamaReflection,
  unloadAllOllamaModels,
  type OllamaModel,
  type OllamaRuntime,
} from '@/lib/ai/ollama'
import {
  REFLECTION_SYSTEM_PROMPT,
  REVISION_SYSTEM_PROMPT,
  buildFollowUpSystemPrompt,
  buildReflectionPrompt,
  buildRevisionPrompt,
} from '@/lib/ai/prompt'
import { formatLongDate } from '@/lib/date'
import {
  buildDailyHistoryBrief,
  buildFollowUpNoteEvidence,
  buildReflectionContext,
  formatFollowUpTranscript,
  normalizeAiReflection,
  upsertAiReflection,
  type ReflectionNoteSource,
} from '@/lib/markdown/reflection'

const SETTINGS_KEY = 'term-journal:ai-settings:v1'
const DEFAULT_HISTORY_DAYS = 14
const MAX_HISTORY_DAYS = 30
const DEFAULT_SETTINGS: AiSettings = {
  model: DEFAULT_OLLAMA_MODEL,
  includePreviousDays: true,
  historyDays: DEFAULT_HISTORY_DAYS,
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
  askFollowUp: (message: string) => Promise<void>
  reviseReflection: () => Promise<void>
  closeReflection: () => void
}

function normalizeHistoryDays(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_HISTORY_DAYS
  }
  return Math.max(1, Math.min(MAX_HISTORY_DAYS, Math.round(value)))
}

function normalizeSettings(raw: Partial<AiSettings>): AiSettings {
  return {
    model:
      typeof raw.model === 'string' && raw.model.trim()
        ? raw.model.trim()
        : DEFAULT_SETTINGS.model,
    includePreviousDays:
      typeof raw.includePreviousDays === 'boolean'
        ? raw.includePreviousDays
        : DEFAULT_SETTINGS.includePreviousDays,
    historyDays:
      raw.historyDays === undefined
        ? DEFAULT_SETTINGS.historyDays
        : normalizeHistoryDays(raw.historyDays),
  }
}

function loadSettings(): AiSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS
  try {
    const stored = window.localStorage.getItem(SETTINGS_KEY)
    if (!stored) return DEFAULT_SETTINGS
    const parsed = JSON.parse(stored) as Partial<AiSettings>
    return normalizeSettings(parsed)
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

let messageCounter = 0
function makeMessageId(): string {
  messageCounter += 1
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `msg-${Date.now()}-${messageCounter}`
}

function createSession(
  note: ActiveNote,
  model: string,
  date: string | null,
): AiReflectionSession {
  return {
    phase: 'loading',
    text: '',
    error: null,
    model,
    notePath: note.path,
    noteDate: date,
    written: false,
    messages: [],
    chatStreaming: false,
    chatError: null,
    revising: false,
  }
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

  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const sessionRef = useRef<AiReflectionSession | null>(null)
  const activeNoteRef = useRef<ActiveNote | null>(activeNote)
  activeNoteRef.current = activeNote
  const mountedRef = useRef(true)
  const runRef = useRef<AbortController | null>(null)
  const chatAbortRef = useRef<AbortController | null>(null)
  const lastNoteRef = useRef<ActiveNote | null>(null)
  const pendingTextRef = useRef('')
  const flushTimerRef = useRef<number | null>(null)
  const chatPendingRef = useRef('')
  const chatTimerRef = useRef<number | null>(null)

  const updateSession = useCallback(
    (
      updater:
        | AiReflectionSession
        | null
        | ((current: AiReflectionSession | null) => AiReflectionSession | null),
    ) => {
      const next =
        typeof updater === 'function'
          ? updater(sessionRef.current)
          : updater
      sessionRef.current = next
      setSession(next)
    },
    [],
  )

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
      chatAbortRef.current?.abort()
      pendingTextRef.current = ''
      chatPendingRef.current = ''
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current)
        flushTimerRef.current = null
      }
      if (chatTimerRef.current !== null) {
        window.clearTimeout(chatTimerRef.current)
        chatTimerRef.current = null
      }
    }
  }, [])

  const flushPendingText = useCallback(() => {
    flushTimerRef.current = null
    const pending = pendingTextRef.current
    if (!pending) return
    pendingTextRef.current = ''
    updateSession((current) =>
      current && current.phase === 'streaming'
        ? { ...current, text: current.text + pending }
        : current,
    )
  }, [updateSession])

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

  const drainChatPending = useCallback((): string => {
    if (chatTimerRef.current !== null) {
      window.clearTimeout(chatTimerRef.current)
      chatTimerRef.current = null
    }
    const pending = chatPendingRef.current
    chatPendingRef.current = ''
    return pending
  }, [])

  const flushChatPending = useCallback(() => {
    const pending = drainChatPending()
    if (!pending) return
    updateSession((current) => {
      if (!current || current.messages.length === 0) return current
      const messages = current.messages.slice()
      const index = messages.length - 1
      const last = messages[index]
      if (last.role !== 'assistant') return current
      messages[index] = { ...last, content: last.content + pending }
      return { ...current, messages }
    })
  }, [drainChatPending, updateSession])

  const queueChatToken = useCallback(
    (token: string) => {
      chatPendingRef.current += token
      if (chatTimerRef.current !== null) return
      chatTimerRef.current = window.setTimeout(flushChatPending, 50)
    },
    [flushChatPending],
  )

  const updateSettings = useCallback((patch: Partial<AiSettings>) => {
    const next = normalizeSettings({ ...settingsRef.current, ...patch })
    settingsRef.current = next
    setSettings(next)
  }, [])

  const selectModel = useCallback(
    (resolved: string) => {
      if (settingsRef.current.model === resolved) return
      const next = { ...settingsRef.current, model: resolved }
      settingsRef.current = next
      setSettings(next)
    },
    [],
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

  const refreshModels = useCallback(async () => {
    setModelsLoading(true)
    setModelsError(null)
    try {
      const next = await listOllamaModels()
      if (!mountedRef.current) return
      setModels(next)
      if (next.length > 0) {
        const configured =
          settingsRef.current.model.trim() || DEFAULT_OLLAMA_MODEL
        const resolved = resolveInstalledModel(next, configured)
        if (resolved !== configured) selectModel(resolved)
      }
    } catch (cause) {
      if (!mountedRef.current) return
      setModelsError(ollamaErrorMessage(cause))
    } finally {
      if (mountedRef.current) setModelsLoading(false)
    }
  }, [selectModel])

  const resolveConfiguredModel = useCallback(
    async (
      preferred: string,
      signal?: AbortSignal,
    ): Promise<{ model: string; models: OllamaModel[] }> => {
      const installed = await listOllamaModels(signal)
      if (installed.length === 0) {
        throw new OllamaError(
          `No local Ollama models are installed. Pull one with "ollama pull ${DEFAULT_OLLAMA_MODEL}" (or a smaller model such as "ollama pull qwen3.5:4b"), then try again.`,
          'no-models',
        )
      }
      if (mountedRef.current) {
        setModels(installed)
        setModelsError(null)
      }
      const resolved = resolveInstalledModel(
        installed,
        preferred.trim() || DEFAULT_OLLAMA_MODEL,
      )
      selectModel(resolved)
      return { model: resolved, models: installed }
    },
    [selectModel],
  )

  useEffect(() => {
    void refreshModels()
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
  }, [refreshModels, refreshRuntime])

  const clearStreamRefs = useCallback(() => {
    pendingTextRef.current = ''
    chatPendingRef.current = ''
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current)
      flushTimerRef.current = null
    }
    if (chatTimerRef.current !== null) {
      window.clearTimeout(chatTimerRef.current)
      chatTimerRef.current = null
    }
  }, [])

  const closeReflection = useCallback(() => {
    runRef.current?.abort()
    runRef.current = null
    chatAbortRef.current?.abort()
    chatAbortRef.current = null
    lastNoteRef.current = null
    clearStreamRefs()
    updateSession(null)
  }, [clearStreamRefs, updateSession])

  const reflect = useCallback(
    async (note: ActiveNote) => {
      if (runRef.current || chatAbortRef.current) return
      const date = note.date
      if (!date) {
        updateSession({
          phase: 'error',
          text: '',
          error: 'AI reflection is only available for daily notes.',
          model: settingsRef.current.model,
          notePath: note.path,
          noteDate: null,
          written: false,
          messages: [],
          chatStreaming: false,
          chatError: null,
          revising: false,
        })
        return
      }

      const controller = new AbortController()
      runRef.current = controller
      lastNoteRef.current = note
      const configuredModel =
        settingsRef.current.model.trim() || DEFAULT_OLLAMA_MODEL

      updateSession(createSession(note, configuredModel, date))

      try {
        const resolution = await resolveConfiguredModel(
          configuredModel,
          controller.signal,
        )
        const model = resolution.model
        if (controller.signal.aborted) return
        updateSession((current) =>
          current ? { ...current, model } : current,
        )

        const historyDays = settingsRef.current.includePreviousDays
          ? normalizeHistoryDays(settingsRef.current.historyDays)
          : 0
        const previous: ReflectionNoteSource[] = []
        if (historyDays > 0) {
          // The most recent existing entries before this date, not
          // necessarily consecutive calendar days.
          const previousKeys = Object.keys(dailyIndex)
            .filter((key) => key < date)
            .sort()
            .slice(-historyDays)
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
            date,
            path: note.path,
            content: note.content,
          },
          previous,
          streaks,
        })
        const prompt = buildReflectionPrompt(
          context,
          formatLongDate(date),
          previous.length,
        )

        updateSession((current) =>
          current ? { ...current, phase: 'streaming' } : current,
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
        updateSession((current) =>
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
        updateSession((currentSession) =>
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
        updateSession((current) =>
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
      resolveConfiguredModel,
      saveNow,
      streaks,
      updateActiveContent,
      updateSession,
    ],
  )

  const retryReflection = useCallback(() => {
    const target = lastNoteRef.current
    if (!target) return
    const current = activeNoteRef.current
    if (!current || current.path !== target.path) {
      // Retrying against a different active note would generate a reflection
      // for the wrong entry and then fail the path check after streaming.
      updateSession((active) =>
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
  }, [reflect, updateSession])

  const buildHistoryBriefFor = useCallback(
    (noteDate: string | null) =>
      settingsRef.current.includePreviousDays
        ? buildDailyHistoryBrief(
            dailyIndex,
            noteDate,
            normalizeHistoryDays(settingsRef.current.historyDays),
          )
        : '',
    [dailyIndex],
  )

  const askFollowUp = useCallback(
    async (rawMessage: string) => {
      const message = rawMessage.trim()
      const current = sessionRef.current
      if (
        !message ||
        !current ||
        current.phase !== 'done' ||
        current.chatStreaming ||
        current.revising ||
        runRef.current ||
        chatAbortRef.current
      ) {
        return
      }
      const note = activeNoteRef.current
      if (!note || note.path !== current.notePath) {
        updateSession((active) =>
          active
            ? {
                ...active,
                chatError:
                  'The note that started this reflection is no longer active. Reopen it to continue the follow-up conversation.',
              }
            : active,
        )
        return
      }

      const controller = new AbortController()
      chatAbortRef.current = controller
      const userMessage: AiChatMessage = {
        id: makeMessageId(),
        role: 'user',
        content: message,
      }
      const assistantMessage: AiChatMessage = {
        id: makeMessageId(),
        role: 'assistant',
        content: '',
      }
      const historyMessages = [...current.messages]
      updateSession((active) =>
        active
          ? {
              ...active,
              messages: [
                ...active.messages,
                userMessage,
                assistantMessage,
              ],
              chatStreaming: true,
              chatError: null,
            }
          : active,
      )

      try {
        const { model } = await resolveConfiguredModel(
          current.model,
          controller.signal,
        )
        if (controller.signal.aborted) return
        updateSession((active) =>
          active ? { ...active, model } : active,
        )

        const system = buildFollowUpSystemPrompt({
          dateLabel: current.noteDate
            ? formatLongDate(current.noteDate)
            : current.notePath,
          noteBody: buildFollowUpNoteEvidence(note.content),
          reflection: current.text,
          historyBrief: buildHistoryBriefFor(current.noteDate),
        })
        const conversation = [...historyMessages, userMessage]
          .filter((item) => item.content.trim())
          .map((item) => ({
            role: item.role,
            content: item.content.trim(),
          }))

        const reply = await streamOllamaChat({
          model,
          messages: [{ role: 'system', content: system }, ...conversation],
          signal: controller.signal,
          onToken: queueChatToken,
        })

        if (controller.signal.aborted) return
        drainChatPending()
        updateSession((active) => {
          if (!active) return active
          const messages = active.messages.slice()
          const index = messages.length - 1
          if (messages[index]?.role === 'assistant') {
            messages[index] = {
              ...messages[index],
              content: reply,
            }
          }
          return {
            ...active,
            messages,
            chatStreaming: false,
            chatError: null,
          }
        })
      } catch (cause) {
        if (controller.signal.aborted || isOllamaAbort(cause)) return
        if (!mountedRef.current) return
        const pending = drainChatPending()
        updateSession((active) => {
          if (!active) return active
          const messages = active.messages.slice()
          const index = messages.length - 1
          const last = messages[index]
          if (last?.role === 'assistant') {
            const content = last.content + pending
            if (content) messages[index] = { ...last, content }
            else messages.pop()
          }
          return {
            ...active,
            messages,
            chatStreaming: false,
            chatError: ollamaErrorMessage(cause),
          }
        })
      } finally {
        if (chatAbortRef.current === controller) chatAbortRef.current = null
        window.setTimeout(() => {
          void refreshRuntime(true)
        }, 300)
      }
    },
    [
      buildHistoryBriefFor,
      drainChatPending,
      queueChatToken,
      refreshRuntime,
      resolveConfiguredModel,
      updateSession,
    ],
  )

  const reviseReflection = useCallback(async () => {
    const current = sessionRef.current
    if (
      !current ||
      current.phase !== 'done' ||
      current.chatStreaming ||
      current.revising ||
      runRef.current ||
      chatAbortRef.current ||
      !current.messages.some((message) => message.role === 'user')
    ) {
      return
    }
    const note = activeNoteRef.current
    if (!note || note.path !== current.notePath) {
      updateSession((active) =>
        active
          ? {
              ...active,
              chatError:
                'The note that started this reflection is no longer active. Reopen it before updating the saved reflection.',
            }
          : active,
      )
      return
    }

    const controller = new AbortController()
    chatAbortRef.current = controller
    updateSession((active) =>
      active
        ? { ...active, revising: true, chatError: null }
        : active,
    )

    try {
      const { model } = await resolveConfiguredModel(
        current.model,
        controller.signal,
      )
      if (controller.signal.aborted) return

      const dateLabel = current.noteDate
        ? formatLongDate(current.noteDate)
        : current.notePath
      const historyBrief = buildHistoryBriefFor(current.noteDate)
      const prompt = buildRevisionPrompt({
        dateLabel,
        noteBody: buildFollowUpNoteEvidence(note.content),
        reflection: current.text,
        historyBrief,
        transcript: formatFollowUpTranscript(current.messages),
      })

      const revised = await streamOllamaChat({
        model,
        messages: [
          { role: 'system', content: REVISION_SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        signal: controller.signal,
        onToken: () => {},
        numPredict: 1100,
        temperature: 0.3,
      })
      if (controller.signal.aborted) return

      const activeNoteNow = activeNoteRef.current
      if (!activeNoteNow || activeNoteNow.path !== current.notePath) {
        throw new Error(
          'The active note changed while the reflection was being updated. The conversation was not written.',
        )
      }
      const normalized = normalizeAiReflection(revised)
      const nextContent = upsertAiReflection(
        activeNoteNow.content,
        normalized,
      )
      updateActiveContent(nextContent)
      const saved = await saveNow()
      if (!saved) {
        throw new Error(
          'The updated reflection was added to the editor, but the Markdown file could not be written. Press Ctrl+S to retry.',
        )
      }
      if (!mountedRef.current) return
      updateSession((active) =>
        active
          ? {
              ...active,
              phase: 'done',
              text: normalized,
              error: null,
              written: true,
              revising: false,
              chatError: null,
            }
          : active,
      )
      updateSession((active) =>
        active ? { ...active, model } : active,
      )
    } catch (cause) {
      if (controller.signal.aborted || isOllamaAbort(cause)) return
      if (!mountedRef.current) return
      updateSession((active) =>
        active
          ? {
              ...active,
              revising: false,
              chatError: ollamaErrorMessage(cause),
            }
          : active,
      )
    } finally {
      if (chatAbortRef.current === controller) chatAbortRef.current = null
      window.setTimeout(() => {
        void refreshRuntime(true)
      }, 300)
    }
  }, [
    buildHistoryBriefFor,
    refreshRuntime,
    resolveConfiguredModel,
    saveNow,
    updateActiveContent,
    updateSession,
  ])

  const unloadModels = useCallback(async (): Promise<AiUnloadResult> => {
    if (unloading) {
      return { ok: false, message: 'An unload request is already running.' }
    }
    setUnloading(true)
    try {
      const activeModel =
        settingsRef.current.model.trim() || DEFAULT_OLLAMA_MODEL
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
  }, [refreshRuntime, unloading])

  const reflecting =
    session !== null &&
    ((session.phase !== 'done' && session.phase !== 'error') ||
      session.chatStreaming ||
      session.revising)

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
    askFollowUp,
    reviseReflection,
    closeReflection,
  }
}
