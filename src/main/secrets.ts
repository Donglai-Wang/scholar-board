import { app, safeStorage } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import type { KeySource, SecretsPatch, SecretsStatus } from '@shared/types'

// Secrets live in userData/config.json, encrypted with the OS keychain (DPAPI on Windows).
// Keys embedded at build time (.env.*.local) are the fallback when the user has not set their own.

interface Stored {
  canvasUrl?: string
  canvasToken?: string
  deepseekKey?: string
  zhipuKey?: string
}

const DEFAULT_CANVAS_URL = 'https://canvas.sna.edu.cn'
const EMBEDDED = {
  deepseek: import.meta.env.MAIN_VITE_DEEPSEEK_KEY ?? '',
  zhipu: import.meta.env.MAIN_VITE_ZHIPU_KEY ?? ''
}

export const isContestBuild = app.isPackaged && Boolean(EMBEDDED.deepseek)

const file = (): string => join(app.getPath('userData'), 'config.json')

function load(): Stored {
  if (!existsSync(file())) return {}
  try {
    return JSON.parse(readFileSync(file(), 'utf8')) as Stored
  } catch {
    return {}
  }
}

function save(s: Stored): void {
  writeFileSync(file(), JSON.stringify(s, null, 2))
}

function encrypt(v: string): string {
  return safeStorage.isEncryptionAvailable() ? 'enc:' + safeStorage.encryptString(v).toString('base64') : v
}

function decrypt(v: string | undefined): string {
  if (!v) return ''
  if (!v.startsWith('enc:')) return v
  try {
    return safeStorage.decryptString(Buffer.from(v.slice(4), 'base64'))
  } catch {
    return ''
  }
}

export function getCanvas(): { url: string; token: string } {
  const s = load()
  return { url: s.canvasUrl || DEFAULT_CANVAS_URL, token: decrypt(s.canvasToken) }
}

export function getKey(provider: 'deepseek' | 'zhipu'): string {
  const s = load()
  const user = decrypt(provider === 'deepseek' ? s.deepseekKey : s.zhipuKey)
  return user || EMBEDDED[provider]
}

function source(user: string | undefined, embedded: string): KeySource {
  if (user) return 'user'
  return embedded ? 'embedded' : 'none'
}

export function status(): SecretsStatus {
  const s = load()
  return {
    canvasUrl: s.canvasUrl || DEFAULT_CANVAS_URL,
    hasCanvasToken: Boolean(s.canvasToken),
    deepseek: source(s.deepseekKey, EMBEDDED.deepseek),
    zhipu: source(s.zhipuKey, EMBEDDED.zhipu)
  }
}

export function update(patch: SecretsPatch): SecretsStatus {
  const s = load()
  if (patch.canvasUrl !== undefined) s.canvasUrl = patch.canvasUrl.trim().replace(/\/+$/, '')
  const apply = (key: 'canvasToken' | 'deepseekKey' | 'zhipuKey', v: string | null | undefined): void => {
    if (v === undefined) return
    if (v === null || v.trim() === '') delete s[key]
    else s[key] = encrypt(v.trim())
  }
  apply('canvasToken', patch.canvasToken)
  apply('deepseekKey', patch.deepseekKey)
  apply('zhipuKey', patch.zhipuKey)
  save(s)
  return status()
}
