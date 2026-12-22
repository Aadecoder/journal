import {
  AlertTriangle,
  ArrowRight,
  Check,
  FolderOpen,
  RefreshCw,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import { useVault } from '@/context/VaultContext'
import type { ReactNode } from 'react'
import { Keycap } from '@/components/ui/Keycap'

const LOGO = [
  '  ▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄',
  '  █                               █',
  '  █   T E R M : J O U R N A L     █',
  '  █                               █',
  '  ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀',
  '             write · locally',
].join('\n')

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex h-full min-h-dvh items-center justify-center overflow-auto px-4 py-10 sm:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-[0.17]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(139,148,158,.16) 1px, transparent 1px), linear-gradient(90deg, rgba(139,148,158,.16) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
          maskImage:
            'radial-gradient(ellipse at center, black 15%, transparent 72%)',
        }}
      />
      <div className="relative w-full max-w-2xl border border-line bg-panel/95">
        <div className="flex h-8 items-center justify-between border-b border-line bg-raised px-3 text-[10px] uppercase tracking-[0.12em] text-dim">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 border border-red bg-red/15" />
            <span className="h-2 w-2 border border-line-strong" />
            <span className="h-2 w-2 border border-blue bg-blue/15" />
            <span className="ml-2 text-muted">term:journal</span>
          </div>
          <span>local-first markdown</span>
        </div>
        {children}
        <div className="flex h-7 items-center justify-between border-t border-line bg-canvas px-3 text-[10px] text-dim">
          <span>no backend / no account / no cloud</span>
          <span className="hidden sm:inline">chr / chromium file system</span>
        </div>
      </div>
    </div>
  )
}

function BootScreen() {
  return (
    <Frame>
      <div className="px-6 py-8 sm:px-10 sm:py-12">
        <pre className="mb-3 select-none text-[9px] leading-[1.25] text-blue sm:text-[10px]">
          {LOGO}
        </pre>
        <div className="space-y-1.5 text-[12px]">
          <p className="boot-line text-muted">
            <span className="text-blue">$</span> mount /journal/vault
          </p>
          <p
            className="boot-line text-muted"
            style={{ animationDelay: '80ms' }}
          >
            <span className="text-dim">..</span> discovering directory handles
          </p>
          <p
            className="boot-line text-muted"
            style={{ animationDelay: '160ms' }}
          >
            <span className="text-dim">..</span> checking write permission
            <span className="ml-1 inline-block h-3 w-1.5 animate-pulse bg-blue" />
          </p>
        </div>
      </div>
    </Frame>
  )
}

function UnsupportedScreen() {
  return (
    <Frame>
      <div className="px-6 py-8 sm:px-10 sm:py-12">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center border border-red/40 bg-red/10 text-red">
            <AlertTriangle size={18} />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-[0.14em] text-red">
              compatibility gate
            </div>
            <h1 className="text-lg font-semibold text-fg">
              Local folder access is unavailable
            </h1>
          </div>
        </div>
        <p className="max-w-lg text-[12px] leading-6 text-muted">
          term:journal writes directly to a folder on your disk using the File
          System Access API. This browser does not expose that API.
        </p>
        <div className="mt-6 border border-line bg-canvas p-4 text-[11px]">
          <p className="mb-3 text-[10px] uppercase tracking-[0.12em] text-dim">
            supported environments
          </p>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-fg">
              <Check size={13} className="text-blue" />
              Chrome / Edge / Chromium on desktop
            </div>
            <div className="flex items-center gap-2 text-fg">
              <Check size={13} className="text-blue" />
              Current Chrome on Android
            </div>
            <div className="flex items-center gap-2 text-muted">
              <span className="ml-[3px] mr-[2px] text-red">×</span>
              Firefox, Safari, and iOS are not supported
            </div>
          </div>
        </div>
        <p className="mt-5 text-[11px] leading-5 text-dim">
          The interface is responsive, but direct local-file sync is a desktop
          Chromium capability. Open this URL in a supported browser on the
          machine that holds your Markdown vault.
        </p>
      </div>
    </Frame>
  )
}

