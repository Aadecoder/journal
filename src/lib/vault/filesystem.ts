import type { VaultTreeNode } from '@/types'
import {
  DAILY_TEMPLATE_PATH,
  DEFAULT_DAILY_TEMPLATE,
} from '@/lib/markdown/daily'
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

async function entryKindInDirectory(
  directory: FileSystemDirectoryHandle,
  name: string,
): Promise<'file' | 'folder' | null> {
  try {
    await directory.getFileHandle(name)
    return 'file'
  } catch {
    // Not a file; check whether it is a directory instead.
  }
  try {
    await directory.getDirectoryHandle(name)
    return 'folder'
  } catch {
    return null
  }
}

async function uniqueEntryName(
  directory: FileSystemDirectoryHandle,
  desired: string,
  kind: 'file' | 'folder',
): Promise<string> {
  const extensionMatch =
    kind === 'file' ? desired.match(/(\.(md|markdown))$/i) : null
  const extension =
    kind === 'file' ? (extensionMatch?.[1]?.toLowerCase() ?? '.md') : ''
  const stem = extensionMatch
    ? desired.slice(0, -extensionMatch[0].length)
    : desired

  let candidate = `${stem}${extension}`
  let counter = 2
  for (;;) {
    if (!(await entryKindInDirectory(directory, candidate))) return candidate
    candidate = `${stem}-${counter}${extension}`
    counter += 1
  }
}

export async function uniqueFileName(
  directory: FileSystemDirectoryHandle,
  desired: string,
): Promise<string> {
  return uniqueEntryName(directory, desired, 'file')
}

export function sanitizeNoteName(name: string): string {
  return name
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, 100)
}

