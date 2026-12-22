import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  LayoutTemplate,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Pane, VaultTreeNode } from '@/types'
import { cn } from '@/lib/utils'
import { dailyDateFromPath } from '@/lib/markdown/daily'
import { todayKey } from '@/lib/date'
import { parentPath } from '@/lib/vault/filesystem'
import { useGlobalKeymap } from '@/hooks/useGlobalKeymap'
import { IconButton } from '@/components/ui/IconButton'
import { Keycap } from '@/components/ui/Keycap'

interface SidebarProps {
  tree: VaultTreeNode[]
  vaultName: string
  activePath: string | null
  activePane: Pane
  keyboardEnabled: boolean
  vimEnabled: boolean
  noteCount: number
  dailyCount: number
  mobileOpen: boolean
  onClose: () => void
  onOpenNote: (path: string) => void
  onNewNote: (folderPath: string) => void
  onNewFolder: (parentPath: string) => void
  onRenameEntry: (node: VaultTreeNode) => void
  onMoveEntry: (node: VaultTreeNode) => void
  onDeleteEntry: (node: VaultTreeNode) => void
  onEditTemplate: () => void
  onRefresh: () => void
  onActivate: () => void
  focusRequest?: { path: string; token: number } | null
}

interface FlatRow {
  node: VaultTreeNode
  depth: number
}

function flattenTree(
  nodes: VaultTreeNode[],
  expanded: Set<string>,
  depth = 0,
): FlatRow[] {
  const rows: FlatRow[] = []
  for (const node of nodes) {
    rows.push({ node, depth })
    if (node.kind === 'folder' && expanded.has(node.path) && node.children) {
      rows.push(...flattenTree(node.children, expanded, depth + 1))
    }
  }
  return rows
}

function findNode(nodes: VaultTreeNode[], path: string): VaultTreeNode | null {
  for (const node of nodes) {
    if (node.path === path) return node
    if (node.children) {
      const found = findNode(node.children, path)
      if (found) return found
    }
  }
  return null
}

function collectFolderPaths(nodes: VaultTreeNode[]): string[] {
  const paths: string[] = []
  for (const node of nodes) {
    if (node.kind !== 'folder') continue
    paths.push(node.path)
    if (node.children) paths.push(...collectFolderPaths(node.children))
  }
  return paths
}

