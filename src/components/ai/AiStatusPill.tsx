import { Cpu, LoaderCircle } from 'lucide-react'
import { cn, formatBytes } from '@/lib/utils'

export interface AiStatusInfo {
  loading: boolean
  reachable: boolean
  modelCount: number
  totalVramBytes: number
  reflecting: boolean
  error: string | null
}

interface AiStatusPillProps extends AiStatusInfo {
  onOpenSettings: () => void
}

export function AiStatusPill({
  loading,
  reachable,
  modelCount,
  totalVramBytes,
  reflecting,
  error,
  onOpenSettings,
}: AiStatusPillProps) {
  const loaded = modelCount > 0
  let label = 'vram 0'
  let tone = 'border-line bg-panel text-dim hover:border-line-strong hover:text-muted'

  if (reflecting) {
    label = 'gpu busy'
    tone = 'border-red/50 bg-red/10 text-red'
  } else if (loading) {
    label = 'ai …'
  } else if (!reachable) {
    label = 'ai offline'
    tone = 'border-red/35 bg-red/5 text-red/90 hover:border-red/60'
  } else if (loaded) {
    label =
      totalVramBytes > 0
        ? `vram ${formatBytes(totalVramBytes)}`
        : `${modelCount} in ram`
    tone = 'border-blue/45 bg-blue/10 text-blue hover:border-blue'
  }

  const title = reflecting
    ? 'Local Ollama is generating. keep_alive=0 is set, so the model unloads when the reflection completes.'
    : !reachable && !loading
      ? `Ollama is offline at http://localhost:11434.\n\n${error ?? ''}\n\nClick for setup help.`
      : loaded
        ? `${modelCount} model${modelCount === 1 ? '' : 's'} resident in GPU memory (${formatBytes(totalVramBytes)}).\n\nClick to manage local AI.`
        : 'No model is resident. GPU VRAM is clear.\n\nClick to manage local AI.'

  return (
    <button
      type="button"
      onClick={onOpenSettings}
      title={title}
      aria-label={`Local AI status: ${label}. Open AI settings.`}
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 border px-1.5 text-[8px] uppercase tracking-[0.06em] transition-colors',
        tone,
      )}
    >
      {loading || reflecting ? (
        <LoaderCircle size={10} className="animate-spin" />
      ) : (
        <Cpu size={10} />
      )}
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}
