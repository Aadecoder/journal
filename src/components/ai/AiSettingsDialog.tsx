import {
  Check,
  CircleAlert,
  Cpu,
  HardDrive,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Unplug,
} from 'lucide-react'
import { useState } from 'react'
import type { AiSettings } from '@/types'
import type { AiRuntimeState, AiUnloadResult } from '@/hooks/useAiReflection'
import {
  DEFAULT_OLLAMA_MODEL,
  OLLAMA_BASE_URL,
  OLLAMA_NUM_CTX,
  SUGGESTED_OLLAMA_MODELS,
  isHttpsPage,
  resolveInstalledModel,
  type OllamaModel,
} from '@/lib/ai/ollama'
import { cn, formatBytes, pluralize } from '@/lib/utils'
import { Modal } from '@/components/ui/Modal'

interface AiSettingsDialogProps {
  open: boolean
  onClose: () => void
  settings: AiSettings
  onSettingsChange: (patch: Partial<AiSettings>) => void
  models: OllamaModel[]
  modelsLoading: boolean
  modelsError: string | null
  onRefreshModels: () => void
  onRefreshRuntime: () => void
  runtime: AiRuntimeState
  reflecting: boolean
  unloading: boolean
  onUnload: () => Promise<AiUnloadResult>
}

export function AiSettingsDialog({
  open,
  onClose,
  settings,
  onSettingsChange,
  models,
  modelsLoading,
  modelsError,
  onRefreshModels,
  onRefreshRuntime,
  runtime,
  reflecting,
  unloading,
  onUnload,
}: AiSettingsDialogProps) {
  const [unloadMessage, setUnloadMessage] = useState<{
    ok: boolean
    text: string
  } | null>(null)

  const model = settings.model.trim() || DEFAULT_OLLAMA_MODEL
  const installed = models.some((item) => item.name === model)
  const resident = runtime.models.find((item) => item.name === model)
  const fallback =
    !installed && models.length > 0
      ? resolveInstalledModel(models, model)
      : null
  const httpsBlocked = isHttpsPage()

  const runUnload = async () => {
    setUnloadMessage(null)
    const result = await onUnload()
    setUnloadMessage({ ok: result.ok, text: result.message })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Local AI"
      eyebrow="ollama"
      widthClass="max-w-2xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[8px] uppercase tracking-[0.05em] text-dim">
            <ShieldCheck size={10} className="text-blue" />
            notes stay on this machine · keep_alive=0 · think=false
          </p>
          <button
            type="button"
            onClick={onClose}
            className="h-7 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted hover:border-line-strong hover:text-fg"
          >
            close
          </button>
        </div>
      }
    >
      <div className="max-h-[68vh] overflow-y-auto">
        {httpsBlocked ? (
          <div className="flex items-start gap-2 border-b border-red/35 bg-red/5 p-3">
            <CircleAlert size={13} className="mt-0.5 shrink-0 text-red" />
            <div className="min-w-0">
              <p className="text-[9px] uppercase tracking-[0.08em] text-red">
                HTTPS page · local Ollama blocked by the browser
              </p>
              <p className="mt-1 text-[9px] leading-5 text-muted">
                This build is served over HTTPS, so the browser blocks plain
                HTTP requests to <span className="text-fg">{OLLAMA_BASE_URL}</span>{' '}
                as mixed content. Run the journal locally with{' '}
                <code className="text-muted">npm run dev</code> at{' '}
                <code className="text-muted">http://localhost:5173</code> to use
                local AI. Everything else in the app still works here.
              </p>
            </div>
          </div>
        ) : null}
        <section className="border-b border-line p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.1em] text-fg">
                <Sparkles size={11} className="text-blue" />
                reflection model
              </h3>
              <p className="mt-1 text-[9px] leading-5 text-dim">
                Loaded on demand from your local Ollama install with{' '}
                <code className="text-muted">think: false</code> so thinking
                models return a final answer. Nothing is sent to a cloud
                service.
              </p>
            </div>
            <span className="flex items-center gap-1.5 border border-line bg-canvas px-2 py-1 text-[8px] uppercase tracking-[0.05em] text-dim">
              <span
                className={cn(
                  'h-1.5 w-1.5',
                  runtime.loading
                    ? 'animate-pulse bg-blue'
                    : runtime.reachable
                      ? 'bg-blue'
                      : 'bg-red',
                )}
              />
              {runtime.loading
                ? 'checking'
                : runtime.reachable
                  ? 'ollama online'
                  : 'ollama offline'}
            </span>
          </div>

          <label className="mt-4 block text-[8px] uppercase tracking-[0.08em] text-dim">
            model name
          </label>
          <div className="mt-1.5 flex items-stretch gap-1.5">
            <input
              value={settings.model}
              onChange={(event) =>
                onSettingsChange({ model: event.target.value })
              }
              onBlur={() => {
                if (!settings.model.trim()) {
                  onSettingsChange({ model: DEFAULT_OLLAMA_MODEL })
                }
              }}
              list="ollama-model-options"
              placeholder={DEFAULT_OLLAMA_MODEL}
              spellCheck={false}
              className="terminal-input h-8 min-w-0 flex-1 border border-line bg-canvas px-2 text-[11px] text-fg outline-none placeholder:text-dim focus:border-blue"
              aria-label="Ollama model name"
            />
            <datalist id="ollama-model-options">
              {models.map((item) => (
                <option key={item.name} value={item.name} />
              ))}
            </datalist>
            <button
              type="button"
              onClick={onRefreshModels}
              disabled={modelsLoading}
              className="flex h-8 shrink-0 items-center gap-1.5 border border-line px-2 text-[8px] uppercase tracking-[0.06em] text-muted hover:border-line-strong hover:text-fg disabled:opacity-40"
            >
              <RefreshCw
                size={10}
                className={modelsLoading ? 'animate-spin' : undefined}
              />
              refresh
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {[DEFAULT_OLLAMA_MODEL, ...SUGGESTED_OLLAMA_MODELS].map(
              (name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => onSettingsChange({ model: name })}
                  className={cn(
                    'h-5 border px-1.5 text-[8px] transition-colors',
                    settings.model === name
                      ? 'border-blue/50 bg-blue/10 text-blue'
                      : 'border-line bg-canvas text-dim hover:border-line-strong hover:text-muted',
                  )}
                >
                  {name}
                </button>
              ),
            )}
          </div>

          <div className="mt-3 flex items-start gap-2 text-[9px] leading-5">
            {modelsLoading ? (
              <p className="flex items-center gap-1.5 text-dim">
                <LoaderCircle size={10} className="animate-spin" />
                reading installed models…
              </p>
            ) : modelsError ? (
              <p className="flex items-start gap-1.5 text-red">
                <CircleAlert size={11} className="mt-0.5 shrink-0" />
                <span className="break-words">{modelsError}</span>
              </p>
            ) : installed ? (
              <p className="flex items-center gap-1.5 text-muted">
                <Check size={11} className="shrink-0 text-blue" />
                {model} is installed locally
                {resident
                  ? ` · ${formatBytes(resident.sizeVram)} resident in VRAM`
                  : ' · not currently in VRAM'}
              </p>
            ) : models.length > 0 ? (
              <div className="min-w-0">
                <p className="flex items-start gap-1.5 text-dim">
                  <CircleAlert size={11} className="mt-0.5 shrink-0 text-red" />
                  <span>
                    {model} is not in the installed model list. Pull it with{' '}
                    <code className="text-muted">ollama pull {model}</code> or
                    pick an installed model.
                    {fallback ? ' Requests automatically fall back to an installed model.' : ''}
                  </span>
                </p>
                {fallback ? (
                  <button
                    type="button"
                    onClick={() => onSettingsChange({ model: fallback })}
                    className="mt-1.5 ml-[17px] h-6 border border-blue/40 bg-blue/5 px-2 text-[8px] uppercase tracking-[0.06em] text-blue hover:border-blue hover:bg-blue/10"
                  >
                    use installed {fallback}
                  </button>
                ) : null}
              </div>
            ) : (
              <p className="flex items-start gap-1.5 text-dim">
                <CircleAlert size={11} className="mt-0.5 shrink-0" />
                <span>
                  No local models were reported. Pull the default with{' '}
                  <code className="text-muted">
                    ollama pull {DEFAULT_OLLAMA_MODEL}
                  </code>
                  .
                </span>
              </p>
            )}
          </div>

          {models.length > 0 ? (
            <div className="mt-3 border border-line bg-canvas">
              <p className="border-b border-line px-2 py-1 text-[8px] uppercase tracking-[0.07em] text-dim">
                installed · {pluralize(models.length, 'model')}
              </p>
              <div className="max-h-32 overflow-y-auto">
                {models.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => onSettingsChange({ model: item.name })}
                    className={cn(
                      'flex w-full items-center gap-2 border-b border-line/60 px-2 py-1.5 text-left last:border-b-0',
                      item.name === settings.model
                        ? 'bg-blue/10'
                        : 'hover:bg-raised/60',
                    )}
                  >
                    <span
                      className={cn(
                        'h-1 w-1 shrink-0',
                        item.name === settings.model ? 'bg-blue' : 'bg-dim',
                      )}
                    />
                    <span className="marquee-label flex-1 text-[9px] text-muted">
                      {item.name}
                    </span>
                    <span className="shrink-0 text-[8px] text-dim">
                      {[
                        item.parameterSize,
                        item.quantizationLevel,
                        item.size > 0 ? formatBytes(item.size) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        <section className="border-b border-line p-4">
          <h3 className="text-[10px] uppercase tracking-[0.1em] text-fg">
            context &amp; history
          </h3>
          <div className="mt-3 flex items-start gap-2.5">
            <input
              id="ai-include-previous"
              type="checkbox"
              checked={settings.includePreviousDays}
              onChange={(event) =>
                onSettingsChange({
                  includePreviousDays: event.target.checked,
                })
              }
              className="mt-0.5 h-3 w-3 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <label
                  htmlFor="ai-include-previous"
                  className="cursor-pointer text-[10px] text-muted"
                >
                  include previous daily notes
                </label>
                <span className="flex items-center gap-1 text-[8px] uppercase tracking-[0.06em] text-dim">
                  up to
                  <input
                    id="ai-history-days"
                    type="number"
                    min={1}
                    max={30}
                    value={settings.historyDays}
                    disabled={!settings.includePreviousDays}
                    aria-label="Previous daily notes to include"
                    onChange={(event) => {
                      const parsed = Number(event.target.value)
                      if (
                        Number.isFinite(parsed) &&
                        event.target.value !== ''
                      ) {
                        onSettingsChange({ historyDays: parsed })
                      }
                    }}
                    className="terminal-input h-6 w-14 border border-line bg-canvas px-1.5 text-[10px] text-fg outline-none focus:border-blue disabled:opacity-40"
                  />
                  notes
                </span>
              </div>
              <p className="mt-1 text-[9px] leading-5 text-dim">
                Reads the most recent existing daily notes before the selected
                day (default 14, maximum 30) so the coach can spot repeated
                avoidance and long-running habit patterns. Notes are compacted
                into a bounded context and read only from the local vault.
              </p>
            </div>
          </div>
          <p className="mt-3 border-l border-line pl-2 text-[8px] leading-4 text-dim">
            Today&apos;s tasks, journal prose, streak check-ins and definitions
            are always included. Existing AI reflections are stripped from
            history so regenerating never trains on old model output. Requests
            use num_ctx={OLLAMA_NUM_CTX} with a bounded history budget, and
            follow-up answers are sent to local Ollama via{' '}
            <span className="text-muted">/api/chat</span> with keep_alive=0.
          </p>
        </section>

        <section className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.1em] text-fg">
                <HardDrive size={11} className="text-blue" />
                gpu memory
              </h3>
              <p className="mt-1 text-[9px] leading-5 text-dim">
                Ollama at <span className="text-muted">{OLLAMA_BASE_URL}</span>.
                Status is read from `/api/ps`.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void runUnload()}
              disabled={unloading || reflecting || !runtime.reachable}
              className="flex h-7 items-center gap-1.5 border border-red/40 bg-red/5 px-2.5 text-[8px] uppercase tracking-[0.06em] text-red hover:border-red hover:bg-red/10 disabled:opacity-40"
            >
              {unloading ? (
                <LoaderCircle size={10} className="animate-spin" />
              ) : (
                <Unplug size={10} />
              )}
              {unloading ? 'unloading…' : 'unload models'}
            </button>
          </div>

          <div className="mt-3 border border-line bg-canvas">
            <div className="flex items-center justify-between border-b border-line px-2 py-1.5">
              <span className="flex items-center gap-1.5 text-[8px] uppercase tracking-[0.07em] text-dim">
                <Cpu size={9} />
                {runtime.loading
                  ? 'checking /api/ps…'
                  : runtime.reachable
                    ? runtime.models.length > 0
                      ? `${pluralize(runtime.models.length, 'model')} resident · ${formatBytes(runtime.totalVramBytes)}`
                      : 'no model resident · vram clear'
                    : 'status unavailable'}
              </span>
              <button
                type="button"
                onClick={onRefreshRuntime}
                className="text-dim hover:text-muted"
                aria-label="Refresh local AI status"
                title="Refresh local AI status"
              >
                <RefreshCw size={10} />
              </button>
            </div>
            {runtime.models.length > 0 ? (
              runtime.models.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center gap-2 border-b border-line/60 px-2 py-1.5 last:border-b-0"
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 shrink-0',
                      item.name === model ? 'bg-red' : 'bg-blue',
                    )}
                  />
                  <span className="marquee-label flex-1 text-[9px] text-muted">
                    {item.name}
                  </span>
                  <span className="shrink-0 text-[8px] text-dim">
                    {formatBytes(item.sizeVram)}
                  </span>
                </div>
              ))
            ) : (
              <p className="px-2 py-2 text-[9px] leading-5 text-dim">
                {runtime.reachable
                  ? 'Nothing is wasting VRAM. Every reflection request also sets keep_alive=0 so the model unloads immediately after it finishes.'
                  : 'Start Ollama to inspect GPU memory and select a model.'}
              </p>
            )}
          </div>

          {reflecting ? (
            <p className="mt-2 flex items-center gap-1.5 text-[8px] text-blue">
              <LoaderCircle size={9} className="animate-spin" />
              a local AI request is running; unload is disabled until it
              finishes or is cancelled.
            </p>
          ) : null}

          {unloadMessage ? (
            <p
              className={cn(
                'mt-2 flex items-start gap-1.5 border px-2 py-1.5 text-[9px] leading-5',
                unloadMessage.ok
                  ? 'border-blue/30 bg-blue/5 text-muted'
                  : 'border-red/30 bg-red/5 text-red',
              )}
            >
              {unloadMessage.ok ? (
                <Check size={11} className="mt-0.5 shrink-0 text-blue" />
              ) : (
                <CircleAlert size={11} className="mt-0.5 shrink-0" />
              )}
              <span className="break-words">{unloadMessage.text}</span>
            </p>
          ) : null}

          {!runtime.reachable && !runtime.loading ? (
            <div className="mt-3 border border-red/30 bg-red/5 p-2.5">
              <p className="flex items-center gap-1.5 text-[8px] uppercase tracking-[0.07em] text-red">
                <CircleAlert size={10} />
                local service offline
              </p>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words text-[8px] leading-4 text-muted">
                {runtime.error}
              </pre>
            </div>
          ) : null}
        </section>
      </div>
    </Modal>
  )
}
