import type { VaultTreeNode } from '@/types'
import { DEFAULT_STREAK_CONFIG } from '@/lib/markdown/streaks'
import { getNoteTitle } from '@/lib/utils'

const IGNORED_DIRECTORIES = new Set([
  '.git',
  '.svn',
  '.hg',
  '.obsidian',
  '.trash',
  'node_modules',
  'dist',
  'build',
])

const MAX_DEPTH = 8
const MAX_NOTES = 5000

export interface VaultScan {
  tree: VaultTreeNode[]
  notes: VaultTreeNode[]
}

export function isFileSystemAccessSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof window.showDirectoryPicker === 'function'
  )
}

export async function pickVaultDirectory(): Promise<FileSystemDirectoryHandle> {
  if (!isFileSystemAccessSupported()) {
    throw new Error('This browser does not support local folder access.')
  }
  return window.showDirectoryPicker!({
    id: 'term-journal-vault',
    mode: 'readwrite',
  })
}

export async function verifyPermission(
  handle: FileSystemDirectoryHandle,
  request = false,
): Promise<PermissionState> {
  if (
    typeof handle.queryPermission !== 'function' ||
    typeof handle.requestPermission !== 'function'
  ) {
    return 'granted'
  }
  const descriptor = { mode: 'readwrite' as const }
  try {
    const current = await handle.queryPermission(descriptor)
    if (current === 'granted') return current
    if (current !== 'prompt' || !request) return current
    return await handle.requestPermission(descriptor)
  } catch {
    return 'denied'
  }
}

export function splitPath(path: string): string[] {
  return path.split('/').filter(Boolean)
}

export function joinPath(...parts: string[]): string {
  return parts.filter(Boolean).join('/')
}

export function parentPath(path: string): string {
  return splitPath(path).slice(0, -1).join('/')
}

export function baseName(path: string): string {
  return path.split('/').pop() ?? path
}

export async function getDirectoryAtPath(
  root: FileSystemDirectoryHandle,
  path: string,
  create = false,
): Promise<FileSystemDirectoryHandle> {
  let current = root
  for (const segment of splitPath(path)) {
    current = await current.getDirectoryHandle(segment, { create })
  }
  return current
}

