import type { z } from 'zod'

/**
 * AI results are stored as JSON now; older caches hold Markdown/plain text.
 * Returns the parsed structure when it validates, otherwise the raw text for a Markdown fallback.
 */
export function readStored<T>(raw: unknown, schema: z.ZodType<T>): { data: T | null; text: string | null } {
  if (raw === null || raw === undefined || raw === '') return { data: null, text: null }
  let value: unknown = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      return { data: null, text: raw }
    }
  }
  const r = schema.safeParse(value)
  return r.success ? { data: r.data, text: null } : { data: null, text: typeof raw === 'string' ? raw : null }
}
