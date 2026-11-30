import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { useMemo, type ReactNode } from 'react'
import { cx } from './ui'

marked.setOptions({ gfm: true, breaks: false })

const URI = /^(?:(?:https?|sb-asset|data|mailto):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i

export function renderMarkdown(md: string): string {
  return DOMPurify.sanitize(marked.parse(md, { async: false }) as string, { ALLOWED_URI_REGEXP: URI })
}

/** Renders AI-produced Markdown (sanitized). */
export function Markdown({ text, className }: { text: string; className?: string }): ReactNode {
  const html = useMemo(() => renderMarkdown(text), [text])
  return <div className={cx('prose-sb', className)} dangerouslySetInnerHTML={{ __html: html }} />
}
