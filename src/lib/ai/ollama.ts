export const OLLAMA_BASE_URL = 'http://localhost:11434'
export const OLLAMA_KEEP_ALIVE = 0
export const DEFAULT_OLLAMA_MODEL = 'qwen3.5:9b'
export const SUGGESTED_OLLAMA_MODELS = [
  'llama3.1:8b',
  'deepseek-r1:8b',
] as const

export interface OllamaModel {
  name: string
  size: number
  parameterSize: string | null
  quantizationLevel: string | null
  family: string | null
}

export interface OllamaRunningModel {
  name: string
  size: number
  sizeVram: number
  expiresAt: string | null
}

export interface OllamaRuntime {
  models: OllamaRunningModel[]
  totalVramBytes: number
}

export type OllamaErrorKind =
  | 'connection'
  | 'http'
  | 'model-missing'
  | 'empty'

export class OllamaError extends Error {
  kind: OllamaErrorKind

  constructor(message: string, kind: OllamaErrorKind) {
    super(message)
    this.name = 'OllamaError'
    this.kind = kind
  }
}

interface OllamaGenerateChunk {
  response?: string
  error?: string
  done?: boolean
}

export interface StreamReflectionOptions {
  model: string
  system: string
  prompt: string
  signal?: AbortSignal
  onToken: (token: string) => void
}

function browserOrigin(): string {
  if (typeof window === 'undefined') return 'http://localhost:5173'
  return window.location.origin
}

export function ollamaConnectionHelp(): string {
  const origin = browserOrigin()
  return [
    `Could not reach Ollama at ${OLLAMA_BASE_URL}.`,
    '',
    '1. Start the local service:',
    '   ollama serve',
    '',
    '2. If it is already running, allow this app in OLLAMA_ORIGINS and restart it:',
    `   OLLAMA_ORIGINS=${origin} ollama serve`,
    '',
    'If this page is served over HTTPS, the browser may block plain HTTP localhost requests. Run term:journal locally from http://localhost for local AI.',
  ].join('\n')
}

function connectionError(): OllamaError {
  return new OllamaError(ollamaConnectionHelp(), 'connection')
}

function isAbortError(cause: unknown): boolean {
  return (
    cause instanceof DOMException
      ? cause.name === 'AbortError'
      : typeof cause === 'object' &&
        cause !== null &&
        'name' in cause &&
        cause.name === 'AbortError'
  )
}

async function fetchOllama(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  try {
    return await fetch(`${OLLAMA_BASE_URL}${path}`, {
      ...init,
      cache: 'no-store',
    })
  } catch (cause) {
    if (isAbortError(cause)) throw cause
    throw connectionError()
  }
}

async function responseError(
  response: Response,
  model?: string,
): Promise<OllamaError> {
  let detail = ''
  try {
    const raw = await response.text()
    try {
      const body = JSON.parse(raw) as { error?: unknown }
      detail = typeof body.error === 'string' ? body.error.trim() : ''
    } catch {
      detail = raw.trim()
    }
  } catch {
    detail = ''
  }

  if (
    response.status === 404 &&
    /not found|not installed|try pulling/i.test(detail)
  ) {
    const target = model ? `"${model}"` : 'That model'
    return new OllamaError(
      `Ollama cannot find ${target}. Install it locally with "ollama pull ${model ?? '<model>'}", then try again.`,
      'model-missing',
    )
  }

  return new OllamaError(
    `Ollama returned HTTP ${response.status}${detail ? `: ${detail}` : '.'}`,
    'http',
  )
}

function parseModel(value: unknown): OllamaModel | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  if (typeof item.name !== 'string' || !item.name.trim()) return null
  const details =
    item.details && typeof item.details === 'object'
      ? (item.details as Record<string, unknown>)
      : {}
  return {
    name: item.name.trim(),
    size: typeof item.size === 'number' ? item.size : 0,
    parameterSize:
      typeof details.parameter_size === 'string'
        ? details.parameter_size
        : null,
    quantizationLevel:
      typeof details.quantization_level === 'string'
        ? details.quantization_level
        : null,
    family: typeof details.family === 'string' ? details.family : null,
  }
}

function parseRunningModel(value: unknown): OllamaRunningModel | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  if (typeof item.name !== 'string' || !item.name.trim()) return null
  return {
    name: item.name.trim(),
    size: typeof item.size === 'number' ? item.size : 0,
    sizeVram: typeof item.size_vram === 'number' ? item.size_vram : 0,
    expiresAt: typeof item.expires_at === 'string' ? item.expires_at : null,
  }
}

