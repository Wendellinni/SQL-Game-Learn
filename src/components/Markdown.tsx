import { marked } from 'marked'
import { useMemo } from 'react'

// Content is our own repo's files, so rendering its Markdown as HTML is safe.
export function Markdown({ text, className }: { text: string; className?: string }) {
  const html = useMemo(() => marked.parse(text ?? '', { async: false }) as string, [text])
  return <div className={'md ' + (className ?? '')} dangerouslySetInnerHTML={{ __html: html }} />
}
