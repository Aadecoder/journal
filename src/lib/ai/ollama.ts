export const OLLAMA_BASE_URL = 'http://localhost:11434'
export const OLLAMA_KEEP_ALIVE = 0
export const DEFAULT_OLLAMA_MODEL = 'qwen3.5:9b'
export const SUGGESTED_OLLAMA_MODELS = [
  'qwen3.5:4b',
  'llama3.1:8b',
  'deepseek-r1:8b',
] as const
export const OLLAMA_NUM_CTX = 12288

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
  | 'mixed-content'
  | 'http'
  | 'model-missing'
  | 'no-models'
  | 'empty'

export class OllamaError extends Error {
  kind: OllamaErrorKind

  constructor(message: string, kind: OllamaErrorKind) {
    super(message)
    this.name = 'OllamaError'
    this.kind = kind
  }
}

interface OllamaStreamChunk {
  response?: string
  message?: { content?: string }
  error?: string
  done?: boolean
  thinking?: string
}

export interface OllamaChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface StreamReflectionOptions {
  model: string
  system: string
  prompt: string
  signal?: AbortSignal
  onToken: (token: string) => void
}

export interface StreamChatOptions {
  model: string
  messages: OllamaChatMessage[]
  signal?: AbortSignal
  onToken: (token: string) => void
  numPredict?: number
  temperature?: number
}

function browserOrigin(): string {
  if (typeof window === 'undefined') return 'http://localhost:5173'
  return window.location.origin
}

export function isHttpsPage(): boolean {
  return typeof window !== 'undefined' && window.location.protocol === 'https:'
}

export function ollamaHttpsBlockedHelp(): string {
  return [
    `Local AI cannot be reached from this HTTPS page (${browserOrigin()}).`,
    '',
    `Ollama listens on plain HTTP at ${OLLAMA_BASE_URL}. Browsers block requests from HTTPS pages to plain-HTTP localhost as mixed content or private-network traffic.`,
    '',
    'To use the local AI coach, run term:journal locally:',
    '   npm run dev',
    '   open http://localhost:5173',
    '',
    'The rest of the journal still works in this deployed build; notes stay on this machine.',
  ].join('\n')
}

export function ollamaConnectionHelp(): string {
  if (isHttpsPage()) return ollamaHttpsBlockedHelp()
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
    `If this page is served over HTTPS (${origin}), the browser may also block plain HTTP localhost requests. Run term:journal locally from http://localhost for local AI.`,
  ].join('\n')
}

function connectionError(): OllamaError {
  return isHttpsPage()
    ? new OllamaError(ollamaHttpsBlockedHelp(), 'mixed-content')
    : new OllamaError(ollamaConnectionHelp(), 'connection')
}