export function VaultSidebar({
  tree,
  vaultName,
  activePath,
  activePane,
  keyboardEnabled,
  vimEnabled,
  noteCount,
  dailyCount,
  mobileOpen,
  onClose,
  onOpenNote,
  onNewNote,
  onNewFolder,
  onRenameEntry,
  onMoveEntry,
  onDeleteEntry,
  onEditTemplate,
  onRefresh,
  onActivate,
  focusRequest,
}: SidebarProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [selectedPath, setSelectedPath] = useState<string | null>(activePath)
  const [menuPath, setMenuPath] = useState<string | null>(null)
  const initializedFor = useRef('')
  const containerRef = useRef<HTMLElement>(null)
  const rowRefs = useRef(new Map<string, HTMLElement>())
  const rows = useMemo(
    () => flattenTree(tree, expanded),
    [expanded, tree],
  )
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const selectedPathRef = useRef(selectedPath)
  selectedPathRef.current = selectedPath

  useEffect(() => {
    if (initializedFor.current === vaultName) return
    initializedFor.current = vaultName
    const defaults = new Set<string>()
    const folderPaths = new Set(collectFolderPaths(tree))
    for (const candidate of ['daily', 'projects', 'archive']) {
      if (folderPaths.has(candidate)) defaults.add(candidate)
    }
    if (activePath) {
      const parts = activePath.split('/').slice(0, -1)
      for (let index = 1; index <= parts.length; index += 1) {
        defaults.add(parts.slice(0, index).join('/'))
      }
    }
    setExpanded(defaults)
  }, [activePath, tree, vaultName])

  useEffect(() => {
    if (activePath) {
      setSelectedPath(activePath)
      const parts = activePath.split('/').slice(0, -1)
      if (parts.length > 0) {
        setExpanded((current) => {
          let changed = false
          const next = new Set(current)
          for (let index = 1; index <= parts.length; index += 1) {
            const folder = parts.slice(0, index).join('/')
            if (!next.has(folder)) {
              next.add(folder)
              changed = true
            }
          }
          return changed ? next : current
        })
      }
    }
  }, [activePath])

  useEffect(() => {
    if (!selectedPath) return
    const row = rowRefs.current.get(selectedPath)
    row?.scrollIntoView({ block: 'nearest' })
  }, [selectedPath, rows])

  useEffect(() => {
    if (!focusRequest) return
    const target = focusRequest.path
    if (!findNode(tree, target)) return
    setSelectedPath(target)
    const parts = target.split('/').slice(0, -1)
    if (parts.length > 0) {
      setExpanded((current) => {
        const next = new Set(current)
        for (let index = 1; index <= parts.length; index += 1) {
          next.add(parts.slice(0, index).join('/'))
        }
        return next
      })
    }
    rowRefs.current.get(target)?.scrollIntoView({ block: 'nearest' })
    // focusRequest carries a token so the same path can be re-selected.
  }, [focusRequest, tree])

  useEffect(() => {
    if (!selectedPath) return
    if (findNode(tree, selectedPath)) return
    const fallback =
      activePath && findNode(tree, activePath)
        ? activePath
        : (rowsRef.current[0]?.node.path ?? null)
    setSelectedPath(fallback)
    setMenuPath(null)
  }, [activePath, selectedPath, tree])

  useEffect(() => {
    if (!menuPath) return
    const handlePointer = (event: PointerEvent) => {
      const target = event.target
      if (
        target instanceof Element &&
        target.closest('[data-explorer-menu-root]')
      ) {
        return
      }
      setMenuPath(null)
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuPath(null)
    }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [menuPath])

  const moveSelection = (delta: number) => {
    const currentRows = rowsRef.current
    if (currentRows.length === 0) return
    const currentIndex = Math.max(
      0,
      currentRows.findIndex((row) => row.node.path === selectedPathRef.current),
    )
    const nextIndex = Math.min(
      currentRows.length - 1,
      Math.max(0, currentIndex + delta),
    )
    const next = currentRows[nextIndex]
    if (next) {
      setSelectedPath(next.node.path)
      rowRefs.current.get(next.node.path)?.scrollIntoView({
        block: 'nearest',
      })
    }
  }

  const toggleFolder = (path: string) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const openSelected = () => {
    const path = selectedPathRef.current
    if (!path) return
    const node = findNode(tree, path)
    if (!node) return
    if (node.kind === 'folder') {
      toggleFolder(node.path)
    } else {
      onOpenNote(node.path)
    }
  }

  const collapseOrParent = () => {
    const path = selectedPathRef.current
    if (!path) return
    const node = findNode(tree, path)
    if (node?.kind === 'folder' && expanded.has(path)) {
      toggleFolder(path)
      return
    }
    const parent = parentPath(path)
    if (!parent) return
    setSelectedPath(parent)
    rowRefs.current.get(parent)?.scrollIntoView({ block: 'nearest' })
  }

  const expandOrOpen = () => {
    const path = selectedPathRef.current
    if (!path) return
    const node = findNode(tree, path)
    if (!node) return
    if (node.kind === 'folder') {
      if (!expanded.has(path)) toggleFolder(path)
      else {
        const firstChild = rowsRef.current.find(
          (row) => row.node.path.startsWith(`${path}/`),
        )
        if (firstChild) setSelectedPath(firstChild.node.path)
      }
    } else {
      onOpenNote(path)
    }
  }

  const selectionFolder = () => {
    const path = selectedPathRef.current
    if (!path) return ''
    const node = findNode(tree, path)
    if (node?.kind === 'folder') return node.path
    return parentPath(path)
  }

  const selectedNode = () => {
    const path = selectedPathRef.current
    if (!path) return null
    return findNode(tree, path)
  }

  useGlobalKeymap({
    enabled:
      keyboardEnabled && vimEnabled && activePane === 'sidebar',
    bindings: [
      { keys: ['j'], run: () => moveSelection(1) },
      { keys: ['down'], run: () => moveSelection(1) },
      { keys: ['k'], run: () => moveSelection(-1) },
      { keys: ['up'], run: () => moveSelection(-1) },
      { keys: ['enter'], run: openSelected },
      { keys: ['l'], run: expandOrOpen },
      { keys: ['h'], run: collapseOrParent },
      {
        keys: ['g', 'g'],
        run: () => {
          const first = rowsRef.current[0]
          if (first) setSelectedPath(first.node.path)
        },
      },
      {
        keys: ['G'],
        run: () => {
          const last = rowsRef.current[rowsRef.current.length - 1]
          if (last) setSelectedPath(last.node.path)
        },
      },
      { keys: ['n'], run: () => onNewNote(selectionFolder()) },
      { keys: ['N'], run: () => onNewFolder(selectionFolder()) },
      {
        keys: ['R'],
        run: () => {
          const node = selectedNode()
          if (node) onRenameEntry(node)
        },
      },
      {
        keys: ['m'],
        run: () => {
          const node = selectedNode()
          if (node) onMoveEntry(node)
        },
      },
      {
        keys: ['d', 'd'],
        run: () => {
          const node = selectedNode()
          if (node) onDeleteEntry(node)
        },
      },
      { keys: ['r'], run: onRefresh },
    ],
  })

  const handleRowClick = (node: VaultTreeNode) => {
    onActivate()
    setSelectedPath(node.path)
    setMenuPath(null)
    containerRef.current?.focus({ preventScroll: true })
    if (node.kind === 'folder') toggleFolder(node.path)
    else onOpenNote(node.path)
  }

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-30 bg-black/65 backdrop-blur-[1px] transition-opacity lg:hidden',
          mobileOpen
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0',
        )}
        aria-hidden="true"
        onClick={onClose}
      />
      <aside
        ref={containerRef}
        data-pane-root="sidebar"
        tabIndex={-1}
        onFocus={() => onActivate()}
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[82vw] max-w-[292px] flex-col border-r border-line bg-panel outline-none transition-transform duration-200 lg:static lg:z-auto lg:w-[236px] lg:max-w-none lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          activePane === 'sidebar' && 'lg:border-r-line-strong',
        )}
        aria-label="Vault files"
      >
        <div className="flex h-9 shrink-0 items-center justify-between border-b border-line bg-raised pl-3 pr-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-[10px] uppercase tracking-[0.14em] text-muted">
              explorer
            </span>
            <span className="text-[9px] text-dim">[{noteCount}]</span>
          </div>
          <div className="flex items-center gap-0.5">
            <IconButton
              label="New note"
              onClick={() => onNewNote(selectionFolder())}
              className="h-6 w-6"
            >
              <FilePlus2 size={13} />
            </IconButton>
            <IconButton
              label="New folder"
              onClick={() => onNewFolder(selectionFolder())}
              className="h-6 w-6"
            >
              <FolderPlus size={13} />
            </IconButton>
            <IconButton
              label="Edit daily note template"
              onClick={onEditTemplate}
              className="h-6 w-6"
            >
              <LayoutTemplate size={13} />
            </IconButton>
            <IconButton
              label="Refresh vault"
              onClick={onRefresh}
              className="h-6 w-6"
            >
              <RefreshCw size={12} />
            </IconButton>
            <IconButton
              label="Close sidebar"
              onClick={onClose}
              className="h-6 w-6 lg:hidden"
            >
              <X size={13} />
            </IconButton>
          </div>
        </div>

        <div className="flex h-7 shrink-0 items-center gap-1.5 border-b border-line bg-canvas px-3 text-[9px] text-dim">
          <span className="text-blue">~/</span>
          <span className="marquee-label text-muted">{vaultName}</span>
          <span className="ml-auto">{dailyCount} daily</span>
        </div>

        <div
          className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-1.5"
          role="tree"
          aria-label="Vault tree"
        >
          {rows.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-[10px] text-dim">empty vault</p>
              <button
                type="button"
                onClick={() => onNewNote(selectionFolder())}
                className="mt-3 text-[10px] text-blue underline underline-offset-2 hover:text-blue-bright"
              >
                create the first note
              </button>
            </div>
          ) : (
            rows.map(({ node, depth }) => {
              const isFolder = node.kind === 'folder'
              const isExpanded = expanded.has(node.path)
              const isSelected = selectedPath === node.path
              const isActive = activePath === node.path
              const date = dailyDateFromPath(node.path)
              const isToday = date === todayKey()
              const menuOpen = menuPath === node.path
              return (
                <div key={node.path} className="relative">
                  <div
                    ref={(element) => {
                      if (element) rowRefs.current.set(node.path, element)
                      else rowRefs.current.delete(node.path)
                    }}
                    role="treeitem"
                    tabIndex={-1}
                    aria-expanded={isFolder ? isExpanded : undefined}
                    aria-selected={isActive}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => handleRowClick(node)}
                    onContextMenu={(event) => {
                      event.preventDefault()
                      onActivate()
                      setSelectedPath(node.path)
                      setMenuPath(node.path)
                    }}
                    className={cn(
                      'group relative flex h-[25px] w-full cursor-pointer items-center gap-1.5 pr-1.5 text-left text-[11px] transition-colors',
                      isSelected
                        ? 'bg-blue/10 text-fg'
                        : 'text-muted hover:bg-raised/70 hover:text-fg',
                      isActive && 'text-fg',
                    )}
                    style={{ paddingLeft: 10 + depth * 13 }}
                  >
                    {isSelected ? (
                      <span className="absolute inset-y-0 left-0 w-px bg-blue" />
                    ) : null}
                    {isFolder ? (
                      <>
                        <span className="flex w-3 shrink-0 items-center justify-center text-dim">
                          {isExpanded ? (
                            <ChevronDown size={11} />
                          ) : (
                            <ChevronRight size={11} />
                          )}
                        </span>
                        {isExpanded ? (
                          <FolderOpen
                            size={12}
                            className={isActive ? 'text-blue' : 'text-muted'}
                          />
                        ) : (
                          <Folder
                            size={12}
                            className={isActive ? 'text-blue' : 'text-muted'}
                          />
                        )}
                      </>
                    ) : (
                      <>
                        <span className="w-3 shrink-0" />
                        <FileText
                          size={11}
                          className={cn(
                            'shrink-0',
                            isActive ? 'text-blue' : 'text-dim',
                          )}
                        />
                      </>
                    )}
                    <span className="marquee-label flex-1">{node.name}</span>
                    {isToday ? (
                      <span className="shrink-0 border border-blue/30 bg-blue/10 px-1 text-[8px] uppercase tracking-[0.08em] text-blue">
                        today
                      </span>
                    ) : null}
                    <button
                      type="button"
                      data-explorer-menu-root
                      aria-label={`Actions for ${node.path}`}
                      aria-haspopup="menu"
                      aria-expanded={menuOpen}
                      onMouseDown={(event) => event.stopPropagation()}
                      onClick={(event) => {
                        event.stopPropagation()
                        onActivate()
                        setSelectedPath(node.path)
                        setMenuPath((current) =>
                          current === node.path ? null : node.path,
                        )
                      }}
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center border border-transparent text-dim hover:border-line-strong hover:bg-raised hover:text-fg focus-visible:opacity-100',
                        menuOpen
                          ? 'opacity-100'
                          : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100',
                      )}
                    >
                      <MoreHorizontal size={12} />
                    </button>
                  </div>
                  {menuOpen ? (
                    <div
                      data-explorer-menu-root
                      role="menu"
                      aria-label={`Actions for ${node.name}`}
                      className="absolute right-1 top-[23px] z-30 w-36 border border-line-strong bg-panel py-0.5 shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuPath(null)
                          onRenameEntry(node)
                        }}
                        className="flex h-7 w-full items-center gap-2 px-2 text-left text-[10px] text-muted hover:bg-raised hover:text-fg"
                      >
                        <Pencil size={11} />
                        rename
                        <span className="ml-auto text-[8px] text-dim">R</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuPath(null)
                          onMoveEntry(node)
                        }}
                        className="flex h-7 w-full items-center gap-2 px-2 text-left text-[10px] text-muted hover:bg-raised hover:text-fg"
                      >
                        <FolderInput size={11} />
                        move…
                        <span className="ml-auto text-[8px] text-dim">m</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuPath(null)
                          onDeleteEntry(node)
                        }}
                        className="flex h-7 w-full items-center gap-2 px-2 text-left text-[10px] text-red hover:bg-red/10"
                      >
                        <Trash2 size={11} />
                        delete…
                        <span className="ml-auto text-[8px] text-dim">dd</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              )
            })
          )}
        </div>

        <div className="shrink-0 border-t border-line bg-canvas px-3 py-2 text-[9px] text-dim">
          {vimEnabled ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="flex items-center gap-1">
                <Keycap>j</Keycap>
                <Keycap>k</Keycap> move
              </span>
              <span className="flex items-center gap-1">
                <Keycap>enter</Keycap> open
              </span>
              <span className="flex items-center gap-1">
                <Keycap>n</Keycap> new
              </span>
              <span className="flex items-center gap-1">
                <Keycap>R</Keycap> rename
              </span>
              <span className="flex items-center gap-1">
                <Keycap>m</Keycap> move
              </span>
              <span className="flex items-center gap-1">
                <Keycap>d</Keycap>
                <Keycap>d</Keycap> delete
              </span>
            </div>
          ) : (
            <span>touch mode · tap to open</span>
          )}
        </div>
      </aside>
    </>
  )
}
