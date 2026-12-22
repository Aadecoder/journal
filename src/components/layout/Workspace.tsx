import { Check, X } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { Pane, PreviewMode, View, VimMode, VaultTreeNode } from '@/types'
import { useVault } from '@/context/VaultContext'
import { useAiReflection } from '@/hooks/useAiReflection'
import { useGlobalKeymap } from '@/hooks/useGlobalKeymap'
import { useMediaQuery, useVimEnabled } from '@/hooks/useMediaQuery'
import { parentPath } from '@/lib/vault/filesystem'
import { todayKey } from '@/lib/date'
import { wordCount } from '@/lib/utils'
import { TitleBar } from '@/components/layout/TitleBar'
import { WorkspaceTabs } from '@/components/layout/WorkspaceTabs'
import { CommandBar } from '@/components/layout/CommandBar'
import { StatusLine } from '@/components/layout/StatusLine'
import { JournalRail } from '@/components/layout/JournalRail'
import { VaultSidebar } from '@/components/sidebar/VaultSidebar'
import { NotePane } from '@/components/editor/NotePane'
import { CalendarView } from '@/components/calendar/CalendarView'
import { StreakView } from '@/components/streaks/StreakView'
import { TaskPanel } from '@/components/tasks/TaskPanel'
import {
  CommandPalette,
  type AppCommand,
} from '@/components/overlays/CommandPalette'
import { HelpOverlay } from '@/components/overlays/HelpOverlay'
import { VaultDialog } from '@/components/overlays/VaultDialog'
import { PromptDialog } from '@/components/overlays/PromptDialog'
import { MoveDialog } from '@/components/overlays/MoveDialog'
import { DailyTemplateDialog } from '@/components/overlays/DailyTemplateDialog'
import { AiReflectionDialog } from '@/components/ai/AiReflectionDialog'
import { AiSettingsDialog } from '@/components/ai/AiSettingsDialog'
import { Modal } from '@/components/ui/Modal'

type PromptState =
  | { kind: 'note'; folder: string }
  | { kind: 'folder'; parent: string }
  | {
      kind: 'rename'
      path: string
      currentName: string
      entryKind: 'file' | 'folder'
    }
  | null

const viewPanes: Record<View, Pane[]> = {
  journal: ['sidebar', 'editor', 'tasks'],
  calendar: ['sidebar', 'calendar'],
  streaks: ['sidebar', 'streaks'],
}

function primaryPane(view: View): Pane {
  if (view === 'calendar') return 'calendar'
  if (view === 'streaks') return 'streaks'
  return 'editor'
}

