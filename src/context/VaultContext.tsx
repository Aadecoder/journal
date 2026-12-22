import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type {
  ActiveNote,
  DailyMeta,
  SaveState,
  StreakColor,
  StreakDefinition,
  VaultStatus,
  VaultTreeNode,
} from '@/types'
import {
  DAILY_TEMPLATE_PATH,
  DEFAULT_DAILY_TEMPLATE,
  buildDailyMeta,
  createDailyNote,
  dailyDateFromPath,
} from '@/lib/markdown/daily'
import {
  parseStreakConfig,
  serializeStreakConfig,
} from '@/lib/markdown/streaks'
import {
  addTask as addTaskToMarkdown,
  deleteTask as deleteTaskFromMarkdown,
  toggleTask as toggleTaskInMarkdown,
} from '@/lib/markdown/tasks'
import { toggleDailyStreak } from '@/lib/markdown/streaks'
import { todayKey } from '@/lib/date'
import { slugify } from '@/lib/utils'
import {
  loadVaultHandle,
  saveVaultHandle,
} from '@/lib/vault/idb'
import {
  createFolderAt,
  createNoteAt,
  deleteEntry as deleteEntryAtPath,
  ensureVaultStructure,
  isFileSystemAccessSupported,
  moveEntry as moveEntryToFolder,
  moveNote,
  pickVaultDirectory,
  readDailyTemplate,
  readNote,
  readStreakConfig,
  renameEntry as renameEntryAtPath,
  scanVault,
  verifyPermission,
  writeDailyTemplate,
  writeNote,
  writeStreakConfig,
} from '@/lib/vault/filesystem'

const DAILY_FOLDER = 'daily'

interface VaultContextValue {
  status: VaultStatus
  error: string | null
  vaultName: string
  tree: VaultTreeNode[]
  notes: VaultTreeNode[]
  dailyIndex: Record<string, DailyMeta>
  streaks: StreakDefinition[]
  dailyTemplate: string
  activeNote: ActiveNote | null
  saveState: SaveState
  lastSavedAt: Date | null
  selectVault: () => Promise<void>
  reconnect: () => Promise<void>
  initializeVault: () => Promise<void>
  refreshVault: () => Promise<void>
  openNote: (path: string) => Promise<void>
  openDaily: (dateKey: string) => Promise<ActiveNote | null>
  readNoteContent: (path: string) => Promise<string>
  updateActiveContent: (content: string) => void
  saveNow: () => Promise<boolean>
  createNote: (folderPath: string, name: string) => Promise<string | null>
  createFolder: (folderPath: string, name: string) => Promise<string | null>
  renameEntry: (path: string, newName: string) => Promise<string | null>
  moveEntry: (path: string, targetFolder: string) => Promise<string | null>
  deleteEntry: (path: string) => Promise<boolean>
  saveDailyTemplate: (content: string) => Promise<boolean>
  archiveActiveNote: () => Promise<void>
  toggleTask: (line: number, checked: boolean) => void
  addTask: (text: string) => void
  deleteTask: (line: number) => void
  toggleStreak: (definition: StreakDefinition, completed: boolean) => void
  addStreak: (name: string, color: StreakColor) => Promise<void>
  deleteStreak: (id: string) => Promise<void>
  setStreakColor: (id: string, color: StreakColor) => Promise<void>
  clearError: () => void
}

const VaultContext = createContext<VaultContextValue | null>(null)

async function buildDailyIndex(
  root: FileSystemDirectoryHandle,
  notes: VaultTreeNode[],
  definitions: StreakDefinition[],
): Promise<Record<string, DailyMeta>> {
  const candidates = notes.filter((note) => dailyDateFromPath(note.path))
  const index: Record<string, DailyMeta> = {}
  const batchSize = 16

  for (let start = 0; start < candidates.length; start += batchSize) {
    const batch = candidates.slice(start, start + batchSize)
    const results = await Promise.all(
      batch.map(async (note) => {
        try {
          const content = await readNote(root, note.path)
          return buildDailyMeta(note.path, content, definitions)
        } catch {
          return null
        }
      }),
    )

    for (const meta of results) {
      if (!meta) continue
      const current = index[meta.date]
      if (!current || meta.path.startsWith(`${DAILY_FOLDER}/`)) {
        index[meta.date] = meta
      }
    }
  }

  return index
}