function isAbortError(cause: unknown): boolean {
  return cause instanceof DOMException
    ? cause.name === 'AbortError'
    : typeof cause === 'object' &&
        cause !== null &&
        'name' in cause &&
        cause.name === 'AbortError'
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

function errorFromRaw(
  status: number,
  raw: string,
  model?: string,
): OllamaError {
  let detail = ''
  try {
    const body = JSON.parse(raw) as { error?: unknown }
    detail = typeof body.error === 'string' ? body.error.trim() : ''
  } catch {
    detail = raw.trim()
  }

  if (
    /not found|not installed|try pulling/i.test(detail) &&
    (status === 404 || /model/i.test(detail))
  ) {
    const target = model ? `"${model}"` : 'That model'
    return new OllamaError(
      `Ollama cannot find ${target}. Install it locally with "ollama pull ${model ?? '<model>'}", then try again.`,
      'model-missing',
    )
  }

  return new OllamaError(
    `Ollama returned HTTP ${status}${detail ? `: ${detail}` : '.'}`,
    'http',
  )
}

async function responseError(
  response: Response,
  model?: string,
): Promise<OllamaError> {
  let raw = ''
  try {
    raw = await response.text()
  } catch {
    raw = ''
  }
  return errorFromRaw(response.status, raw, model)
}

const BASE_OPTIONS = {
  temperature: 0.35,
  top_p: 0.9,
  num_ctx: OLLAMA_NUM_CTX,
}

/**
 * Sends a POST to Ollama. Every inference request includes `think: false` so
 * thinking-capable models such as qwen3.5 return a final answer instead of
 * exhausting the token budget inside a hidden reasoning trace, plus
 * `keep_alive: 0` so VRAM is released immediately.
 *
 * Older Ollama builds or models that reject the `think` field fall back to the
 * same payload without it.
 */
async function postOllama(
  path: string,
  payload: Record<string, unknown>,
  signal: AbortSignal | undefined,
  model?: string,
): Promise<Response> {
  const send = (body: Record<string, unknown>) =>
    fetchOllama(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })

  let response = await send(payload)
  if (response.ok) return response

  let raw = ''
  try {
    raw = await response.text()
  } catch {
    raw = ''
  }

  if (
    Object.prototype.hasOwnProperty.call(payload, 'think') &&
    response.status === 400 &&
    /think/i.test(raw) &&
    /support|unknown|invalid|unrecognized|unexpected/i.test(raw)
  ) {
    const { think: _omitted, ...withoutThink } = payload
    response = await send(withoutThink)
    if (response.ok) return response
    raw = ''
    try {
      raw = await response.text()
    } catch {
      raw = ''
    }
  }

  throw errorFromRaw(response.status, raw, model)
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

/**
 * Chooses an installed model. Prefers the configured name; if it is missing,
 * falls back to the same model family (e.g. qwen3.5:9b -> qwen3.5:4b), then
 * suggested models, then the smallest installed model to fit limited VRAM.
 */
export function resolveInstalledModel(
  models: OllamaModel[],
  configured: string,
): string {
  const clean = configured.trim()
  if (models.length === 0) return clean || DEFAULT_OLLAMA_MODEL
  const names = models.map((model) => model.name)
  if (clean) {
    if (names.includes(clean)) return clean
    const caseInsensitive = names.find(
      (name) => name.toLowerCase() === clean.toLowerCase(),
    )
    if (caseInsensitive) return caseInsensitive
    const base = clean.split(':')[0].toLowerCase()
    const sameFamily = models
      .filter((model) => {
        const lower = model.name.toLowerCase()
        return lower === base || lower.startsWith(`${base}:`)
      })
      .sort((a, b) => a.size - b.size)
    if (sameFamily.length > 0) return sameFamily[0].name
  }
  for (const preferred of [DEFAULT_OLLAMA_MODEL, ...SUGGESTED_OLLAMA_MODELS]) {
    const found = names.find(
      (name) => name.toLowerCase() === preferred.toLowerCase(),
    )
    if (found) return found
  }
  const smallest = [...models].sort((a, b) => a.size - b.size)
  return smallest[0]?.name ?? (clean || DEFAULT_OLLAMA_MODEL)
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

async function consumeStream(
  response: Response,
  extract: (chunk: OllamaStreamChunk) => string | null | undefined,
  onToken: (token: string) => void,
  emptyMessage: string,
): Promise<string> {
  if (!response.body) {
    throw new OllamaError(
      'Ollama returned an empty response stream. Restart the model and try again.',
      'empty',
    )
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let output = ''
  let sawThinking = false

  const consumeLine = (line: string) => {
    const clean = line.trim()
    if (!clean) return
    let chunk: OllamaStreamChunk
    try {
      chunk = JSON.parse(clean) as OllamaStreamChunk
    } catch {
      return
    }
    if (typeof chunk.error === 'string' && chunk.error.trim()) {
      throw new OllamaError(`Ollama error: ${chunk.error.trim()}`, 'http')
    }
    if (typeof chunk.thinking === 'string' && chunk.thinking) {
      sawThinking = true
    }
    const piece = extract(chunk)
    if (typeof piece === 'string' && piece) {
      output += piece
      onToken(piece)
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

  if (!output.trim()) {
    if (sawThinking) {
      throw new OllamaError(
        'Ollama returned only hidden reasoning and no final answer. Update Ollama or choose a model that supports disabling thinking (think: false).',
        'empty',
      )
    }
    throw new OllamaError(emptyMessage, 'empty')
  }

  return output.trim()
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
  const response = await postOllama(
    '/api/generate',
    {
      model,
      system,
      prompt,
      stream: true,
      keep_alive: OLLAMA_KEEP_ALIVE,
      think: false,
      options: {
        ...BASE_OPTIONS,
        num_predict: 900,
      },
    },
    signal,
    model,
  )
  return consumeStream(
    response,
    (chunk) => chunk.response,
    onToken,
    'Ollama completed without returning a reflection. Try again or choose a different local model.',
  )
}

export async function streamOllamaChat({
  model,
  messages,
  signal,
  onToken,
  numPredict = 700,
  temperature = 0.35,
}: StreamChatOptions): Promise<string> {
  const response = await postOllama(
    '/api/chat',
    {
      model,
      messages,
      stream: true,
      keep_alive: OLLAMA_KEEP_ALIVE,
      think: false,
      options: {
        ...BASE_OPTIONS,
        temperature,
        num_predict: numPredict,
      },
    },
    signal,
    model,
  )
  return consumeStream(
    response,
    (chunk) =>
      chunk.message && typeof chunk.message.content === 'string'
        ? chunk.message.content
        : null,
    onToken,
    'Ollama completed without returning a reply. Try again or choose a different local model.',
  )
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
