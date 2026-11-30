import type { ChatReply, ChatRequest, Result, ToolCall, VisionRequest } from '@shared/types'
import { getKey } from './secrets'

// Both providers speak the OpenAI chat-completions dialect, so plain fetch is enough.
const DEEPSEEK = { base: 'https://api.deepseek.com', model: 'deepseek-chat' }
const ZHIPU = { base: 'https://open.bigmodel.cn/api/paas/v4', vision: 'glm-4.5v', ocr: 'glm-ocr' }

const controllers = new Map<string, AbortController>()

export function cancel(id: string): void {
  controllers.get(id)?.abort()
  controllers.delete(id)
}

function fail<T>(error: Exclude<Result<T>, { ok: true }>['error'], message: string): Result<T> {
  return { ok: false, error, message }
}

async function post(url: string, key: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    signal
  })
}

async function httpError<T>(res: Response): Promise<Result<T>> {
  const text = await res.text().catch(() => '')
  let message = text.slice(0, 300)
  try {
    const j = JSON.parse(text)
    message = j.error?.message ?? j.message ?? message
  } catch {
    /* keep raw text */
  }
  return fail(res.status === 401 || res.status === 403 ? 'unauthorized' : 'http', `${res.status} ${message}`)
}

function caught<T>(e: unknown): Result<T> {
  if (e instanceof Error && e.name === 'AbortError') return fail('aborted', 'aborted')
  return fail('network', e instanceof Error ? e.message : String(e))
}

function deepseekBody(req: ChatRequest, stream: boolean): Record<string, unknown> {
  return {
    model: DEEPSEEK.model,
    messages: req.messages,
    stream,
    temperature: req.temperature ?? 0.3,
    max_tokens: req.maxTokens ?? 4096,
    thinking: { type: 'disabled' },
    ...(req.json ? { response_format: { type: 'json_object' } } : {}),
    ...(req.tools?.length ? { tools: req.tools } : {})
  }
}

export async function chat(req: ChatRequest): Promise<Result<ChatReply>> {
  const key = getKey('deepseek')
  if (!key) return fail('no_key', 'DeepSeek API key is not set')
  try {
    const res = await post(`${DEEPSEEK.base}/chat/completions`, key, deepseekBody(req, false))
    if (!res.ok) return httpError(res)
    const j = await res.json()
    const msg = j.choices?.[0]?.message ?? {}
    return { ok: true, data: { content: msg.content ?? '', toolCalls: (msg.tool_calls ?? []) as ToolCall[] } }
  } catch (e) {
    return caught(e)
  }
}

/** Reads an OpenAI-style SSE stream, forwarding content deltas. Returns the full text. */
async function readStream(res: Response, onDelta: (d: string) => void): Promise<string> {
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let full = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      const data = line.trim()
      if (!data.startsWith('data:')) continue
      const payload = data.slice(5).trim()
      if (payload === '[DONE]') continue
      try {
        const delta = JSON.parse(payload).choices?.[0]?.delta?.content
        if (delta) {
          full += delta
          onDelta(delta)
        }
      } catch {
        /* partial or keep-alive line */
      }
    }
  }
  return full
}

export async function stream(id: string, req: ChatRequest, onDelta: (d: string) => void): Promise<Result<string>> {
  const key = getKey('deepseek')
  if (!key) return fail('no_key', 'DeepSeek API key is not set')
  const ctrl = new AbortController()
  controllers.set(id, ctrl)
  try {
    const res = await post(`${DEEPSEEK.base}/chat/completions`, key, deepseekBody(req, true), ctrl.signal)
    if (!res.ok) return httpError(res)
    return { ok: true, data: await readStream(res, onDelta) }
  } catch (e) {
    return caught(e)
  } finally {
    controllers.delete(id)
  }
}

export async function vision(id: string, req: VisionRequest, onDelta: (d: string) => void): Promise<Result<string>> {
  const key = getKey('zhipu')
  if (!key) return fail('no_key', 'Zhipu API key is not set')
  const ctrl = new AbortController()
  controllers.set(id, ctrl)
  try {
    const res = await post(
      `${ZHIPU.base}/chat/completions`,
      key,
      {
        model: ZHIPU.vision,
        stream: true,
        thinking: { type: req.thinking ? 'enabled' : 'disabled' },
        max_tokens: 8000,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: req.image } },
              { type: 'text', text: req.prompt }
            ]
          }
        ]
      },
      ctrl.signal
    )
    if (!res.ok) return httpError(res)
    const text = await readStream(res, onDelta)
    return { ok: true, data: text.replace(/<think>[\s\S]*?<\/think>/g, '').trim() }
  } catch (e) {
    return caught(e)
  } finally {
    controllers.delete(id)
  }
}

/** Layout-preserving OCR for printed pages, screenshots and PDFs (data: URL). Returns Markdown. */
export async function ocr(file: string): Promise<Result<string>> {
  const key = getKey('zhipu')
  if (!key) return fail('no_key', 'Zhipu API key is not set')
  try {
    const res = await post(`${ZHIPU.base}/layout_parsing`, key, { model: ZHIPU.ocr, file })
    if (!res.ok) return httpError(res)
    const j = await res.json()
    if (typeof j.md_results !== 'string') return fail('parse', 'OCR returned no text')
    return { ok: true, data: j.md_results }
  } catch (e) {
    return caught(e)
  }
}
