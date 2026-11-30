import type { ChatMessage, ChatReply, ChatRequest, ErrorCode, Result } from '@shared/types'
import type { z } from 'zod'
import i18n from '../i18n'

export class AiError extends Error {
  constructor(
    public code: ErrorCode,
    message: string
  ) {
    super(message)
  }
}

function unwrap<T>(r: Result<T>): T {
  if (r.ok) return r.data
  throw new AiError(r.error, r.message)
}

/** Human-readable message for any AI/Canvas error. */
export function errorText(e: unknown): string {
  if (e instanceof AiError) {
    const key = `errors.${e.code}`
    return i18n.exists(key) ? i18n.t(key) : e.message
  }
  return e instanceof Error ? e.message : String(e)
}

export async function chat(req: ChatRequest): Promise<ChatReply> {
  return unwrap(await window.api.ai.chat(req))
}

/** JSON-mode call validated with zod; retries once with the validation error. */
export async function chatJson<T>(messages: ChatMessage[], schema: z.ZodType<T>, temperature = 0.3): Promise<T> {
  let msgs = messages
  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await chat({ messages: msgs, json: true, temperature })
    let parsed: unknown
    try {
      parsed = JSON.parse(reply.content.replace(/^```(?:json)?\s*|\s*```$/g, ''))
    } catch {
      parsed = undefined
    }
    const r = schema.safeParse(parsed)
    if (r.success) return r.data
    msgs = [
      ...messages,
      { role: 'assistant', content: reply.content },
      { role: 'user', content: `Your json did not match the required format: ${r.error?.message ?? 'invalid json'}. Reply with corrected json only.` }
    ]
  }
  throw new AiError('parse', i18n.t('errors.parse'))
}

let seq = 0
const nextId = (): string => `r${Date.now()}-${++seq}`

/** Streams text; `onText` receives the accumulated text. Returns the final text. */
export async function stream(
  req: ChatRequest,
  onText: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const id = nextId()
  let text = ''
  const off = window.api.ai.onDelta((rid, d) => {
    if (rid !== id) return
    text += d
    onText(text)
  })
  const abort = (): void => window.api.ai.cancel(id)
  signal?.addEventListener('abort', abort)
  try {
    return unwrap(await window.api.ai.stream(id, req))
  } finally {
    off()
    signal?.removeEventListener('abort', abort)
  }
}

export async function visionStream(
  image: string,
  prompt: string,
  thinking: boolean,
  onText: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const id = nextId()
  let text = ''
  const off = window.api.ai.onDelta((rid, d) => {
    if (rid !== id) return
    text += d
    onText(text.replace(/<think>[\s\S]*?(<\/think>|$)/g, ''))
  })
  const abort = (): void => window.api.ai.cancel(id)
  signal?.addEventListener('abort', abort)
  try {
    return unwrap(await window.api.ai.vision(id, { image, prompt, thinking }))
  } finally {
    off()
    signal?.removeEventListener('abort', abort)
  }
}

export async function ocr(file: string): Promise<string> {
  return unwrap(await window.api.ai.ocr(file))
}

/** Language the AI should answer in, following the UI. */
export const replyLanguage = (): string => (i18n.language === 'en' ? 'English' : '简体中文')
