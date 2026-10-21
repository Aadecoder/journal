import {
  EditorState,
  Compartment,
  type Extension,
} from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import {
  HighlightStyle,
  bracketMatching,
  syntaxHighlighting,
} from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { Vim, getCM, vim } from '@replit/codemirror-vim'
import { Prec } from '@codemirror/state'
import { basicSetup } from 'codemirror'
import { useEffect, useRef } from 'react'
import type { VimMode } from '@/types'
import { cn } from '@/lib/utils'

const markdownHighlight = HighlightStyle.define([
  { tag: tags.heading1, color: '#79c0ff', fontWeight: '600' },
  { tag: tags.heading2, color: '#58a6ff', fontWeight: '600' },
  { tag: [tags.heading3, tags.heading4], color: '#a5d6ff', fontWeight: '600' },
  { tag: [tags.heading5, tags.heading6], color: '#8b949e', fontWeight: '500' },
  { tag: tags.emphasis, color: '#f85149', fontStyle: 'italic' },
  { tag: tags.strong, color: '#f0f6fc', fontWeight: '600' },
  { tag: [tags.link, tags.url], color: '#58a6ff' },
  { tag: [tags.monospace, tags.string], color: '#79c0ff' },
  { tag: tags.quote, color: '#8b949e', fontStyle: 'italic' },
  { tag: [tags.list], color: '#58a6ff' },
  { tag: [tags.meta, tags.comment], color: '#6e7681' },
  { tag: tags.processingInstruction, color: '#8b949e' },
  { tag: tags.contentSeparator, color: '#30363d' },
])

const editorTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      backgroundColor: 'transparent',
      color: '#e6edf3',
    },
    '.cm-scroller': {
      overflow: 'auto',
      fontFamily: "'JetBrains Mono', ui-monospace, monospace",
    },
    '.cm-content': {
      caretShape: 'block',
    },
    '.cm-gutters': {
      backgroundColor: '#0a0c10',
      borderRight: '1px solid #21262d',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(88, 166, 255, 0.035)',
    },
    '&.cm-focused': {
      outline: 'none',
    },
  },
  { dark: true },
)

interface NoteEditorProps {
  path: string
  content: string
  previewMode: 'source' | 'split' | 'preview'
  vimEnabled: boolean
  focusSignal: number
  onContentChange: (content: string) => void
  onModeChange: (mode: VimMode) => void
  onCursorChange: (line: number, column: number) => void
  onActivate: () => void
  onCyclePane: (direction: 1 | -1) => void
  onSave: () => void
}

function mapVimMode(mode: string): VimMode {
  if (mode === 'insert' || mode === 'replace') return 'insert'
  if (mode.startsWith('visual')) return 'visual'
  return 'normal'
}

export function NoteCodeMirror({
  path,
  content,
  vimEnabled,
  focusSignal,
  onContentChange,
  onModeChange,
  onCursorChange,
  onActivate,
  onCyclePane,
  onSave,
}: Omit<NoteEditorProps, 'previewMode'>) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const vimCompartment = useRef(new Compartment())
  const callbacksRef = useRef({
    onContentChange,
    onModeChange,
    onCursorChange,
    onActivate,
    onCyclePane,
    onSave,
  })
  callbacksRef.current = {
    onContentChange,
    onModeChange,
    onCursorChange,
    onActivate,
    onCyclePane,
    onSave,
  }

  useEffect(() => {
    if (!hostRef.current) return

    const extensions: Extension[] = [
      vimCompartment.current.of(vimEnabled ? vim({ status: false }) : []),
      basicSetup,
      markdown({ base: markdownLanguage }),
      syntaxHighlighting(markdownHighlight),
      bracketMatching(),
      EditorView.lineWrapping,
      editorTheme,
      EditorView.contentAttributes.of({
        spellcheck: 'false',
        autocorrect: 'off',
        autocapitalize: 'off',
      }),
      Prec.highest(
        keymap.of([
          {
            key: 'Tab',
            run: (view) => {
              const cm = getCM(view)
              if (!cm?.state.vim) return false
              if (
                cm.state.vim.insertMode ||
                cm.state.vim.visualMode ||
                cm.state.vim.visualLine
              ) {
                return false
              }
              callbacksRef.current.onCyclePane(1)
              return true
            },
          },
          {
            key: 'Shift-Tab',
            run: (view) => {
              const cm = getCM(view)
              if (!cm?.state.vim) return false
              if (cm.state.vim.insertMode || cm.state.vim.visualMode) {
                return false
              }
              callbacksRef.current.onCyclePane(-1)
              return true
            },
          },
        ]),
      ),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          callbacksRef.current.onContentChange(update.state.doc.toString())
        }
        if (update.selectionSet || update.docChanged) {
          const head = update.state.selection.main.head
          const line = update.state.doc.lineAt(head)
          callbacksRef.current.onCursorChange(
            line.number,
            head - line.from + 1,
          )
        }
      }),
      EditorView.domEventHandlers({
        focus: () => {
          callbacksRef.current.onActivate()
          return false
        },
      }),
    ]

    const state = EditorState.create({
      doc: content,
      extensions,
    })
    const view = new EditorView({
      state,
      parent: hostRef.current,
    })
    viewRef.current = view

    const initialHead = state.selection.main.head
    const initialLine = state.doc.lineAt(initialHead)
    onCursorChange(initialLine.number, initialHead - initialLine.from + 1)
    onModeChange('normal')

    const cm = getCM(view)
    const onlyVim = cm?.state.vim
    const handleMode = (event: { mode?: string } | string) => {
      const mode =
        typeof event === 'string' ? event : event.mode ?? 'normal'
      callbacksRef.current.onModeChange(mapVimMode(mode))
    }
    if (cm && onlyVim) {
      cm.on('vim-mode-change', handleMode)
    }
    Vim.defineEx('write', 'w', () => {
      callbacksRef.current.onSave()
    })
    Vim.defineEx('wq', 'wq', () => {
      callbacksRef.current.onSave()
    })

    const handleBlur = () => {
      callbacksRef.current.onModeChange('normal')
    }
    view.contentDOM.addEventListener('blur', handleBlur)

    return () => {
      if (cm && onlyVim) cm.off('vim-mode-change', handleMode)
      view.contentDOM.removeEventListener('blur', handleBlur)
      view.destroy()
      viewRef.current = null
    }
    // The editor is intentionally created once per note. Content is synced below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = vimEnabled ? vim({ status: false }) : []
    view.dispatch({
      effects: vimCompartment.current.reconfigure(current),
    })
    callbacksRef.current.onModeChange('normal')
  }, [vimEnabled])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    if (view.state.doc.toString() === content) return
    const head = view.state.selection.main.head
    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: content,
      },
      selection: { anchor: Math.min(head, content.length) },
      scrollIntoView: true,
    })
  }, [content])

  useEffect(() => {
    if (focusSignal <= 0) return
    const view = viewRef.current
    if (!view) return
    view.focus()
  }, [focusSignal])

  return (
    <div
      ref={hostRef}
      className={cn(
        'h-full w-full overflow-hidden bg-canvas',
        '[&_.cm-editor]:h-full',
      )}
      aria-label={`Editing ${path}`}
    />
  )
}