export function normalizeEntryName(
  name: string,
  kind: 'file' | 'folder',
): string {
  const base = sanitizeNoteName(name)
  if (kind === 'folder') {
    const clean = base.replace(/\.md$/i, '').trim()
    if (!clean || clean === '.' || clean === '..') {
      throw new Error('Folder name is required.')
    }
    return clean
  }
  const stem = base.replace(/\.(md|markdown)$/i, '').trim()
  if (!stem || stem === '.' || stem === '..') {
    throw new Error('File name is required.')
  }
  return /\.(md|markdown)$/i.test(base) ? base : `${base}.md`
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

interface EntryAtPath {
  parent: FileSystemDirectoryHandle
  name: string
  kind: 'file' | 'folder'
  file?: FileSystemFileHandle
  directory?: FileSystemDirectoryHandle
}

async function resolveEntryAtPath(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<EntryAtPath> {
  const segments = splitPath(path)
  if (segments.length === 0) {
    throw new Error('The vault root cannot be changed.')
  }
  const name = segments[segments.length - 1]
  const parent = await getDirectoryAtPath(root, segments.slice(0, -1).join('/'))
  const kind = await entryKindInDirectory(parent, name)
  if (!kind) throw new Error(`"${path}" does not exist.`)
  if (kind === 'file') {
    return {
      parent,
      name,
      kind,
      file: await parent.getFileHandle(name),
    }
  }
  return {
    parent,
    name,
    kind,
    directory: await parent.getDirectoryHandle(name),
  }
}

async function copyFileHandle(
  source: FileSystemFileHandle,
  targetDirectory: FileSystemDirectoryHandle,
  targetName: string,
): Promise<void> {
  const sourceFile = await source.getFile()
  const target = await targetDirectory.getFileHandle(targetName, {
    create: true,
  })
  const writable = await target.createWritable()
  try {
    await writable.write(sourceFile)
  } finally {
    await writable.close()
  }
}

async function copyDirectoryContents(
  source: FileSystemDirectoryHandle,
  target: FileSystemDirectoryHandle,
  depth = 0,
): Promise<void> {
  if (depth > 32) {
    throw new Error('Folder is nested too deeply to move safely.')
  }
  for await (const [name, handle] of source.entries()) {
    if (handle.kind === 'directory') {
      const child = await target.getDirectoryHandle(name, { create: true })
      await copyDirectoryContents(
        handle as FileSystemDirectoryHandle,
        child,
        depth + 1,
      )
    } else {
      await copyFileHandle(handle as FileSystemFileHandle, target, name)
    }
  }
}

export async function renameEntry(
  root: FileSystemDirectoryHandle,
  path: string,
  requestedName: string,
): Promise<string> {
  const entry = await resolveEntryAtPath(root, path)
  const targetName = normalizeEntryName(requestedName, entry.kind)
  if (targetName === entry.name) return path
  if (await entryKindInDirectory(entry.parent, targetName)) {
    throw new Error(
      `"${targetName}" already exists in ${parentPath(path) || 'the vault root'}.`,
    )
  }

  let createdTarget = false
  try {
    if (entry.kind === 'file') {
      createdTarget = true
      await copyFileHandle(entry.file!, entry.parent, targetName)
    } else {
      const target = await entry.parent.getDirectoryHandle(targetName, {
        create: true,
      })
      createdTarget = true
      await copyDirectoryContents(entry.directory!, target)
    }
    await entry.parent.removeEntry(entry.name, {
      recursive: entry.kind === 'folder',
    })
    return joinPath(parentPath(path), targetName)
  } catch (cause) {
    if (createdTarget) {
      try {
        await entry.parent.removeEntry(targetName, {
          recursive: entry.kind === 'folder',
        })
      } catch {
        // Best-effort cleanup of an incomplete copy.
      }
    }
    throw cause
  }
}

export async function deleteEntry(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<void> {
  const entry = await resolveEntryAtPath(root, path)
  await entry.parent.removeEntry(entry.name, {
    recursive: entry.kind === 'folder',
  })
}

export async function moveEntry(
  root: FileSystemDirectoryHandle,
  path: string,
  targetFolder: string,
  options: { autoUnique?: boolean } = {},
): Promise<string> {
  const entry = await resolveEntryAtPath(root, path)
  const cleanPath = splitPath(path).join('/')
  const cleanTarget = splitPath(targetFolder).join('/')
  const currentParent = parentPath(cleanPath)

  if (cleanTarget === currentParent && !options.autoUnique) {
    throw new Error(
      `"${entry.name}" is already in ${cleanTarget || 'the vault root'}.`,
    )
  }
  if (
    entry.kind === 'folder' &&
    (cleanTarget === cleanPath || cleanTarget.startsWith(`${cleanPath}/`))
  ) {
    throw new Error('A folder cannot be moved inside itself.')
  }

  const targetDirectory = await getDirectoryAtPath(root, cleanTarget, true)
  let targetName = entry.name
  if (await entryKindInDirectory(targetDirectory, targetName)) {
    if (!options.autoUnique) {
      throw new Error(
        `"${entry.name}" already exists in ${cleanTarget || 'the vault root'}.`,
      )
    }
    targetName = await uniqueEntryName(
      targetDirectory,
      entry.name,
      entry.kind,
    )
  }

  let createdTarget = false
  try {
    if (entry.kind === 'file') {
      createdTarget = true
      await copyFileHandle(entry.file!, targetDirectory, targetName)
    } else {
      const target = await targetDirectory.getDirectoryHandle(targetName, {
        create: true,
      })
      createdTarget = true
      await copyDirectoryContents(entry.directory!, target)
    }
    await entry.parent.removeEntry(entry.name, {
      recursive: entry.kind === 'folder',
    })
    return joinPath(cleanTarget, targetName)
  } catch (cause) {
    if (createdTarget) {
      try {
        await targetDirectory.removeEntry(targetName, {
          recursive: entry.kind === 'folder',
        })
      } catch {
        // Best-effort cleanup of an incomplete copy.
      }
    }
    throw cause
  }
}

export async function removeNoteAt(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<void> {
  await deleteEntry(root, path)
}

export async function moveNote(
  root: FileSystemDirectoryHandle,
  path: string,
  targetFolder: string,
): Promise<string> {
  return moveEntry(root, path, targetFolder, { autoUnique: true })
}

async function ensureFileWithContent(
  directory: FileSystemDirectoryHandle,
  filename: string,
  content: string,
): Promise<void> {
  try {
    await directory.getFileHandle(filename)
  } catch {
    const handle = await directory.getFileHandle(filename, { create: true })
    const writable = await handle.createWritable()
    try {
      await writable.write(content)
    } finally {
      await writable.close()
    }
  }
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
  await ensureFileWithContent(
    configDirectory,
    'streaks.md',
    DEFAULT_STREAK_CONFIG,
  )
  await ensureFileWithContent(
    configDirectory,
    'daily-template.md',
    DEFAULT_DAILY_TEMPLATE,
  )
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

export async function readDailyTemplate(
  root: FileSystemDirectoryHandle,
): Promise<string> {
  try {
    return await readNote(root, DAILY_TEMPLATE_PATH)
  } catch {
    return DEFAULT_DAILY_TEMPLATE
  }
}

export async function writeDailyTemplate(
  root: FileSystemDirectoryHandle,
  content: string,
): Promise<void> {
  await writeNote(root, DAILY_TEMPLATE_PATH, content)
}

export function noteDisplayName(path: string): string {
  return getNoteTitle(path)
}
