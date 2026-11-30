// Types shared by the main process, preload bridge and renderer.

export type ErrorCode =
  | 'no_key'
  | 'unauthorized'
  | 'network'
  | 'http'
  | 'parse'
  | 'aborted'
  | 'not_configured'

export type Result<T> = { ok: true; data: T } | { ok: false; error: ErrorCode; message: string }

// ---------- AI ----------

export interface ToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string | null
  tool_calls?: ToolCall[]
  tool_call_id?: string
}

export interface ToolDef {
  type: 'function'
  function: { name: string; description: string; parameters: Record<string, unknown> }
}

export interface ChatRequest {
  messages: ChatMessage[]
  json?: boolean
  tools?: ToolDef[]
  temperature?: number
  maxTokens?: number
}

export interface ChatReply {
  content: string
  toolCalls: ToolCall[]
}

export interface VisionRequest {
  /** data: URL of a JPEG/PNG */
  image: string
  prompt: string
  thinking?: boolean
}

// ---------- Secrets ----------

export type KeySource = 'user' | 'embedded' | 'none'

export interface SecretsStatus {
  canvasUrl: string
  hasCanvasToken: boolean
  deepseek: KeySource
  zhipu: KeySource
}

export interface SecretsPatch {
  canvasUrl?: string
  canvasToken?: string | null
  deepseekKey?: string | null
  zhipuKey?: string | null
}

// ---------- Canvas (raw, trimmed) ----------

export interface CanvasProfile {
  id: number
  name: string
  shortName: string
}

export interface CanvasRawCourse {
  id: number
  name: string
  courseCode: string
  termName: string
  score: number | null
  grade: string | null
}

export interface CanvasRawAssignment {
  id: number
  name: string
  pointsPossible: number | null
  dueAt: string | null
  hasDescription: boolean
  submissionTypes: string[]
  htmlUrl: string
  omitFromFinal: boolean
  score: number | null
  submitted: boolean
  graded: boolean
  missing: boolean
  late: boolean
  excused: boolean
}

export interface CanvasRawGroup {
  id: number
  name: string
  weight: number
  position: number
  assignments: CanvasRawAssignment[]
}

export interface CanvasSyncPayload {
  profile: CanvasProfile
  courses: CanvasRawCourse[]
  /** keyed by Canvas course id; only fetched for the current school year */
  groups: Record<number, CanvasRawGroup[]>
  currentYear: string
  fetchedAt: number
}

// ---------- App ----------

export interface AppInfo {
  version: string
  contestBuild: boolean
  locale: string
}

export interface ScholarApi {
  app: {
    info(): Promise<AppInfo>
    /** 'darwin' | 'win32' | 'linux' */
    platform: string
    setTitleBarTheme(colors: { color: string; symbol: string; theme?: 'light' | 'dark' | 'system' }): void
    setLocale(locale: string): void
    openExternal(url: string): void
    /** Commands from the native menu (macOS), e.g. 'settings'. */
    onCommand(cb: (cmd: string) => void): () => void
    onFullscreen(cb: (full: boolean) => void): () => void
  }
  image: {
    /** Converts an image Chromium can't decode (HEIC) to JPEG using the OS decoder. macOS only; null elsewhere. */
    toJpeg(data: Uint8Array, ext: string): Promise<Uint8Array | null>
  }
  secrets: {
    status(): Promise<SecretsStatus>
    set(patch: SecretsPatch): Promise<SecretsStatus>
  }
  canvas: {
    test(url: string, token: string): Promise<Result<CanvasProfile>>
    sync(): Promise<Result<CanvasSyncPayload>>
  }
  ai: {
    chat(req: ChatRequest): Promise<Result<ChatReply>>
    stream(id: string, req: ChatRequest): Promise<Result<string>>
    vision(id: string, req: VisionRequest): Promise<Result<string>>
    ocr(file: string): Promise<Result<string>>
    cancel(id: string): void
    onDelta(cb: (id: string, delta: string) => void): () => void
  }
  assets: {
    save(data: Uint8Array, ext: string): Promise<string>
  }
}
