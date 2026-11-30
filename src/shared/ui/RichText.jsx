import { useMemo } from 'react'
import { cn } from '@/shared/lib/cn'
import { looksLikeHtml, sanitizeRichText } from '@/shared/lib/richText'

// Shows a description that may be plain text or (sanitized) HTML.
export function RichText({ value, className }) {
  const html = useMemo(() => (looksLikeHtml(value) ? sanitizeRichText(value) : null), [value])
  if (!value) return null
  if (html === null) return <p className={cn('rich-text whitespace-pre-line', className)}>{value}</p>
  if (!html) return null
  return <div className={cn('rich-text', className)} dangerouslySetInnerHTML={{ __html: html }} />
}