export async function getFileHandleAtPath(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<FileSystemFileHandle> {
  const directory = await getDirectoryAtPath(root, parentPath(path))
  return directory.getFileHandle(baseName(path))
}

async function safeReadDirectory(
  directory: FileSystemDirectoryHandle,
): Promise<Map<string, FileSystemDirectoryHandle | FileSystemFileHandle>> {
  const entries = new Map<
    string,
    FileSystemDirectoryHandle | FileSystemFileHandle
  >()
  for await (const [name, handle] of directory.entries()) {
    entries.set(name, handle)
  }
  return entries
}

const DAILY_FILE_PATTERN = /^\d{4}-\d{2}-\d{2}\.md$/i

function sortNodes(a: VaultTreeNode, b: VaultTreeNode): number {
  const priority = ['daily', 'projects', 'archive']
  if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1
  if (
    a.kind === 'file' &&
    b.kind === 'file' &&
    DAILY_FILE_PATTERN.test(a.name) &&
    DAILY_FILE_PATTERN.test(b.name)
  ) {
    return b.name.localeCompare(a.name, undefined, { numeric: true })
  }
  const aRank = priority.indexOf(a.name.toLowerCase())
  const bRank = priority.indexOf(b.name.toLowerCase())
  if (aRank !== -1 || bRank !== -1) {
    if (aRank === -1) return 1
    if (bRank === -1) return -1
    return aRank - bRank
  }
  return a.name.localeCompare(b.name, undefined, {
    numeric: true,
    sensitivity: 'base',
  })
}

async function walkDirectory(
  directory: FileSystemDirectoryHandle,
  path: string,
  depth: number,
  notes: VaultTreeNode[],
): Promise<VaultTreeNode[]> {
  if (depth > MAX_DEPTH || notes.length >= MAX_NOTES) return []
  let entries: Map<string, FileSystemDirectoryHandle | FileSystemFileHandle>
  try {
    entries = await safeReadDirectory(directory)
  } catch {
    return []
  }

  const nodes: VaultTreeNode[] = []
  for (const [name, handle] of entries) {
    if (handle.kind === 'directory') {
      if (IGNORED_DIRECTORIES.has(name)) continue
      const childPath = joinPath(path, name)
      const children = await walkDirectory(
        handle as FileSystemDirectoryHandle,
        childPath,
        depth + 1,
        notes,
      )
      nodes.push({
        name,
        path: childPath,
        kind: 'folder',
        children,
      })
      continue
    }

    if (!/\.(md|markdown)$/i.test(name)) continue
    const note: VaultTreeNode = {
      name,
      path: joinPath(path, name),
      kind: 'file',
    }
    notes.push(note)
    nodes.push(note)
  }

  return nodes.sort(sortNodes)
}

export async function scanVault(
  root: FileSystemDirectoryHandle,
): Promise<VaultScan> {
  const notes: VaultTreeNode[] = []
  const tree = await walkDirectory(root, '', 0, notes)
  return { tree, notes }
}

export async function readNote(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<string> {
  const handle = await getFileHandleAtPath(root, path)
  const file = await handle.getFile()
  return file.text()
}

export async function writeNote(
  root: FileSystemDirectoryHandle,
  path: string,
  content: string,
): Promise<void> {
  const directory = await getDirectoryAtPath(root, parentPath(path), true)
  const filename = baseName(path)
  const handle = await directory.getFileHandle(filename, { create: true })
  const writable = await handle.createWritable()
  try {
    await writable.write(content)
  } finally {
    await writable.close()
  }
}

export async function fileExists(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<boolean> {
  try {
    await getFileHandleAtPath(root, path)
    return true
  } catch {
    return false
  }
}

export async function uniqueFileName(
  directory: FileSystemDirectoryHandle,
  desired: string,
): Promise<string> {
  const extensionMatch = desired.match(/(\.(md|markdown))$/i)
  const extension = extensionMatch?.[1]?.toLowerCase() ?? '.md'
  const stem = extensionMatch
    ? desired.slice(0, -extensionMatch[0].length)
    : desired

  let candidate = `${stem}${extension}`
  let counter = 2
  for (;;) {
    try {
      await directory.getFileHandle(candidate)
      candidate = `${stem}-${counter}${extension}`
      counter += 1
    } catch {
      return candidate
    }
  }
}

export function sanitizeNoteName(name: string): string {
  return name
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, 100)
}

export async function createNoteAt(
  root: FileSystemDirectoryHandle,
  folderPath: string,
  requestedName: string,
  content = '',
): Promise<string> {
  const directory = await getDirectoryAtPath(root, folderPath, true)
  let filename = sanitizeNoteName(requestedName) || 'untitled'
  if (!/\.(md|markdown)$/i.test(filename)) filename += '.md'
  filename = await uniqueFileName(directory, filename)
  const handle = await directory.getFileHandle(filename, { create: true })
  const writable = await handle.createWritable()
  await writable.write(content)
  await writable.close()
  return joinPath(folderPath, filename)
}

export async function createFolderAt(
  root: FileSystemDirectoryHandle,
  folderPath: string,
  requestedName: string,
): Promise<string> {
  const directory = await getDirectoryAtPath(root, folderPath, true)
  const cleanName = sanitizeNoteName(requestedName).replace(/\.md$/i, '')
  if (!cleanName) throw new Error('Folder name is required.')
  await directory.getDirectoryHandle(cleanName, { create: true })
  return joinPath(folderPath, cleanName)
}

export async function removeNoteAt(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<void> {
  const directory = await getDirectoryAtPath(root, parentPath(path))
  await directory.removeEntry(baseName(path))
}

export async function moveNote(
  root: FileSystemDirectoryHandle,
  path: string,
  targetFolder: string,
): Promise<string> {
  const content = await readNote(root, path)
  const targetDirectory = await getDirectoryAtPath(root, targetFolder, true)
  const filename = await uniqueFileName(targetDirectory, baseName(path))
  const targetPath = joinPath(targetFolder, filename)
  await writeNote(root, targetPath, content)
  await removeNoteAt(root, path)
  return targetPath
}

export async function ensureVaultStructure(
  root: FileSystemDirectoryHandle,
): Promise<void> {
  for (const folder of ['daily', 'projects', 'archive', '_journal']) {
    await root.getDirectoryHandle(folder, { create: true })
  }

  const configDirectory = await root.getDirectoryHandle('_journal', {
    create: true,
  })
  try {
    await configDirectory.getFileHandle('streaks.md')
  } catch {
    const handle = await configDirectory.getFileHandle('streaks.md', {
      create: true,
    })
    const writable = await handle.createWritable()
    await writable.write(DEFAULT_STREAK_CONFIG)
    await writable.close()
  }
}

export async function readStreakConfig(
  root: FileSystemDirectoryHandle,
): Promise<string> {
  try {
    return await readNote(root, '_journal/streaks.md')
  } catch {
    return DEFAULT_STREAK_CONFIG
  }
}

export async function writeStreakConfig(
  root: FileSystemDirectoryHandle,
  content: string,
): Promise<void> {
  await writeNote(root, '_journal/streaks.md', content)
}

export function noteDisplayName(path: string): string {
  return getNoteTitle(path)
}