function activeFromNote(path: string, content: string): ActiveNote {
  return {
    path,
    name: path.split('/').pop() ?? path,
    content,
    savedContent: content,
    date: dailyDateFromPath(path),
  }
}

export function VaultProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<VaultStatus>('checking')
  const [error, setError] = useState<string | null>(null)
  const [vaultName, setVaultName] = useState('')
  const [tree, setTree] = useState<VaultTreeNode[]>([])
  const [notes, setNotes] = useState<VaultTreeNode[]>([])
  const [dailyIndex, setDailyIndex] = useState<Record<string, DailyMeta>>({})
  const [streaks, setStreaks] = useState<StreakDefinition[]>([])
  const [dailyTemplate, setDailyTemplate] = useState(DEFAULT_DAILY_TEMPLATE)
  const [activeNote, setActiveNote] = useState<ActiveNote | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)

  const rootRef = useRef<FileSystemDirectoryHandle | null>(null)
  const activeRef = useRef<ActiveNote | null>(null)
  const notesRef = useRef<VaultTreeNode[]>([])
  const streaksRef = useRef<StreakDefinition[]>([])
  const saveTimerRef = useRef<number | null>(null)
  const mountedRef = useRef(true)
  const bootRef = useRef(false)
  const saveNowRef = useRef<() => Promise<boolean>>(async () => true)
  const [savedHandle, setSavedHandle] =
    useState<FileSystemDirectoryHandle | null>(null)

  const updateActive = useCallback((note: ActiveNote | null) => {
    activeRef.current = note
    setActiveNote(note)
  }, [])

  const updateDailyMetaForContent = useCallback(
    (note: ActiveNote, content: string) => {
      if (!note.date) return
      const meta = buildDailyMeta(note.path, content, streaksRef.current)
      if (!meta) return
      setDailyIndex((current) => ({ ...current, [note.date!]: meta }))
    },
    [],
  )

  const clearSaveTimer = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
  }, [])

  const saveNow = useCallback(async (): Promise<boolean> => {
    clearSaveTimer()
    const note = activeRef.current
    const root = rootRef.current
    if (!note || !root || note.content === note.savedContent) {
      if (note && note.content === note.savedContent) {
        setSaveState('saved')
      }
      return true
    }

    const contentToSave = note.content
    setSaveState('saving')
    try {
      await writeNote(root, note.path, contentToSave)
      if (!mountedRef.current) return true
      const current = activeRef.current
      if (current && current.path === note.path) {
        const next = {
          ...current,
          savedContent: contentToSave,
        }
        activeRef.current = next
        setActiveNote(next)
        updateDailyMetaForContent(next, next.content)
        setSaveState(
          current.content === contentToSave ? 'saved' : 'dirty',
        )
      }
      setLastSavedAt(new Date())
      return true
    } catch (cause) {
      if (mountedRef.current) {
        setSaveState('error')
        setError(
          cause instanceof Error
            ? `Unable to write ${note.path}: ${cause.message}`
            : `Unable to write ${note.path}.`,
        )
      }
      return false
    }
  }, [clearSaveTimer, updateDailyMetaForContent])

  useEffect(() => {
    saveNowRef.current = saveNow
  }, [saveNow])

  const flushBeforeSwitch = useCallback(async (): Promise<boolean> => {
    if (
      activeRef.current &&
      activeRef.current.content !== activeRef.current.savedContent
    ) {
      return saveNowRef.current()
    }
    return true
  }, [])

  const applyScan = useCallback(
    (
      handle: FileSystemDirectoryHandle,
      nextTree: VaultTreeNode[],
      nextNotes: VaultTreeNode[],
      nextIndex: Record<string, DailyMeta>,
      definitions: StreakDefinition[],
    ) => {
      rootRef.current = handle
      notesRef.current = nextNotes
      streaksRef.current = definitions
      setVaultName(handle.name)
      setTree(nextTree)
      setNotes(nextNotes)
      setDailyIndex(nextIndex)
      setStreaks(definitions)
    },
    [],
  )

  const reloadVaultState = useCallback(
    async (handle: FileSystemDirectoryHandle) => {
      const config = await readStreakConfig(handle)
      const definitions = parseStreakConfig(config)
      const scan = await scanVault(handle)
      const nextIndex = await buildDailyIndex(handle, scan.notes, definitions)
      notesRef.current = scan.notes
      streaksRef.current = definitions
      applyScan(handle, scan.tree, scan.notes, nextIndex, definitions)
      const template = await readDailyTemplate(handle)
      setDailyTemplate(template)
      return { scan, definitions, nextIndex, template }
    },
    [applyScan],
  )

  const openDateInternal = useCallback(
    async (
      handle: FileSystemDirectoryHandle,
      dateKey: string,
      definitions: StreakDefinition[],
      knownIndex: Record<string, DailyMeta>,
      currentTree: VaultTreeNode[],
      currentNotes: VaultTreeNode[],
    ): Promise<{
      note: ActiveNote
      index: Record<string, DailyMeta>
      tree: VaultTreeNode[]
      notes: VaultTreeNode[]
    } | null> => {
      let nextIndex = knownIndex
      let meta: DailyMeta | undefined = nextIndex[dateKey]
      let treeValue = currentTree
      let notesValue = currentNotes

      if (!meta) {
        const template = await readDailyTemplate(handle)
        const content = createDailyNote(dateKey, definitions, template)
        const path = await createNoteAt(
          handle,
          DAILY_FOLDER,
          `${dateKey}.md`,
          content,
        )
        const scan = await scanVault(handle)
        treeValue = scan.tree
        notesValue = scan.notes
        notesRef.current = notesValue
        const newMeta = buildDailyMeta(path, content, definitions)
        if (newMeta) {
          nextIndex = { ...nextIndex, [dateKey]: newMeta }
        }
        meta = newMeta ?? undefined
        if (!meta) return null
      }

      const content = await readNote(handle, meta.path)
      return {
        note: activeFromNote(meta.path, content),
        index: nextIndex,
        tree: treeValue,
        notes: notesValue,
      }
    },
    [],
  )

  const loadVaultHandleInternal = useCallback(
    async (handle: FileSystemDirectoryHandle) => {
      setError(null)
      setStatus('loading')
      try {
        const config = await readStreakConfig(handle)
        const definitions = parseStreakConfig(config)
        const template = await readDailyTemplate(handle)
        const scan = await scanVault(handle)
        const nextIndex = await buildDailyIndex(
          handle,
          scan.notes,
          definitions,
        )
        setDailyTemplate(template)

        if (scan.notes.length === 0) {
          applyScan(handle, scan.tree, scan.notes, nextIndex, definitions)
          setStatus('needs-init')
          return
        }

        const opened = await openDateInternal(
          handle,
          todayKey(),
          definitions,
          nextIndex,
          scan.tree,
          scan.notes,
        )
        applyScan(
          handle,
          opened?.tree ?? scan.tree,
          opened?.notes ?? scan.notes,
          opened?.index ?? nextIndex,
          definitions,
        )
        updateActive(opened?.note ?? null)
        setSaveState('saved')
        setStatus('ready')
      } catch (cause) {
        if (!mountedRef.current) return
        setError(
          cause instanceof Error
            ? cause.message
            : 'Unable to read the selected directory.',
        )
        setStatus('error')
      }
    },
    [applyScan, openDateInternal, updateActive],
  )

  const initializeVault = useCallback(async () => {
    const handle = rootRef.current ?? savedHandle
    if (!handle) return
    setStatus('loading')
    setError(null)
    try {
      await ensureVaultStructure(handle)
      await saveVaultHandle(handle)
      await loadVaultHandleInternal(handle)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to initialize this folder.',
      )
      setStatus('error')
    }
  }, [loadVaultHandleInternal, savedHandle])

  const selectVault = useCallback(async () => {
    if (!isFileSystemAccessSupported()) {
      setStatus('unsupported')
      return
    }
    setError(null)
    try {
      const handle = await pickVaultDirectory()
      const permission = await verifyPermission(handle, true)
      if (permission !== 'granted') {
        setError('Write access was not granted for this folder.')
        setStatus('needs-vault')
        return
      }
      rootRef.current = handle
      setSavedHandle(handle)
      setVaultName(handle.name)
      await saveVaultHandle(handle)
      await loadVaultHandleInternal(handle)
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') {
        setStatus((current) =>
          current === 'checking' ? 'needs-vault' : current,
        )
        return
      }
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to open the selected folder.',
      )
      setStatus('needs-vault')
    }
  }, [loadVaultHandleInternal])

  const reconnect = useCallback(async () => {
    const handle =
      rootRef.current ??
      savedHandle ??
      (await loadVaultHandle().catch(() => null))
    if (!handle) {
      setStatus('needs-vault')
      return
    }
    setError(null)
    setStatus('loading')
    try {
      const permission = await verifyPermission(handle, true)
      if (permission !== 'granted') {
        setError(
          'Permission was not granted. Select the folder again to restore access.',
        )
        setStatus('needs-permission')
        return
      }
      rootRef.current = handle
      setSavedHandle(handle)
      await loadVaultHandleInternal(handle)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to reconnect to the folder.',
      )
      setStatus('needs-permission')
    }
  }, [loadVaultHandleInternal, savedHandle])

  const refreshVault = useCallback(async () => {
    const handle = rootRef.current
    if (!handle) return
    await flushBeforeSwitch()
    setError(null)
    try {
      await reloadVaultState(handle)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to refresh the vault.',
      )
    }
  }, [flushBeforeSwitch, reloadVaultState])

  const openNote = useCallback(
    async (path: string) => {
      const handle = rootRef.current
      if (!handle) return
      if (activeRef.current?.path === path) return
      await flushBeforeSwitch()
      try {
        const content = await readNote(handle, path)
        updateActive(activeFromNote(path, content))
        setSaveState('saved')
        setError(null)
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Unable to open ${path}: ${cause.message}`
            : `Unable to open ${path}.`,
        )
      }
    },
    [flushBeforeSwitch, updateActive],
  )

  const openDaily = useCallback(
    async (dateKey: string): Promise<ActiveNote | null> => {
      const handle = rootRef.current
      if (!handle) return null
      if (activeRef.current?.date === dateKey) return activeRef.current
      await flushBeforeSwitch()
      try {
        const opened = await openDateInternal(
          handle,
          dateKey,
          streaksRef.current,
          dailyIndex,
          tree,
          notes,
        )
        if (!opened) return null
        applyScan(
          handle,
          opened.tree,
          opened.notes,
          opened.index,
          streaksRef.current,
        )
        updateActive(opened.note)
        setSaveState('saved')
        setError(null)
        return opened.note
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Unable to open ${dateKey}: ${cause.message}`
            : `Unable to open ${dateKey}.`,
        )
        return null
      }
    },
    [
      applyScan,
      dailyIndex,
      flushBeforeSwitch,
      notes,
      openDateInternal,
      tree,
      updateActive,
    ],
  )

  const readNoteContent = useCallback(async (path: string) => {
    const handle = rootRef.current
    if (!handle) throw new Error('No vault is open.')
    return readNote(handle, path)
  }, [])

  const updateActiveContent = useCallback(
    (content: string) => {
      const current = activeRef.current
      if (!current || current.content === content) return
      const next = { ...current, content }
      activeRef.current = next
      setActiveNote(next)
      setSaveState('dirty')
      updateDailyMetaForContent(next, content)
      clearSaveTimer()
      saveTimerRef.current = window.setTimeout(() => {
        void saveNowRef.current()
      }, 650)
    },
    [clearSaveTimer, updateDailyMetaForContent],
  )

  const createNote = useCallback(
    async (folderPath: string, name: string): Promise<string | null> => {
      const handle = rootRef.current
      if (!handle) return null
      try {
        await flushBeforeSwitch()
        const path = await createNoteAt(handle, folderPath, name, '')
        const scan = await scanVault(handle)
        notesRef.current = scan.notes
        setTree(scan.tree)
        setNotes(scan.notes)
        const content = await readNote(handle, path)
        updateActive(activeFromNote(path, content))
        setSaveState('saved')
        setError(null)
        return path
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Unable to create note: ${cause.message}`
            : 'Unable to create note.',
        )
        return null
      }
    },
    [flushBeforeSwitch, updateActive],
  )

  const createFolder = useCallback(
    async (folderPath: string, name: string): Promise<string | null> => {
      const handle = rootRef.current
      if (!handle) return null
      try {
        const path = await createFolderAt(handle, folderPath, name)
        const scan = await scanVault(handle)
        notesRef.current = scan.notes
        setTree(scan.tree)
        setNotes(scan.notes)
        setError(null)
        return path
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Unable to create folder: ${cause.message}`
            : 'Unable to create folder.',
        )
        return null
      }
    },
    [],
  )

  const replaceActivePath = useCallback(
    (oldPath: string, newPath: string) => {
      const current = activeRef.current
      if (!current) return
      let nextPath: string | null = null
      if (current.path === oldPath) {
        nextPath = newPath
      } else if (current.path.startsWith(`${oldPath}/`)) {
        nextPath = `${newPath}${current.path.slice(oldPath.length)}`
      }
      if (!nextPath || nextPath === current.path) return
      const next = activeFromNote(nextPath, current.content)
      next.savedContent = current.savedContent
      updateActive(next)
      if (next.date) updateDailyMetaForContent(next, next.content)
    },
    [updateActive, updateDailyMetaForContent],
  )

  const renameEntry = useCallback(
    async (path: string, newName: string): Promise<string | null> => {
      const handle = rootRef.current
      if (!handle) return null
      try {
        if (!(await flushBeforeSwitch())) {
          throw new Error(
            'Unsaved changes could not be written. Rename cancelled.',
          )
        }
        const nextPath = await renameEntryAtPath(handle, path, newName)
        replaceActivePath(path, nextPath)
        await reloadVaultState(handle)
        setSaveState('saved')
        setError(null)
        return nextPath
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Unable to rename "${path}": ${cause.message}`
            : `Unable to rename "${path}".`,
        )
        return null
      }
    },
    [flushBeforeSwitch, reloadVaultState, replaceActivePath],
  )

  const moveEntry = useCallback(
    async (path: string, targetFolder: string): Promise<string | null> => {
      const handle = rootRef.current
      if (!handle) return null
      try {
        if (!(await flushBeforeSwitch())) {
          throw new Error(
            'Unsaved changes could not be written. Move cancelled.',
          )
        }
        const nextPath = await moveEntryToFolder(
          handle,
          path,
          targetFolder,
        )
        replaceActivePath(path, nextPath)
        await reloadVaultState(handle)
        setSaveState('saved')
        setError(null)
        return nextPath
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Unable to move "${path}": ${cause.message}`
            : `Unable to move "${path}".`,
        )
        return null
      }
    },
    [flushBeforeSwitch, reloadVaultState, replaceActivePath],
  )

  const deleteEntry = useCallback(
    async (path: string): Promise<boolean> => {
      const handle = rootRef.current
      if (!handle) return false
      try {
        if (!(await flushBeforeSwitch())) {
          throw new Error(
            'Unsaved changes could not be written. Delete cancelled.',
          )
        }
        await deleteEntryAtPath(handle, path)
        const current = activeRef.current
        if (
          current &&
          (current.path === path || current.path.startsWith(`${path}/`))
        ) {
          updateActive(null)
        }
        await reloadVaultState(handle)
        setSaveState('saved')
        setError(null)
        return true
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Unable to delete "${path}": ${cause.message}`
            : `Unable to delete "${path}".`,
        )
        return false
      }
    },
    [flushBeforeSwitch, reloadVaultState, updateActive],
  )

  const saveDailyTemplate = useCallback(
    async (content: string): Promise<boolean> => {
      const handle = rootRef.current
      if (!handle) return false
      try {
        await writeDailyTemplate(handle, content)
        setDailyTemplate(content)
        const current = activeRef.current
        if (current && current.path === DAILY_TEMPLATE_PATH) {
          updateActive({
            ...current,
            content,
            savedContent: content,
          })
        }
        const scan = await scanVault(handle)
        notesRef.current = scan.notes
        setTree(scan.tree)
        setNotes(scan.notes)
        setError(null)
        return true
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Unable to save daily template: ${cause.message}`
            : 'Unable to save daily template.',
        )
        return false
      }
    },
    [updateActive],
  )

  const archiveActiveNote = useCallback(async () => {
    const handle = rootRef.current
    const note = activeRef.current
    if (!handle || !note) return
    try {
      if (!(await flushBeforeSwitch())) {
        throw new Error('Unsaved changes could not be written. Archive cancelled.')
      }
      await moveNote(handle, note.path, 'archive')
      const config = await readStreakConfig(handle)
      const definitions = parseStreakConfig(config)
      const scan = await scanVault(handle)
      const nextIndex = await buildDailyIndex(
        handle,
        scan.notes,
        definitions,
      )
      notesRef.current = scan.notes
      streaksRef.current = definitions
      updateActive(null)
      applyScan(handle, scan.tree, scan.notes, nextIndex, definitions)
      const opened = await openDateInternal(
        handle,
        todayKey(),
        definitions,
        nextIndex,
        scan.tree,
        scan.notes,
      )
      if (opened) {
        applyScan(
          handle,
          opened.tree,
          opened.notes,
          opened.index,
          definitions,
        )
        updateActive(opened.note)
      }
      setSaveState('saved')
      setError(null)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? `Unable to archive note: ${cause.message}`
          : 'Unable to archive note.',
      )
    }
  }, [
    applyScan,
    flushBeforeSwitch,
    openDateInternal,
    updateActive,
  ])

  const toggleTask = useCallback(
    (line: number, checked: boolean) => {
      const note = activeRef.current
      if (!note) return
      updateActiveContent(toggleTaskInMarkdown(note.content, line, checked))
    },
    [updateActiveContent],
  )

  const addTask = useCallback(
    (text: string) => {
      const note = activeRef.current
      if (!note) return
      updateActiveContent(addTaskToMarkdown(note.content, text))
    },
    [updateActiveContent],
  )

  const deleteTask = useCallback(
    (line: number) => {
      const note = activeRef.current
      if (!note) return
      updateActiveContent(deleteTaskFromMarkdown(note.content, line))
    },
    [updateActiveContent],
  )

  const toggleStreak = useCallback(
    (definition: StreakDefinition, completed: boolean) => {
      const note = activeRef.current
      if (!note || !note.date) return
      updateActiveContent(
        toggleDailyStreak(note.content, definition, completed),
      )
    },
    [updateActiveContent],
  )

  const persistStreakDefinitions = useCallback(
    async (definitions: StreakDefinition[]) => {
      const handle = rootRef.current
      if (!handle) return
      await writeStreakConfig(handle, serializeStreakConfig(definitions))
      streaksRef.current = definitions
      setStreaks(definitions)
      const nextIndex = await buildDailyIndex(
        handle,
        notesRef.current,
        definitions,
      )
      setDailyIndex(nextIndex)
    },
    [],
  )

  const addStreak = useCallback(
    async (name: string, color: StreakColor) => {
      const clean = name.trim()
      if (!clean) return
      const idBase = slugify(clean) || `streak-${Date.now()}`
      let id = idBase
      let counter = 2
      while (streaksRef.current.some((streak) => streak.id === id)) {
        id = `${idBase}-${counter}`
        counter += 1
      }
      const next = [
        ...streaksRef.current,
        { id, name: clean, color },
      ]
      try {
        await persistStreakDefinitions(next)
        setError(null)
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Unable to save streak: ${cause.message}`
            : 'Unable to save streak.',
        )
      }
    },
    [persistStreakDefinitions],
  )

  const deleteStreak = useCallback(
    async (id: string) => {
      const next = streaksRef.current.filter((streak) => streak.id !== id)
      try {
        await persistStreakDefinitions(next)
        setError(null)
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Unable to delete streak: ${cause.message}`
            : 'Unable to delete streak.',
        )
      }
    },
    [persistStreakDefinitions],
  )

  const setStreakColor = useCallback(
    async (id: string, color: StreakColor) => {
      const next = streaksRef.current.map((streak) =>
        streak.id === id ? { ...streak, color } : streak,
      )
      try {
        await persistStreakDefinitions(next)
        setError(null)
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Unable to update streak: ${cause.message}`
            : 'Unable to update streak.',
        )
      }
    },
    [persistStreakDefinitions],
  )

  const clearError = useCallback(() => setError(null), [])

  useEffect(() => {
    mountedRef.current = true
    if (bootRef.current) return
    bootRef.current = true

    const boot = async () => {
      if (!isFileSystemAccessSupported()) {
        setStatus('unsupported')
        return
      }

      try {
        const handle = await loadVaultHandle()
        if (!handle) {
          setStatus('needs-vault')
          return
        }
        setSavedHandle(handle)
        setVaultName(handle.name)
        rootRef.current = handle
        const permission = await verifyPermission(handle, false)
        if (permission === 'granted') {
          await loadVaultHandleInternal(handle)
        } else {
          setStatus('needs-permission')
        }
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Unable to restore the previous folder.',
        )
        setStatus('needs-vault')
      }
    }

    void boot()

    return () => {
      mountedRef.current = false
      clearSaveTimer()
    }
  }, [clearSaveTimer, loadVaultHandleInternal])

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      const note = activeRef.current
      if (note && note.content !== note.savedContent) {
        event.preventDefault()
      }
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void saveNowRef.current()
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  useEffect(() => {
    if (status === 'ready' && activeNote) {
      document.title = `term:journal — ${activeNote.name}`
    } else {
      document.title = 'term:journal'
    }
  }, [activeNote, status])

  const value = useMemo<VaultContextValue>(
    () => ({
      status,
      error,
      vaultName,
      tree,
      notes,
      dailyIndex,
      streaks,
      dailyTemplate,
      activeNote,
      saveState,
      lastSavedAt,
      selectVault,
      reconnect,
      initializeVault,
      refreshVault,
      openNote,
      openDaily,
      readNoteContent,
      updateActiveContent,
      saveNow,
      createNote,
      createFolder,
      renameEntry,
      moveEntry,
      deleteEntry,
      saveDailyTemplate,
      archiveActiveNote,
      toggleTask,
      addTask,
      deleteTask,
      toggleStreak,
      addStreak,
      deleteStreak,
      setStreakColor,
      clearError,
    }),
    [
      status,
      error,
      vaultName,
      tree,
      notes,
      dailyIndex,
      streaks,
      dailyTemplate,
      activeNote,
      saveState,
      lastSavedAt,
      selectVault,
      reconnect,
      initializeVault,
      refreshVault,
      openNote,
      openDaily,
      readNoteContent,
      updateActiveContent,
      saveNow,
      createNote,
      createFolder,
      renameEntry,
      moveEntry,
      deleteEntry,
      saveDailyTemplate,
      archiveActiveNote,
      toggleTask,
      addTask,
      deleteTask,
      toggleStreak,
      addStreak,
      deleteStreak,
      setStreakColor,
      clearError,
    ],
  )

  return (
    <VaultContext.Provider value={value}>{children}</VaultContext.Provider>
  )
}

export function useVault(): VaultContextValue {
  const context = useContext(VaultContext)
  if (!context) {
    throw new Error('useVault must be used inside VaultProvider.')
  }
  return context
}