export async function listOllamaModels(
  signal?: AbortSignal,
): Promise<OllamaModel[]> {
  const response = await fetchOllama('/api/tags', { signal })
  if (!response.ok) throw await responseError(response)
  const payload = (await response.json()) as { models?: unknown }
  const models = Array.isArray(payload.models)
    ? payload.models
        .map(parseModel)
        .filter((model): model is OllamaModel => model !== null)
    : []
  return models.sort((a, b) => a.name.localeCompare(b.name))
}

export async function getOllamaRuntime(
  signal?: AbortSignal,
): Promise<OllamaRuntime> {
  const response = await fetchOllama('/api/ps', { signal })
  if (!response.ok) throw await responseError(response)
  const payload = (await response.json()) as { models?: unknown }
  const models = Array.isArray(payload.models)
    ? payload.models
        .map(parseRunningModel)
        .filter((model): model is OllamaRunningModel => model !== null)
    : []
  return {
    models,
    totalVramBytes: models.reduce((total, model) => total + model.sizeVram, 0),
  }
}

/**
 * Every generate request pins keep_alive to zero so Ollama releases the model
 * immediately after the response instead of leaving it resident in VRAM.
 */
export async function streamOllamaReflection({
  model,
  system,
  prompt,
  signal,
  onToken,
}: StreamReflectionOptions): Promise<string> {
  const response = await fetchOllama('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      system,
      prompt,
      stream: true,
      keep_alive: OLLAMA_KEEP_ALIVE,
      options: {
        temperature: 0.35,
        top_p: 0.9,
        num_predict: 800,
      },
    }),
    signal,
  })

  if (!response.ok) throw await responseError(response, model)
  if (!response.body) {
    throw new OllamaError(
      'Ollama returned an empty response stream. Restart the model and try again.',
      'empty',
    )
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let reflection = ''

  const consumeLine = (line: string) => {
    const clean = line.trim()
    if (!clean) return
    let chunk: OllamaGenerateChunk
    try {
      chunk = JSON.parse(clean) as OllamaGenerateChunk
    } catch {
      return
    }
    if (typeof chunk.error === 'string' && chunk.error.trim()) {
      throw new OllamaError(`Ollama error: ${chunk.error.trim()}`, 'http')
    }
    if (typeof chunk.response === 'string' && chunk.response) {
      reflection += chunk.response
      onToken(chunk.response)
    }
  }

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) consumeLine(line)
    }
    buffer += decoder.decode()
    if (buffer.trim()) consumeLine(buffer)
  } finally {
    reader.releaseLock()
  }

  if (!reflection.trim()) {
    throw new OllamaError(
      'Ollama completed without returning a reflection. Try again or choose a different local model.',
      'empty',
    )
  }

  return reflection.trim()
}

export async function unloadOllamaModel(
  model: string,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetchOllama('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      keep_alive: OLLAMA_KEEP_ALIVE,
    }),
    signal,
  })
  if (!response.ok) throw await responseError(response, model)
  await response.text()
}

/**
 * Unloads the configured model as well as any other resident models. The
 * configured model is always sent so the explicit unload action matches the
 * documented Ollama contract: POST /api/generate with keep_alive: 0.
 */
export async function unloadAllOllamaModels(
  activeModel?: string,
): Promise<string[]> {
  const runtime = await getOllamaRuntime()
  const names = new Set(runtime.models.map((model) => model.name))
  const active = activeModel?.trim()
  if (active) names.add(active)

  const requested = [...names]
  for (const name of requested) {
    try {
      await unloadOllamaModel(name)
    } catch (cause) {
      if (
        name === active &&
        cause instanceof OllamaError &&
        cause.kind === 'model-missing'
      ) {
        // A model that is not installed cannot be holding VRAM.
        continue
      }
      throw cause
    }
  }
  return requested
}

export function ollamaErrorMessage(cause: unknown): string {
  if (cause instanceof OllamaError) return cause.message
  if (cause instanceof Error) {
    if (cause.name === 'AbortError') return 'Request cancelled.'
    return cause.message
  }
  return 'The local Ollama request failed.'
}

export function isOllamaAbort(cause: unknown): boolean {
  return isAbortError(cause)
}