export function DirectoryGate() {
  const {
    status,
    error,
    vaultName,
    selectVault,
    reconnect,
    initializeVault,
    clearError,
  } = useVault()

  if (status === 'checking' || status === 'loading') {
    return <BootScreen />
  }

  if (status === 'unsupported') {
    return <UnsupportedScreen />
  }

  if (status === 'needs-permission') {
    return (
      <Frame>
        <div className="px-6 py-8 sm:px-10">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <div className="mb-2 text-[10px] uppercase tracking-[0.14em] text-blue">
                locked directory
              </div>
              <h1 className="text-lg font-semibold text-fg">
                Reconnect to your vault
              </h1>
            </div>
            <ShieldCheck size={20} className="mt-1 text-blue" />
          </div>
          <p className="text-[12px] leading-6 text-muted">
            Your browser remembers the folder handle, but needs a fresh
            permission grant after restarting. Reconnect to{' '}
            <span className="text-fg">{vaultName || 'your local folder'}</span>
            .
          </p>
          {error ? (
            <p className="mt-4 border-l-2 border-red bg-red/5 px-3 py-2 text-[11px] text-red">
              {error}
            </p>
          ) : null}
          <div className="mt-7 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void reconnect()}
              className="inline-flex h-9 items-center gap-2 border border-blue bg-blue px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-canvas transition-colors hover:bg-blue-bright"
            >
              <RefreshCw size={14} />
              Reconnect folder
            </button>
            <button
              type="button"
              onClick={() => {
                clearError()
                void selectVault()
              }}
              className="inline-flex h-9 items-center border border-line px-4 text-[11px] uppercase tracking-[0.08em] text-muted transition-colors hover:border-line-strong hover:text-fg"
            >
              Choose another folder
            </button>
          </div>
          <p className="mt-5 text-[10px] text-dim">
            The browser requires a click before it can request permission again.
          </p>
        </div>
      </Frame>
    )
  }

  if (status === 'needs-init') {
    return (
      <Frame>
        <div className="px-6 py-8 sm:px-10">
          <div className="mb-2 text-[10px] uppercase tracking-[0.14em] text-blue">
            empty vault
          </div>
          <h1 className="text-lg font-semibold text-fg">
            Initialize this directory?
          </h1>
          <p className="mt-3 max-w-xl text-[12px] leading-6 text-muted">
            <span className="text-fg">{vaultName}</span> contains no Markdown
            notes. I can create a small, portable journal structure inside it.
          </p>
          <div className="mt-6 border border-line bg-canvas p-4 font-mono text-[12px] leading-6">
            <p className="text-dim">selected-vault/</p>
            {[
              'daily/',
              'projects/',
              'archive/',
              '_journal/streaks.md',
              '_journal/daily-template.md',
            ].map(
              (entry) => (
                <p key={entry}>
                  <span className="text-blue">├── </span>
                  <span className="text-muted">{entry}</span>
                </p>
              ),
            )}
          </div>
          {error ? (
            <p className="mt-4 border-l-2 border-red bg-red/5 px-3 py-2 text-[11px] text-red">
              {error}
            </p>
          ) : null}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void initializeVault()}
              className="inline-flex h-9 items-center gap-2 border border-blue bg-blue px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-canvas transition-colors hover:bg-blue-bright"
            >
              <Check size={14} />
              Initialize vault
            </button>
            <button
              type="button"
              onClick={() => {
                clearError()
                void selectVault()
              }}
              className="inline-flex h-9 items-center border border-line px-4 text-[11px] uppercase tracking-[0.08em] text-muted transition-colors hover:border-line-strong hover:text-fg"
            >
              Choose another folder
            </button>
          </div>
        </div>
      </Frame>
    )
  }

  if (status === 'error') {
    const couldBePermission = /permission|denied|write access/i.test(
      error ?? '',
    )
    return (
      <Frame>
        <div className="px-6 py-8 sm:px-10">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center border border-red/40 bg-red/10 text-red">
              <AlertTriangle size={18} />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-red">
                vault error
              </div>
              <h1 className="text-lg font-semibold text-fg">
                The vault could not be opened
              </h1>
            </div>
          </div>
          <pre className="whitespace-pre-wrap border border-line bg-canvas p-4 text-[11px] leading-5 text-red">
            {error ?? 'Unknown filesystem error.'}
          </pre>
          <div className="mt-6 flex flex-wrap gap-2">
            {couldBePermission ? (
              <button
                type="button"
                onClick={() => void reconnect()}
                className="inline-flex h-9 items-center gap-2 border border-blue bg-blue px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-canvas"
              >
                <RefreshCw size={14} /> Reconnect
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                clearError()
                void selectVault()
              }}
              className="inline-flex h-9 items-center gap-2 border border-line bg-raised px-4 text-[11px] uppercase tracking-[0.08em] text-fg"
            >
              <FolderOpen size={14} /> Select directory
            </button>
          </div>
        </div>
      </Frame>
    )
  }

  return (
    <Frame>
      <div className="px-6 py-8 sm:px-10 sm:py-10">
        <div className="mb-7 flex items-start justify-between">
          <div>
            <pre className="mb-3 select-none text-[9px] leading-[1.25] text-blue sm:text-[10px]">
          {LOGO}
        </pre>
            <p className="mt-3 text-[11px] text-muted">
              a quiet place for daily writing, tasks and streaks.
            </p>
          </div>
          <Terminal size={24} className="mt-1 hidden text-dim sm:block" />
        </div>

        <div className="border border-line bg-canvas/70 p-4 sm:p-5">
          <p className="mb-1 text-[10px] uppercase tracking-[0.14em] text-blue">
            mount a local vault
          </p>
          <p className="text-[12px] leading-6 text-muted">
            Select a folder on this computer. term:journal reads and writes
            plain <span className="text-fg">.md</span> files directly, so your
            notes stay yours and can be committed with Git.
          </p>
          {error ? (
            <p className="mt-3 border-l-2 border-red bg-red/5 px-3 py-2 text-[11px] text-red">
              {error}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => void selectVault()}
            className="mt-5 inline-flex h-10 items-center gap-2 border border-blue bg-blue px-5 text-[11px] font-semibold uppercase tracking-[0.09em] text-canvas transition-colors hover:bg-blue-bright"
          >
            <FolderOpen size={15} />
            Select local directory
            <ArrowRight size={14} />
          </button>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-dim">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={12} className="text-blue" />
              permission scoped to the chosen folder
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-blue">·</span> Chromium only
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-4 text-[11px] text-muted sm:grid-cols-2">
          <div>
            <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-dim">
              file layout
            </p>
            <p>daily/ · projects/ · archive/</p>
            <p className="text-dim">_journal/streaks.md</p>
          </div>
          <div>
            <p className="mb-1 text-[10px] uppercase tracking-[0.12em] text-dim">
              keyboard first
            </p>
            <p className="flex flex-wrap items-center gap-1.5">
              <Keycap>Ctrl</Keycap>
              <Keycap>P</Keycap>
              <span>find</span>
              <span className="ml-1 flex items-center gap-1.5">
                <Keycap>?</Keycap> help
              </span>
            </p>
          </div>
        </div>
      </div>
    </Frame>
  )
}
