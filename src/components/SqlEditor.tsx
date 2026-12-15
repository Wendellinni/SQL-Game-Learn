import { useEffect, useRef } from 'react'
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view'
import { EditorState, Prec } from '@codemirror/state'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { syntaxHighlighting, HighlightStyle, bracketMatching } from '@codemirror/language'
import { sql, PostgreSQL } from '@codemirror/lang-sql'
import { tags as t } from '@lezer/highlight'

const highlight = HighlightStyle.define([
  { tag: t.keyword, color: 'var(--syn-keyword)' },
  { tag: [t.string, t.special(t.string)], color: 'var(--syn-string)' },
  { tag: t.number, color: 'var(--syn-number)' },
  { tag: [t.lineComment, t.blockComment], color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: t.typeName, color: 'var(--arcane-soft)' },
])

const theme = EditorView.theme(
  {
    '&': { backgroundColor: 'var(--editor-bg)', color: 'var(--text)', height: '100%', fontSize: '15px' },
    '.cm-content': { fontFamily: 'var(--font-code)', lineHeight: '1.75', caretColor: 'var(--gold-bright)' },
    '.cm-gutters': { backgroundColor: 'var(--editor-bg)', color: 'var(--syn-gutter)', border: 'none' },
    '.cm-activeLine': { backgroundColor: '#ffffff08' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--text-muted)' },
    '&.cm-focused': { outline: 'none' },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { backgroundColor: '#6fa8dc33 !important' },
    '.cm-cursor': { borderLeftColor: 'var(--gold-bright)' },
  },
  { dark: true },
)

interface Props {
  value: string
  onChange: (v: string) => void
  /** Ctrl/Cmd + Enter. */
  onRun?: () => void
  /** Ctrl/Cmd + Shift + Enter. */
  onSubmit?: () => void
  tables?: Record<string, string[]>
}

export function SqlEditor({ value, onChange, onRun, onSubmit, tables }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const handlers = useRef({ onChange, onRun, onSubmit })
  handlers.current = { onChange, onRun, onSubmit }

  useEffect(() => {
    const keys = Prec.highest(
      keymap.of([
        { key: 'Mod-Shift-Enter', run: () => (handlers.current.onSubmit?.(), true) },
        { key: 'Mod-Enter', run: () => (handlers.current.onRun?.(), true) },
      ]),
    )
    view.current = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          keys,
          lineNumbers(),
          highlightActiveLine(),
          history(),
          bracketMatching(),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          sql({ dialect: PostgreSQL, schema: tables, upperCaseKeywords: true }),
          syntaxHighlighting(highlight),
          theme,
          EditorView.updateListener.of((u) => {
            if (u.docChanged) handlers.current.onChange(u.state.doc.toString())
          }),
        ],
      }),
    })
    return () => view.current?.destroy()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(tables)])

  // External value changes (new challenge, "Try it").
  useEffect(() => {
    const v = view.current
    if (v && v.state.doc.toString() !== value) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } })
    }
  }, [value])

  return <div className="editor-host" ref={host} />
}
