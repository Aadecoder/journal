export type VaultStatus =
  | 'checking'
  | 'unsupported'
  | 'needs-vault'
  | 'needs-permission'
  | 'needs-init'
  | 'loading'
  | 'ready'
  | 'error'

export type SaveState = 'saved' | 'dirty' | 'saving' | 'error'

export type VimMode = 'normal' | 'insert' | 'visual' | 'command' | 'search'

export type Pane = 'sidebar' | 'editor' | 'tasks' | 'calendar' | 'streaks'

export type View = 'journal' | 'calendar' | 'streaks'

export type PreviewMode = 'source' | 'split' | 'preview'

export type StreakColor = 'blue' | 'red'

export interface StreakDefinition {
  id: string
  name: string
  color: StreakColor
}

export interface VaultTreeNode {
  name: string
  path: string
  kind: 'file' | 'folder'
  children?: VaultTreeNode[]
}

export interface DailyMeta {
  date: string
  path: string
  words: number
  tasksDone: number
  tasksTotal: number
  completedStreaks: string[]
}

export interface DailyTask {
  line: number
  text: string
  checked: boolean
}

export interface ActiveNote {
  path: string
  name: string
  content: string
  savedContent: string
  date: string | null
}

export interface VaultSnapshot {
  tree: VaultTreeNode[]
  notes: VaultTreeNode[]
  dailyIndex: Record<string, DailyMeta>
  streaks: StreakDefinition[]
}

export interface HeatmapValue {
  date: string
  value: number
}

export interface StreakStats {
  current: number
  longest: number
  total: number
}

export interface AiSettings {
  model: string
  includePreviousDays: boolean
  historyDays: number
}

export interface AiChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
}

export type AiReflectionPhase =
  | 'loading'
  | 'streaming'
  | 'saving'
  | 'done'
  | 'error'

export interface AiReflectionSession {
  phase: AiReflectionPhase
  text: string
  error: string | null
  model: string
  notePath: string
  noteDate: string | null
  written: boolean
  messages: AiChatMessage[]
  chatStreaming: boolean
  chatError: string | null
  revising: boolean
}