export function Workspace() {
  const vault = useVault()
  const ai = useAiReflection()
  const {
    reflect: runAiReflection,
    unloadModels: unloadAiModels,
    refreshModels: refreshAiModels,
    refreshRuntime: refreshAiRuntime,
  } = ai
  const vimEnabled = useVimEnabled()
  const isWide = useMediaQuery('(min-width: 1280px)')
  const [view, setView] = useState<View>('journal')
  const [selectedDate, setSelectedDate] = useState(todayKey())
  const [previewMode, setPreviewMode] = useState<PreviewMode>('source')
  const [activePane, setActivePane] = useState<Pane>('sidebar')
  const [mode, setMode] = useState<VimMode>('normal')
  const [paletteMode, setPaletteMode] = useState<'find' | 'command' | null>(
    null,
  )
  const [helpOpen, setHelpOpen] = useState(false)
  const [vaultOpen, setVaultOpen] = useState(false)
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false)
  const [templateOpen, setTemplateOpen] = useState(false)
  const [aiNotice, setAiNotice] = useState<{
    ok: boolean
    text: string
  } | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [prompt, setPrompt] = useState<PromptState>(null)
  const [moveTarget, setMoveTarget] = useState<VaultTreeNode | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<VaultTreeNode | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [focusRequest, setFocusRequest] = useState<{
    path: string
    token: number
  } | null>(null)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const [line, setLine] = useState(1)
  const [column, setColumn] = useState(1)
  const [editorFocusSignal, setEditorFocusSignal] = useState(0)
  const activePaneRef = useRef(activePane)
  activePaneRef.current = activePane

  const note = vault.activeNote
  const words = useMemo(() => wordCount(note?.content ?? ''), [note?.content])
  const aiDialogOpen = ai.session !== null
  const anyOverlay =
    paletteMode !== null ||
    helpOpen ||
    vaultOpen ||
    aiSettingsOpen ||
    templateOpen ||
    aiDialogOpen ||
    prompt !== null ||
    moveTarget !== null ||
    deleteTarget !== null ||
    archiveOpen
  const childKeyboardEnabled = vimEnabled && !anyOverlay

  const focusPane = useCallback(
    (pane: Pane) => {
      setActivePane(pane)
      if (!vimEnabled) return
      setMode('normal')
      window.setTimeout(() => {
        if (pane === 'editor' && previewMode !== 'preview') {
          setEditorFocusSignal((current) => current + 1)
          return
        }
        const element = document.querySelector<HTMLElement>(
          `[data-pane-root="${pane}"]`,
        )
        element?.focus({ preventScroll: true })
      }, 40)
    },
    [previewMode, vimEnabled],
  )

  const cyclePane = useCallback(
    (direction: 1 | -1) => {
      const panes = viewPanes[view]
      const currentIndex = panes.indexOf(activePaneRef.current)
      const startIndex = currentIndex === -1 ? 0 : currentIndex
      const nextIndex =
        (startIndex + direction + panes.length) % panes.length
      focusPane(panes[nextIndex])
    },
    [focusPane, view],
  )

  const switchView = useCallback(
    (next: View) => {
      setView(next)
      setSidebarOpen(false)
      const primary = primaryPane(next)
      if (vimEnabled) {
        focusPane(primary)
      } else {
        setActivePane(primary)
      }
    },
    [focusPane, vimEnabled],
  )

  const openNoteFromSidebar = useCallback(
    async (path: string) => {
      await vault.openNote(path)
      setView('journal')
      setSidebarOpen(false)
      const opened = vault.notes.find((item) => item.path === path)
      if (opened) {
        const date = /^(\d{4}-\d{2}-\d{2})\.md$/i.exec(opened.name)?.[1]
        if (date) setSelectedDate(date)
      }
      if (vimEnabled) focusPane('editor')
      else setActivePane('editor')
    },
    [focusPane, vault, vimEnabled],
  )

  const openDate = useCallback(
    async (date: string) => {
      setSelectedDate(date)
      await vault.openDaily(date)
      setView('journal')
      if (vimEnabled) focusPane('editor')
      else setActivePane('editor')
    },
    [focusPane, vault, vimEnabled],
  )

  const openToday = useCallback(async () => {
    const key = todayKey()
    await vault.openDaily(key)
    setSelectedDate(key)
    setView('journal')
    if (vimEnabled) focusPane('editor')
    else setActivePane('editor')
  }, [focusPane, vault, vimEnabled])

  const analyzeToday = useCallback(async () => {
    const key = todayKey()
    const target = await vault.openDaily(key)
    setSelectedDate(key)
    setView('journal')
    if (!target) return
    setActivePane('editor')
    void runAiReflection(target)
  }, [runAiReflection, vault])

  const reflectCurrentNote = useCallback(() => {
    const target = vault.activeNote
    if (!target?.date) return
    void runAiReflection(target)
  }, [runAiReflection, vault.activeNote])

  const openAiSettings = useCallback(() => {
    setAiSettingsOpen(true)
  }, [])

  const unloadFromCommand = useCallback(async () => {
    const result = await unloadAiModels()
    setAiNotice({ ok: result.ok, text: result.message })
  }, [unloadAiModels])

  const openFinder = useCallback(() => {
    setPaletteMode('find')
    setMode('search')
    setSidebarOpen(false)
  }, [])

  const openCommands = useCallback(() => {
    setPaletteMode('command')
    setMode('command')
    setSidebarOpen(false)
  }, [])

  const closePalette = useCallback(() => {
    setPaletteMode(null)
    setMode('normal')
  }, [])

  const openNewNote = useCallback(
    (folderPath?: string) => {
      const folder =
        folderPath ??
        (note && !note.date ? parentPath(note.path) : 'projects')
      vault.clearError()
      setPrompt({ kind: 'note', folder })
    },
    [note, vault],
  )

  const openNewFolder = useCallback(
    (parent?: string) => {
      const folder =
        parent ?? (note && !note.date ? parentPath(note.path) : '')
      vault.clearError()
      setPrompt({ kind: 'folder', parent: folder })
    },
    [note, vault],
  )

  const openRenameEntry = useCallback(
    (node: VaultTreeNode) => {
      vault.clearError()
      setPrompt({
        kind: 'rename',
        path: node.path,
        currentName: node.name,
        entryKind: node.kind,
      })
    },
    [vault],
  )

  const openMoveEntry = useCallback(
    (node: VaultTreeNode) => {
      vault.clearError()
      setMoveTarget(node)
    },
    [vault],
  )

  const openDeleteEntry = useCallback(
    (node: VaultTreeNode) => {
      vault.clearError()
      setDeleteTarget(node)
    },
    [vault],
  )

  const openTemplateDialog = useCallback(() => {
    setTemplateOpen(true)
  }, [])

  const cyclePreview = useCallback(() => {
    setPreviewMode((current) => {
      if (current === 'source') return 'split'
      if (current === 'split') return 'preview'
      return 'source'
    })
  }, [])

  const activateSidebar = useCallback(() => {
    setActivePane('sidebar')
    setMode('normal')
  }, [])

  const activateEditor = useCallback(() => {
    setActivePane('editor')
  }, [])

  const activateTasks = useCallback(() => {
    setActivePane('tasks')
    setMode('normal')
  }, [])

  const activateCalendar = useCallback(() => {
    setActivePane('calendar')
    setMode('normal')
  }, [])

  const activateStreaks = useCallback(() => {
    setActivePane('streaks')
    setMode('normal')
  }, [])

  useEffect(() => {
    if (note?.date) setSelectedDate(note.date)
    setLine(1)
    setColumn(1)
  }, [note?.date, note?.path])

  useEffect(() => {
    if (!vimEnabled) setMode('normal')
  }, [vimEnabled])

  useEffect(() => {
    if (!aiSettingsOpen) return
    void refreshAiModels()
    void refreshAiRuntime()
  }, [aiSettingsOpen, refreshAiModels, refreshAiRuntime])

  useEffect(() => {
    if (!aiNotice) return
    const timer = window.setTimeout(() => setAiNotice(null), 6000)
    return () => window.clearTimeout(timer)
  }, [aiNotice])

  useEffect(() => {
    if (view === 'journal' && activePane === 'calendar') {
      setActivePane('sidebar')
    }
  }, [activePane, view])

  const confirmPrompt = useCallback(
    async (value: string): Promise<boolean> => {
      if (!prompt) return false
      if (prompt.kind === 'note') {
        const path = await vault.createNote(prompt.folder, value)
        if (!path) return false
        setView('journal')
        setSidebarOpen(false)
        window.setTimeout(() => {
          if (vimEnabled) focusPane('editor')
        }, 60)
        return true
      }
      if (prompt.kind === 'folder') {
        const path = await vault.createFolder(prompt.parent, value)
        return Boolean(path)
      }
      const nextPath = await vault.renameEntry(prompt.path, value)
      if (!nextPath) return false
      setFocusRequest({ path: nextPath, token: Date.now() })
      window.setTimeout(() => {
        if (vimEnabled) focusPane('sidebar')
      }, 60)
      return true
    },
    [focusPane, prompt, vault, vimEnabled],
  )

  const confirmMoveEntry = useCallback(
    async (targetFolder: string): Promise<boolean> => {
      if (!moveTarget) return false
      const nextPath = await vault.moveEntry(moveTarget.path, targetFolder)
      if (!nextPath) return false
      setFocusRequest({ path: nextPath, token: Date.now() })
      return true
    },
    [moveTarget, vault],
  )

  const confirmDeleteEntry = useCallback(async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      const deleted = await vault.deleteEntry(deleteTarget.path)
      if (!deleted) return
      setDeleteTarget(null)
      setFocusRequest(null)
      window.setTimeout(() => {
        if (vimEnabled) focusPane('sidebar')
      }, 60)
    } finally {
      setDeleting(false)
    }
  }, [deleteTarget, deleting, focusPane, vault, vimEnabled])

  const archiveNote = useCallback(async () => {
    if (archiving) return
    setArchiving(true)
    try {
      await vault.archiveActiveNote()
      setArchiveOpen(false)
      setView('journal')
      if (vimEnabled) focusPane('editor')
    } finally {
      setArchiving(false)
    }
  }, [archiving, focusPane, vault, vimEnabled])

  const commands: AppCommand[] = [
    {
      id: 'open-today',
      label: "Open today's daily note",
      description: 'Jump to the daily entry for the current date.',
      keys: ['Space', 'd'],
      section: 'journal',
      run: () => void openToday(),
    },
    {
      id: 'ai-reflect',
      label: "AI: Analyze Today's Entry",
      description:
        'Generate a candid local reflection from today’s tasks, prose and streaks.',
      section: 'ai',
      run: () => void analyzeToday(),
    },
    {
      id: 'ai-unload',
      label: 'AI: Unload Model from VRAM',
      description:
        'Ask local Ollama to release the active model and free GPU memory.',
      section: 'ai',
      run: () => void unloadFromCommand(),
    },
    {
      id: 'ai-settings',
      label: 'AI: Configure Local Model',
      description:
        'Choose the Ollama model and include recent days as reflection context.',
      section: 'ai',
      run: openAiSettings,
    },
    {
      id: 'new-note',
      label: 'New note',
      description: 'Create a Markdown file in the current folder.',
      keys: ['Space', 'n'],
      section: 'journal',
      run: () => openNewNote(),
    },
    {
      id: 'new-folder',
      label: 'New folder',
      description: 'Create a directory inside the vault.',
      keys: ['Space', 'N'],
      section: 'vault',
      run: () => openNewFolder(),
    },
    {
      id: 'daily-template',
      label: 'Edit daily-note template',
      description:
        'Customize the Markdown used for newly created daily notes.',
      section: 'vault',
      run: openTemplateDialog,
    },
    {
      id: 'journal',
      label: 'Go to journal',
      description: 'Open the daily writing view.',
      keys: ['g', 'd'],
      section: 'navigate',
      run: () => switchView('journal'),
    },
    {
      id: 'calendar',
      label: 'Go to calendar',
      description: 'Browse days and open historical entries.',
      keys: ['g', 'c'],
      section: 'navigate',
      run: () => switchView('calendar'),
    },
    {
      id: 'streaks',
      label: 'Go to streaks',
      description: 'Review journal activity and custom streak heatmaps.',
      keys: ['g', 's'],
      section: 'navigate',
      run: () => switchView('streaks'),
    },
    {
      id: 'preview',
      label: 'Cycle editor view',
      description: 'Switch between source, split, and preview.',
      keys: ['Space', 'p'],
      section: 'editor',
      run: cyclePreview,
    },
    {
      id: 'save',
      label: 'Save note',
      description: 'Write the current buffer to disk immediately.',
      keys: ['Ctrl', 'S'],
      section: 'editor',
      run: () => void vault.saveNow(),
    },
    {
      id: 'refresh',
      label: 'Rescan vault',
      description: 'Re-read the directory tree and daily index from disk.',
      keys: ['Space', 'r'],
      section: 'vault',
      run: () => void vault.refreshVault(),
    },
    {
      id: 'find',
      label: 'Find a note',
      description: 'Fuzzy search every Markdown file in the vault.',
      keys: ['Ctrl', 'P'],
      section: 'vault',
      run: openFinder,
    },
    {
      id: 'help',
      label: 'Keyboard reference',
      description: 'Open the full list of shortcuts and Vim bindings.',
      keys: ['?'],
      section: 'help',
      run: () => setHelpOpen(true),
    },
    {
      id: 'vault',
      label: 'Vault information',
      description: 'Inspect folder details, refresh, or switch vaults.',
      section: 'vault',
      run: () => setVaultOpen(true),
    },
  ]

  if (note && !note.date) {
    commands.push({
      id: 'archive',
      label: 'Archive current note',
      description: 'Move this note into the archive/ folder.',
      section: 'vault',
      run: () => setArchiveOpen(true),
    })
  }

  const appKeyboardEnabled =
    vimEnabled &&
    mode === 'normal' &&
    !anyOverlay &&
    (activePane !== 'editor' || previewMode === 'preview')

  const { pendingKeys } = useGlobalKeymap({
    enabled: appKeyboardEnabled,
    bindings: [
      { keys: ['tab'], run: () => cyclePane(1) },
      { keys: ['shift+tab'], run: () => cyclePane(-1) },
      { keys: ['?'], run: () => setHelpOpen(true) },
      { keys: [':'], run: openCommands },
      { keys: ['/'], run: openFinder },
      { keys: ['1'], run: () => switchView('journal') },
      { keys: ['2'], run: () => switchView('calendar') },
      { keys: ['3'], run: () => switchView('streaks') },
      { keys: ['g', 'd'], run: () => switchView('journal') },
      { keys: ['g', 'c'], run: () => switchView('calendar') },
      { keys: ['g', 's'], run: () => switchView('streaks') },
      { keys: ['space', 'f'], run: openFinder },
      { keys: ['space', 'n'], run: () => openNewNote() },
      { keys: ['space', 'N'], run: () => openNewFolder() },
      { keys: ['space', 'd'], run: () => void openToday() },
      { keys: ['space', 'w'], run: () => void vault.saveNow() },
      { keys: ['space', 'r'], run: () => void vault.refreshVault() },
      { keys: ['space', 'e'], run: () => focusPane('sidebar') },
      { keys: ['space', 'p'], run: cyclePreview },
      { keys: ['space', 'c'], run: () => switchView('calendar') },
      { keys: ['space', 's'], run: () => switchView('streaks') },
    ],
  })

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const modifier = event.metaKey || event.ctrlKey
      if (!modifier || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 's') {
        event.preventDefault()
        void vault.saveNow()
        return
      }
      if (key === 'p') {
        if (
          helpOpen ||
          vaultOpen ||
          aiSettingsOpen ||
          templateOpen ||
          aiDialogOpen ||
          prompt ||
          moveTarget ||
          deleteTarget ||
          archiveOpen
        ) {
          return
        }
        event.preventDefault()
        if (event.shiftKey) openCommands()
        else if (!paletteMode) openFinder()
      }
    }
    window.addEventListener('keydown', handleShortcut, true)
    return () => window.removeEventListener('keydown', handleShortcut, true)
  }, [
    aiDialogOpen,
    aiSettingsOpen,
    archiveOpen,
    deleteTarget,
    helpOpen,
    moveTarget,
    openCommands,
    openFinder,
    paletteMode,
    prompt,
    templateOpen,
    vault,
    vaultOpen,
  ])

  const openPaletteMode = (next: 'find' | 'command') => {
    setPaletteMode(next)
    setMode(next === 'find' ? 'search' : 'command')
  }

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-canvas">
      <TitleBar
        vaultName={vault.vaultName}
        view={view}
        onOpenSidebar={() => setSidebarOpen(true)}
        onOpenFinder={openFinder}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenVault={() => setVaultOpen(true)}
      />
      <WorkspaceTabs view={view} onChange={switchView} />
      <CommandBar
        onOpenFinder={openFinder}
        onOpenCommands={openCommands}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <VaultSidebar
          tree={vault.tree}
          vaultName={vault.vaultName}
          activePath={note?.path ?? null}
          activePane={activePane}
          keyboardEnabled={childKeyboardEnabled}
          vimEnabled={vimEnabled}
          noteCount={vault.notes.length}
          dailyCount={Object.keys(vault.dailyIndex).length}
          mobileOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onOpenNote={(path) => void openNoteFromSidebar(path)}
          onNewNote={openNewNote}
          onNewFolder={openNewFolder}
          onRenameEntry={openRenameEntry}
          onMoveEntry={openMoveEntry}
          onDeleteEntry={openDeleteEntry}
          onEditTemplate={openTemplateDialog}
          onRefresh={() => void vault.refreshVault()}
          onActivate={activateSidebar}
          focusRequest={focusRequest}
        />

        <main className="flex min-w-0 flex-1 overflow-hidden">
          {view === 'journal' ? (
            <div className="flex min-h-0 w-full flex-1 flex-col xl:flex-row">
              <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                <div className="min-h-0 flex-1">
                  <NotePane
                    note={note}
                    previewMode={previewMode}
                    saveState={vault.saveState}
                    vimEnabled={vimEnabled}
                    focusSignal={editorFocusSignal}
                    words={words}
                    onPreviewModeChange={setPreviewMode}
                    onContentChange={vault.updateActiveContent}
                    onModeChange={setMode}
                    onCursorChange={(nextLine, nextColumn) => {
                      setLine(nextLine)
                      setColumn(nextColumn)
                    }}
                    onActivate={activateEditor}
                    onCyclePane={cyclePane}
                    onSave={() => void vault.saveNow()}
                    onOpenToday={() => void openToday()}
                    onArchive={() => setArchiveOpen(true)}
                    canArchive={Boolean(note && !note.date)}
                    onNewNote={() => openNewNote()}
                    ai={{
                      loading: ai.runtime.loading,
                      reachable: ai.runtime.reachable,
                      modelCount: ai.runtime.models.length,
                      totalVramBytes: ai.runtime.totalVramBytes,
                      reflecting: ai.reflecting,
                      error: ai.runtime.error,
                    }}
                    onAiReflect={reflectCurrentNote}
                    onOpenAiSettings={openAiSettings}
                  />
                </div>
                {!isWide ? (
                  <TaskPanel
                    notePath={note?.path ?? null}
                    content={note?.content ?? ''}
                    activePane={activePane}
                    keyboardEnabled={childKeyboardEnabled}
                    vimEnabled={vimEnabled}
                    mode={mode}
                    className="h-[clamp(178px,28vh,258px)] flex-none"
                    onToggle={vault.toggleTask}
                    onAdd={vault.addTask}
                    onDelete={vault.deleteTask}
                    onActivate={activateTasks}
                    onModeChange={setMode}
                    onOpenToday={() => void openToday()}
                  />
                ) : null}
              </div>
              {isWide ? (
                <JournalRail
                  activeNote={note}
                  dailyIndex={vault.dailyIndex}
                  streaks={vault.streaks}
                  selectedDate={selectedDate}
                  activePane={activePane}
                  keyboardEnabled={childKeyboardEnabled}
                  vimEnabled={vimEnabled}
                  mode={mode}
                  onSelectDate={setSelectedDate}
                  onOpenDate={(date) => void openDate(date)}
                  onOpenToday={() => void openToday()}
                  onActivateTasks={activateTasks}
                  onModeChange={setMode}
                  onToggleTask={vault.toggleTask}
                  onAddTask={vault.addTask}
                  onDeleteTask={vault.deleteTask}
                  onToggleStreak={(definition, completed) =>
                    vault.toggleStreak(definition, completed)
                  }
                />
              ) : null}
            </div>
          ) : view === 'calendar' ? (
            <CalendarView
              selectedDate={selectedDate}
              dailyIndex={vault.dailyIndex}
              streaks={vault.streaks}
              activePane={activePane}
              keyboardEnabled={childKeyboardEnabled}
              vimEnabled={vimEnabled}
              mode={mode}
              readNoteContent={vault.readNoteContent}
              onSelectDate={setSelectedDate}
              onOpenDate={(date) => void openDate(date)}
              onActivate={activateCalendar}
            />
          ) : (
            <StreakView
              dailyIndex={vault.dailyIndex}
              streaks={vault.streaks}
              activeNote={note}
              activePane={activePane}
              keyboardEnabled={childKeyboardEnabled}
              vimEnabled={vimEnabled}
              mode={mode}
              onActivate={activateStreaks}
              onOpenToday={() => void openToday()}
              onToggleStreak={vault.toggleStreak}
              onAddStreak={vault.addStreak}
              onDeleteStreak={vault.deleteStreak}
              onStreakColor={vault.setStreakColor}
            />
          )}
        </main>
      </div>

      <StatusLine
        mode={mode}
        vimEnabled={vimEnabled}
        path={note?.path ?? null}
        pane={activePane}
        saveState={vault.saveState}
        lastSavedAt={vault.lastSavedAt}
        line={line}
        column={column}
        words={words}
        pendingKeys={pendingKeys}
      />

      {paletteMode ? (
        <CommandPalette
          mode={paletteMode}
          notes={vault.notes}
          commands={commands}
          onModeChange={openPaletteMode}
          onClose={closePalette}
          onOpenNote={(path) => void openNoteFromSidebar(path)}
          readNoteContent={vault.readNoteContent}
        />
      ) : null}

      <HelpOverlay open={helpOpen} onClose={() => setHelpOpen(false)} />
      <VaultDialog open={vaultOpen} onClose={() => setVaultOpen(false)} />
      <AiReflectionDialog
        session={ai.session}
        onClose={ai.closeReflection}
        onRetry={ai.retryReflection}
        onAskFollowUp={ai.askFollowUp}
        onRevise={ai.reviseReflection}
      />
      {aiSettingsOpen ? (
        <AiSettingsDialog
          open
          onClose={() => setAiSettingsOpen(false)}
          settings={ai.settings}
          onSettingsChange={ai.updateSettings}
          models={ai.models}
          modelsLoading={ai.modelsLoading}
          modelsError={ai.modelsError}
          onRefreshModels={() => void ai.refreshModels()}
          onRefreshRuntime={() => void ai.refreshRuntime()}
          runtime={ai.runtime}
          reflecting={ai.reflecting}
          unloading={ai.unloading}
          onUnload={ai.unloadModels}
        />
      ) : null}

      <PromptDialog
        key={
          prompt === null
            ? 'prompt-closed'
            : prompt.kind === 'rename'
              ? `rename:${prompt.path}`
              : prompt.kind === 'note'
                ? `note:${prompt.folder}`
                : `folder:${prompt.parent}`
        }
        open={prompt !== null}
        title={
          prompt?.kind === 'folder'
            ? 'New folder'
            : prompt?.kind === 'rename'
              ? prompt.entryKind === 'folder'
                ? 'Rename folder'
                : 'Rename note'
              : 'New note'
        }
        eyebrow={
          prompt?.kind === 'folder'
            ? 'vault directory'
            : prompt?.kind === 'rename'
              ? 'rename entry'
              : 'markdown file'
        }
        label={
          prompt?.kind === 'folder'
            ? 'folder name'
            : prompt?.kind === 'rename'
              ? prompt.entryKind === 'folder'
                ? 'folder name'
                : 'file name'
              : 'file name'
        }
        placeholder={
          prompt?.kind === 'folder'
            ? 'reference'
            : prompt?.kind === 'rename'
              ? prompt.currentName
              : 'untitled'
        }
        initialValue={prompt?.kind === 'rename' ? prompt.currentName : ''}
        description={
          prompt
            ? prompt.kind === 'folder'
              ? `Create inside ${prompt.parent || 'the vault root'}`
              : prompt.kind === 'rename'
                ? `Rename "${prompt.path}". ${
                    prompt.entryKind === 'folder'
                      ? 'All files inside the folder keep their contents and move with it.'
                      : 'The .md extension is preserved.'
                  }`
                : `Create inside ${prompt.folder || 'the vault root'}. The .md extension is added automatically.`
            : undefined
        }
        error={vault.error}
        confirmLabel={
          prompt?.kind === 'folder'
            ? 'create folder'
            : prompt?.kind === 'rename'
              ? 'rename'
              : 'create note'
        }
        busyLabel={
          prompt?.kind === 'folder'
            ? 'creating…'
            : prompt?.kind === 'rename'
              ? 'renaming…'
              : 'opening…'
        }
        onClose={() => setPrompt(null)}
        onConfirm={confirmPrompt}
      />

      <MoveDialog
        key={`move:${moveTarget?.path ?? 'closed'}`}
        open={moveTarget !== null}
        path={moveTarget?.path ?? ''}
        kind={moveTarget?.kind ?? 'file'}
        tree={vault.tree}
        error={vault.error}
        onClose={() => setMoveTarget(null)}
        onConfirm={confirmMoveEntry}
      />

      <DailyTemplateDialog
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
      />

      <Modal
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null)
        }}
        title={deleteTarget?.kind === 'folder' ? 'Delete folder' : 'Delete file'}
        eyebrow="permanent removal"
        widthClass="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
              className="h-7 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted hover:text-fg disabled:opacity-40"
            >
              cancel
            </button>
            <button
              type="button"
              onClick={() => void confirmDeleteEntry()}
              disabled={deleting}
              className="flex h-7 items-center gap-1.5 border border-red bg-red px-3 text-[9px] font-semibold uppercase tracking-[0.07em] text-canvas hover:bg-red-dim disabled:opacity-40"
            >
              {deleting ? 'deleting…' : 'delete permanently'}
            </button>
          </div>
        }
      >
        <div className="p-4">
          <p className="text-[11px] leading-5 text-muted">
            Delete{' '}
            <span className="break-all text-fg">{deleteTarget?.path}</span> from
            the vault folder?
          </p>
          {deleteTarget?.kind === 'folder' ? (
            <p className="mt-2 border border-red/30 bg-red/5 px-2.5 py-2 text-[9px] leading-5 text-red">
              This removes the folder and everything inside it recursively,
              including any non-Markdown files. This cannot be undone from the
              journal.
            </p>
          ) : (
            <p className="mt-2 text-[9px] leading-5 text-dim">
              This removes the Markdown file from disk. This cannot be undone
              from the journal.
            </p>
          )}
          {vault.error ? (
            <p className="mt-2 border border-red/40 bg-red/5 px-2 py-1.5 text-[9px] leading-4 text-red">
              {vault.error}
            </p>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={archiveOpen}
        onClose={() => {
          if (!archiving) setArchiveOpen(false)
        }}
        title="Archive note"
        eyebrow="move file"
        widthClass="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setArchiveOpen(false)}
              disabled={archiving}
              className="h-7 border border-line px-3 text-[9px] uppercase tracking-[0.07em] text-muted hover:text-fg"
            >
              cancel
            </button>
            <button
              type="button"
              onClick={() => void archiveNote()}
              disabled={archiving}
              className="h-7 border border-red bg-red px-3 text-[9px] font-semibold uppercase tracking-[0.07em] text-canvas hover:bg-red-dim disabled:opacity-40"
            >
              {archiving ? 'moving…' : 'move to archive'}
            </button>
          </div>
        }
      >
        <div className="p-4">
          <p className="text-[11px] leading-5 text-muted">
            Move{' '}
            <span className="text-fg">{note?.path}</span> into{' '}
            <span className="text-muted">archive/</span>? The file stays on
            disk and can still be found from the explorer.
          </p>
          <p className="mt-2 text-[9px] text-dim">
            This only moves the Markdown file. Nothing is deleted.
          </p>
        </div>
      </Modal>

      {aiNotice ? (
        <div
          className={
            aiNotice.ok
              ? 'fixed bottom-20 right-2 z-40 w-[min(92vw,420px)] animate-slide-in border border-blue/50 bg-panel px-3 py-2 shadow-[0_18px_60px_rgba(0,0,0,0.45)] sm:right-3'
              : 'fixed bottom-20 right-2 z-40 w-[min(92vw,420px)] animate-slide-in border border-red/50 bg-panel px-3 py-2 shadow-[0_18px_60px_rgba(0,0,0,0.45)] sm:right-3'
          }
          role="status"
        >
          <div className="flex items-start gap-2">
            {aiNotice.ok ? (
              <Check size={12} className="mt-[2px] shrink-0 text-blue" />
            ) : (
              <span className="mt-[1px] shrink-0 font-semibold text-red">!</span>
            )}
            <p
              className={
                aiNotice.ok
                  ? 'min-w-0 flex-1 break-words text-[9px] leading-4 text-muted'
                  : 'min-w-0 flex-1 break-words text-[9px] leading-4 text-red'
              }
            >
              {aiNotice.text}
            </p>
            <button
              type="button"
              onClick={() => setAiNotice(null)}
              className="shrink-0 text-dim hover:text-fg"
              aria-label="Dismiss AI notice"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      ) : null}

      {vault.error ? (
        <div className="fixed bottom-9 right-2 z-40 w-[min(92vw,420px)] animate-slide-in border border-red/50 bg-panel px-3 py-2 shadow-[0_18px_60px_rgba(0,0,0,0.45)] sm:right-3">
          <div className="flex items-start gap-2">
            <span className="mt-[1px] font-semibold text-red">!</span>
            <p className="min-w-0 flex-1 break-words text-[9px] leading-4 text-red">
              {vault.error}
            </p>
            <button
              type="button"
              onClick={vault.clearError}
              className="shrink-0 text-dim hover:text-fg"
              aria-label="Dismiss error"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
